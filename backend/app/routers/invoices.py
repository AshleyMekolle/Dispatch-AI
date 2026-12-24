"""Invoice reminders: read a list, check it, preview the emails, create a plan.

Approving and sending the plan use the same ``/workflows`` routes as every
other task. Each request here carries the spreadsheet and, in an ``options``
form field, JSON describing the owner's choices.
"""

from __future__ import annotations

from collections import Counter
from collections.abc import Iterator
from contextlib import contextmanager
from datetime import date

from fastapi import APIRouter, Depends, Form, HTTPException, UploadFile, status
from pydantic import BaseModel, ConfigDict, Field, ValidationError
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.db import get_db
from app.core.security import get_current_user
from app.models.user import User
from app.routers.workflows import WorkflowOut, workflow_out
from app.services.action_registry import MAX_BULK_RECIPIENTS
from app.services.invoice_reminder_service import (
    CheckOptions,
    InvoiceFile,
    ReminderSelectionError,
    ReviewOutdatedError,
    check_invoices,
    create_reminder_plan,
    review_reminders,
)
from app.services.invoice_rules import (
    DEFAULT_BODY,
    DEFAULT_SUBJECT,
    MAX_BODY_LENGTH,
    MAX_SUBJECT_LENGTH,
    CheckedRow,
    ColumnMappingError,
    DateOrder,
    ReminderDraft,
    ReminderTemplateError,
    RowGroup,
    UnknownTimezoneError,
    format_amount,
    overdue_invoices,
    suggest_mapping,
    totals_by_currency,
)
from app.services.recipient_ingestion import (
    MAX_FILE_SIZE_BYTES,
    RecipientFileError,
    read_spreadsheet,
)

router = APIRouter(prefix="/invoices", tags=["invoices"])

_SAMPLE_ROWS = 3


class CheckRequest(BaseModel):
    model_config = ConfigDict(extra="forbid")

    # Our field name to the owner's column name.
    mapping: dict[str, str]
    timezone: str = Field(min_length=1, max_length=100)
    date_order: DateOrder | None = None

    def options(self) -> CheckOptions:
        return CheckOptions(self.mapping, self.timezone, self.date_order)


class DraftsRequest(CheckRequest):
    subject: str = Field(DEFAULT_SUBJECT, max_length=MAX_SUBJECT_LENGTH)
    body: str = Field(DEFAULT_BODY, max_length=MAX_BODY_LENGTH)


class PlanRequest(DraftsRequest):
    review_id: str
    selected_emails: list[str]


class ColumnsOut(BaseModel):
    columns: list[str]
    suggested_mapping: dict[str, str]
    sample_rows: list[dict[str, str]]
    total_rows: int


class CheckedRowOut(BaseModel):
    row_number: int
    group: RowGroup
    customer_name: str
    invoice_number: str
    reason: str | None
    email: str | None
    amount: str | None
    due_date: date | None


class CheckOut(BaseModel):
    today: date
    date_order_needed: bool
    counts: dict[RowGroup, int]
    # Formatted totals, one per currency.
    overdue_totals: list[str]
    rows: list[CheckedRowOut]


class DraftOut(BaseModel):
    email: str
    customer_name: str
    invoice_count: int
    totals: list[str]
    subject: str
    body: str
    problem: str | None


class DraftsOut(BaseModel):
    today: date
    review_id: str
    # The template used, so the first request can ask for the default one.
    subject: str
    body: str
    max_recipients: int
    drafts: list[DraftOut]


@contextmanager
def _plain_errors() -> Iterator[None]:
    """Turn every expected problem into a 400 with a sentence for the owner."""
    try:
        yield
    except UnknownTimezoneError:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, "Choose a valid timezone.") from None
    except (
        RecipientFileError,
        ColumnMappingError,
        ReminderTemplateError,
        ReminderSelectionError,
    ) as exc:
        raise HTTPException(status.HTTP_400_BAD_REQUEST, str(exc)) from None


def _parse_options[T: BaseModel](model: type[T], options: str) -> T:
    try:
        return model.model_validate_json(options)
    except ValidationError as exc:
        # Without the input: it can hold customer data that does not belong in
        # an error response.
        errors = exc.errors(include_context=False, include_input=False, include_url=False)
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, errors) from None


