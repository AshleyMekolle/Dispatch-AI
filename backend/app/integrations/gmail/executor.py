"""``ActionExecutor`` implementations that send real email through Gmail.

These classes are the only things in this package ``WorkflowService``
ever reaches, indirectly, through ``app.integrations.registry`` — everything
else here composes connection resolution, the API client, and template
rendering behind the generic ``ActionExecutor`` protocol.
"""

from __future__ import annotations

import uuid
from collections.abc import Callable
from dataclasses import dataclass
from functools import partial

from sqlalchemy.ext.asyncio import AsyncSession

from app.integrations.action_executor import ActionExecutionResult
from app.integrations.gmail.client import GmailClient
from app.integrations.gmail.connection_service import GmailConnectionService
from app.integrations.gmail.errors import (
    GmailError,
    GmailRateLimitError,
    GmailUnconfirmedError,
    GmailUnreachableError,
)
from app.integrations.gmail.templating import MissingTemplateVariablesError, render_template
from app.services.action_registry import (
    RecipientIn,
    ReminderMessage,
    SendBulkEmailParams,
    SendEmailParams,
    SendInvoiceRemindersParams,
)

_MAX_CONNECTION_FAILURES = 3


class GmailSendEmailExecutor:
    def __init__(self, session: AsyncSession) -> None:
        self._connections = GmailConnectionService(session)
        self._client = GmailClient()

    async def execute(
        self,
        *,
        organization_id: uuid.UUID,
        user_id: uuid.UUID,
        params: dict,
        previous_result: dict | None,
    ) -> ActionExecutionResult:
        parsed = SendEmailParams.model_validate(params)
        try:
            access_token = await self._connections.get_valid_access_token(
                organization_id=organization_id, user_id=user_id
            )
            sent = await self._client.send_message(
                access_token=access_token,
                to=parsed.to,
                subject=parsed.subject,
                body=parsed.body,
            )
        except GmailError as exc:
            return ActionExecutionResult(
                succeeded=False,
                result={"to": parsed.to, "sent": False},
                error_message=str(exc),
            )
        return ActionExecutionResult(
            succeeded=True,
            result={"to": parsed.to, "sent": True, "provider_message_id": sent.message_id},
        )


@dataclass(frozen=True)
class _Outgoing:
    """One email in a batch. ``compose`` returns its subject and body, and may
    raise ``MissingTemplateVariablesError`` for this person only.
    """

    email: str
    compose: Callable[[], tuple[str, str]]


class _GmailBatchExecutor:
    """Sends a list of emails one by one and records what happened to each."""

    def __init__(self, session: AsyncSession) -> None:
        self._connections = GmailConnectionService(session)
        self._client = GmailClient()

    async def _send_batch(
        self,
        emails: list[_Outgoing],
        *,
        organization_id: uuid.UUID,
        user_id: uuid.UUID,
        previous_result: dict | None,
    ) -> ActionExecutionResult:
        # Idempotency: carry forward every recipient a prior attempt already
        # sent to (so a retried step never double-sends); recipients that
        # previously failed are retried fresh below rather than kept stale.
        results: list[dict] = [
            entry
            for entry in (previous_result or {}).get("results", [])
            if entry.get("status") == "sent"
        ]
        already_sent = {entry["email"] for entry in results}

        try:
            access_token = await self._connections.get_valid_access_token(
                organization_id=organization_id, user_id=user_id
            )
        except GmailError as exc:
            return ActionExecutionResult(
                succeeded=False,
                result=_summarize(len(emails), results),
                error_message=str(exc),
            )

        connection_failures = 0
        for outgoing in emails:
            if outgoing.email in already_sent:
                continue

            try:
                subject, body = outgoing.compose()
            except MissingTemplateVariablesError as exc:
                results.append({"email": outgoing.email, "status": "failed", "error": str(exc)})
                continue

            try:
                sent = await self._client.send_message(
                    access_token=access_token, to=outgoing.email, subject=subject, body=body
                )
            except GmailRateLimitError as exc:
                # Stop the whole batch rather than hammering an
                # already-rate-limited API. Everything from here on is left
                # untouched in ``results`` (not recorded as failed), so a
                # future retry — which feeds this step's ``result`` back in
                # as ``previous_result`` — resumes instead of restarting.
                results.append({"email": outgoing.email, "status": "failed", "error": str(exc)})
                break
            except (GmailUnreachableError, GmailUnconfirmedError) as exc:
                # One lost connection can be a blip. Several in a row means
                # Gmail is down, and waiting for a timeout on every remaining
                # person could take hours.
                results.append({"email": outgoing.email, "status": "failed", "error": str(exc)})
                connection_failures += 1
                if connection_failures == _MAX_CONNECTION_FAILURES:
                    break
            except GmailError as exc:
                results.append({"email": outgoing.email, "status": "failed", "error": str(exc)})
                connection_failures = 0
            else:
                results.append(
                    {
                        "email": outgoing.email,
                        "status": "sent",
                        "provider_message_id": sent.message_id,
                    }
                )
                connection_failures = 0

        # The step itself succeeds as long as it ran and produced a
        # structured per-recipient outcome — a handful of bad addresses
        # among hundreds of good ones is not a step failure, it's data in
        # ``results`` for the caller to inspect.
        return ActionExecutionResult(succeeded=True, result=_summarize(len(emails), results))


class GmailSendBulkEmailExecutor(_GmailBatchExecutor):
    async def execute(
        self,
        *,
        organization_id: uuid.UUID,
        user_id: uuid.UUID,
        params: dict,
        previous_result: dict | None,
    ) -> ActionExecutionResult:
        parsed = SendBulkEmailParams.model_validate(params)

        def compose(recipient: RecipientIn) -> tuple[str, str]:
            variables = _template_variables(recipient)
            return (
                render_template(parsed.subject, variables),
                render_template(parsed.body, variables),
            )

        return await self._send_batch(
            [
                _Outgoing(recipient.email, partial(compose, recipient))
                for recipient in parsed.recipients
            ],
            organization_id=organization_id,
            user_id=user_id,
            previous_result=previous_result,
        )


class GmailSendInvoiceRemindersExecutor(_GmailBatchExecutor):
    """Sends the exact text stored in the approved plan. It never fills in a
    template or looks at an invoice, so nothing can differ from what the owner
    approved.
    """

    async def execute(
        self,
        *,
        organization_id: uuid.UUID,
        user_id: uuid.UUID,
        params: dict,
        previous_result: dict | None,
    ) -> ActionExecutionResult:
        parsed = SendInvoiceRemindersParams.model_validate(params)

        def compose(message: ReminderMessage) -> tuple[str, str]:
            return message.subject, message.body

        return await self._send_batch(
            [_Outgoing(message.email, partial(compose, message)) for message in parsed.messages],
            organization_id=organization_id,
            user_id=user_id,
            previous_result=previous_result,
        )


def _template_variables(recipient: RecipientIn) -> dict[str, str]:
    extra = recipient.model_extra or {}
    return {"email": recipient.email, **{key: str(value) for key, value in extra.items()}}


def _summarize(total: int, results: list[dict]) -> dict:
    succeeded = sum(1 for entry in results if entry["status"] == "sent")
    return {
        "total": total,
        "succeeded": succeeded,
        "failed": len(results) - succeeded,
        "results": results,
    }
