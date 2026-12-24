"""The Gmail API client/provider: one HTTP call to ``messages.send``.

Deliberately narrow — building the MIME message and calling the endpoint is
all that happens here. Recipient lists, templating, and OAuth token
management are the caller's job (``app.integrations.gmail.executor``).
"""

from __future__ import annotations

import base64
from dataclasses import dataclass
from email.mime.text import MIMEText

import httpx

from app.integrations.gmail.errors import (
    GmailAPIError,
    GmailAuthError,
    GmailInvalidMessageError,
    GmailRateLimitError,
    GmailUnconfirmedError,
    GmailUnreachableError,
)

_SEND_ENDPOINT = "https://gmail.googleapis.com/gmail/v1/users/me/messages/send"


@dataclass(frozen=True)
class GmailSendResult:
    message_id: str


class GmailClient:
    async def send_message(
        self, *, access_token: str, to: str, subject: str, body: str
    ) -> GmailSendResult:
        raw = _build_raw_message(to=to, subject=subject, body=body)
        try:
            async with httpx.AsyncClient(timeout=15.0) as client:
                response = await client.post(
                    _SEND_ENDPOINT,
                    headers={"Authorization": f"Bearer {access_token}"},
                    json={"raw": raw},
                )
        except (httpx.ConnectError, httpx.ConnectTimeout, httpx.PoolTimeout) as exc:
            raise GmailUnreachableError("Gmail could not be reached") from exc
        except httpx.HTTPError as exc:
            raise GmailUnconfirmedError("Gmail did not confirm this email") from exc
        return _parse_send_response(response)


def _build_raw_message(*, to: str, subject: str, body: str) -> str:
    # A line break in a header value could add headers of its own, such as Bcc.
    if any(char in value for value in (to, subject) for char in "\r\n"):
        raise GmailInvalidMessageError("The address or subject contains a line break")
    message = MIMEText(body, "plain", "utf-8")
    message["To"] = to
    message["Subject"] = subject
    return base64.urlsafe_b64encode(message.as_bytes()).decode("ascii")


def _parse_send_response(response: httpx.Response) -> GmailSendResult:
    if response.status_code == 200:
        # A 200 means Gmail took the email, even if the answer is unreadable.
        try:
            message_id = response.json().get("id")
        except (ValueError, AttributeError):
            message_id = None
        if not message_id:
            raise GmailUnconfirmedError("Gmail did not confirm this email")
        return GmailSendResult(message_id=message_id)

    if response.status_code in (401, 403):
        raise GmailAuthError(f"Gmail API rejected credentials ({response.status_code})")
    if response.status_code == 429:
        raise GmailRateLimitError("Gmail API rate limit exceeded")

    # Never include response.text: Gmail error bodies can echo request
    # content, and this message may end up in logs or in ExecutionStep.error_message.
    raise GmailAPIError(
        f"Gmail API request failed with status {response.status_code}",
        status_code=response.status_code,
    )