async def _read_upload(file: UploadFile) -> InvoiceFile:
    if file.size is not None and file.size > MAX_FILE_SIZE_BYTES:
        raise HTTPException(status.HTTP_413_REQUEST_ENTITY_TOO_LARGE, "File is too large.")
    return InvoiceFile(filename=file.filename or "", content=await file.read())


def _totals(invoices) -> list[str]:
    return [
        format_amount(amount, currency) for currency, amount in totals_by_currency(invoices).items()
    ]


def _row_out(row: CheckedRow) -> CheckedRowOut:
    invoice = row.invoice
    return CheckedRowOut(
        row_number=row.row_number,
        group=row.group,
        customer_name=row.customer_name,
        invoice_number=row.invoice_number,
        reason=row.reason,
        email=invoice.email if invoice else None,
        amount=format_amount(invoice.amount_due, invoice.currency) if invoice else None,
        due_date=invoice.due_date if invoice else None,
    )


def _draft_out(draft: ReminderDraft) -> DraftOut:
    return DraftOut(
        email=draft.email,
        customer_name=draft.customer_name,
        invoice_count=len(draft.invoices),
        totals=_totals(draft.invoices),
        subject=draft.subject,
        body=draft.body,
        problem=draft.problem,
    )


@router.post("/columns", response_model=ColumnsOut)
async def read_columns(
    file: UploadFile,
    user: User = Depends(get_current_user),
) -> ColumnsOut:
    upload = await _read_upload(file)
    with _plain_errors():
        sheet = read_spreadsheet(filename=upload.filename, content=upload.content)
    return ColumnsOut(
        columns=sheet.headers,
        suggested_mapping=suggest_mapping(sheet.headers),
        sample_rows=[
            {name: "" if value is None else str(value)[:100] for name, value in row.cells.items()}
            for row in sheet.rows[:_SAMPLE_ROWS]
        ],
        total_rows=len(sheet.rows),
    )


@router.post("/check", response_model=CheckOut)
async def check(
    file: UploadFile,
    options: str = Form(),
    user: User = Depends(get_current_user),
) -> CheckOut:
    request = _parse_options(CheckRequest, options)
    upload = await _read_upload(file)
    with _plain_errors():
        result = check_invoices(upload, request.options())
    counts = Counter(row.group for row in result.rows)
    return CheckOut(
        today=result.today,
        date_order_needed=result.date_order_needed,
        counts={group: counts[group] for group in RowGroup},
        overdue_totals=_totals(overdue_invoices(result.rows)),
        rows=[_row_out(row) for row in result.rows],
    )


@router.post("/drafts", response_model=DraftsOut)
async def preview_drafts(
    file: UploadFile,
    options: str = Form(),
    user: User = Depends(get_current_user),
) -> DraftsOut:
    request = _parse_options(DraftsRequest, options)
    upload = await _read_upload(file)
    with _plain_errors():
        review = review_reminders(
            upload, request.options(), subject=request.subject, body=request.body
        )
    return DraftsOut(
        today=review.today,
        review_id=review.review_id,
        subject=request.subject,
        body=request.body,
        max_recipients=MAX_BULK_RECIPIENTS,
        drafts=[_draft_out(draft) for draft in review.drafts],
    )


@router.post("/plans", response_model=WorkflowOut, status_code=status.HTTP_201_CREATED)
async def create_plan(
    file: UploadFile,
    options: str = Form(),
    user: User = Depends(get_current_user),
    session: AsyncSession = Depends(get_db),
) -> WorkflowOut:
    request = _parse_options(PlanRequest, options)
    upload = await _read_upload(file)
    try:
        with _plain_errors():
            workflow, version, steps = await create_reminder_plan(
                session,
                user,
                upload,
                request.options(),
                subject=request.subject,
                body=request.body,
                review_id=request.review_id,
                selected_emails=request.selected_emails,
            )
    except ReviewOutdatedError:
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            "The reminders changed since you reviewed them, for example because the day "
            "or the file changed. Review them again.",
        ) from None
    return workflow_out(workflow, version, steps)
