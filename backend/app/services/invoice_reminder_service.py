"""Turns an uploaded invoice list into an approvable plan of reminders.

The file is never stored. Each step sends it again and the server repeats every
check, so nothing the browser says about an invoice is ever trusted. The
``review_id`` ties the steps together: it is a hash of the exact drafts the
owner looked at, and a plan is only created when the server still arrives at
the same ones.
"""

from __future__ import annotations

import hashlib
import json
from collections.abc import Mapping
from dataclasses import dataclass, field
from datetime import UTC, date, datetime

from sqlalchemy.ext.asyncio import AsyncSession

from app.models.user import User
from app.models.workflow import Workflow, WorkflowStep, WorkflowVersion
from app.services.action_registry import MAX_BULK_RECIPIENTS
from app.services.invoice_rules import (
    CheckedRow,
    DateOrder,
    ReminderDraft,
    SheetRow,
    apply_mapping,
    build_drafts,
    check_rows,
    needs_date_order,
    overdue_invoices,
    today_in,
)
from app.services.recipient_ingestion import read_spreadsheet
from app.services.workflow_service import WorkflowService


class ReviewOutdatedError(Exception):
    """The drafts are no longer the ones the owner reviewed."""


class ReminderSelectionError(Exception):
    """The chosen customers cannot be put in a plan. The message is safe to show."""


@dataclass(frozen=True)
class InvoiceFile:
    filename: str
    content: bytes


@dataclass(frozen=True)
class CheckOptions:
    mapping: Mapping[str, str]
    timezone: str
    date_order: DateOrder | None = None


@dataclass(frozen=True)
class InvoiceCheck:
    today: date
    # True when the owner must first say how to read dates like 03/04/2026.
    # ``rows`` is empty then, because nothing can be sorted into groups yet.
    date_order_needed: bool
    rows: list[CheckedRow] = field(default_factory=list)


@dataclass(frozen=True)
class ReminderReview:
    today: date
    drafts: list[ReminderDraft]
    review_id: str


def utc_now() -> datetime:
    return datetime.now(UTC)


def check_invoices(file: InvoiceFile, options: CheckOptions) -> InvoiceCheck:
    today = today_in(options.timezone, utc_now())
    sheet = read_spreadsheet(filename=file.filename, content=file.content)
    rows = apply_mapping(
        [SheetRow(row.row_number, row.cells) for row in sheet.rows], options.mapping
    )
    if options.date_order is None and needs_date_order(rows):
        return InvoiceCheck(today=today, date_order_needed=True)
    return InvoiceCheck(
        today=today,
        date_order_needed=False,
        rows=check_rows(rows, today=today, date_order=options.date_order),
    )


def review_reminders(
    file: InvoiceFile, options: CheckOptions, *, subject: str, body: str
) -> ReminderReview:
    """Every draft, including any that is too long to send. Raises
    ``ReminderSelectionError`` if the date order is still unknown.
    """
    check = check_invoices(file, options)
    if check.date_order_needed:
        raise ReminderSelectionError("Say whether the dates are day first or month first.")
    drafts = build_drafts(overdue_invoices(check.rows), subject=subject, body=body)
    return ReminderReview(
        today=check.today,
        drafts=drafts,
        review_id=_review_id(check.today, options.timezone, drafts),
    )


def _review_id(today: date, timezone: str, drafts: list[ReminderDraft]) -> str:
    seen = [
        today.isoformat(),
        timezone,
        [[draft.email, draft.customer_name, draft.subject, draft.body] for draft in drafts],
    ]
    return hashlib.sha256(json.dumps(seen).encode("utf-8")).hexdigest()


async def create_reminder_plan(
    session: AsyncSession,
    user: User,
    file: InvoiceFile,
    options: CheckOptions,
    *,
    subject: str,
    body: str,
    review_id: str,
    selected_emails: list[str],
) -> tuple[Workflow, WorkflowVersion, list[WorkflowStep]]:
    """Freeze the selected drafts, word for word, in a new unapproved plan."""
    review = review_reminders(file, options, subject=subject, body=body)
    if review.review_id != review_id:
        raise ReviewOutdatedError

    selected = set(selected_emails)
    if not selected:
        raise ReminderSelectionError("Choose at least one customer.")
    if len(selected) > MAX_BULK_RECIPIENTS:
        raise ReminderSelectionError(
            f"One plan can email up to {MAX_BULK_RECIPIENTS} customers, and "
            f"{len(selected)} are chosen. Untick some of them."
        )
    chosen = [draft for draft in review.drafts if draft.email in selected]
    if len(chosen) != len(selected):
        raise ReminderSelectionError("A chosen customer has no reminder in this file.")
    for draft in chosen:
        if draft.problem:
            raise ReminderSelectionError(f"{draft.email}: {draft.problem} Untick this customer.")

    return await WorkflowService(session).create(
        user,
        action_type="send_invoice_reminders",
        raw_params={
            "checked_on": review.today,
            "timezone": options.timezone,
            "messages": [
                {
                    "email": draft.email,
                    "customer_name": draft.customer_name,
                    "subject": draft.subject,
                    "body": draft.body,
                }
                for draft in chosen
            ],
        },
        prepared_by_server=True,
    )
