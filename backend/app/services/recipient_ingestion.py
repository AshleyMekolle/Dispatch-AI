"""Converts uploaded tabular recipient data (CSV or XLSX) into a normalized,
validated recipient dataset.

Provider-agnostic on purpose — this module knows nothing about Gmail or
email sending, it only turns untrusted bytes into rows. Any future
bulk-recipient action (a second email provider, SMS) reuses this without
touching provider code, and the Gmail provider never sees raw file bytes.

Per-row problems (bad email, empty row, duplicate) are collected as
``RecipientRowIssue`` entries rather than raised — one bad row must not
discard the good ones. Problems with the file itself (wrong type, too big,
unreadable, no header) raise ``RecipientFileError`` since there is nothing
partial to salvage.
"""

from __future__ import annotations

import csv
import io
from collections.abc import Iterator, Sequence
from dataclasses import dataclass, field
from zipfile import BadZipFile

from email_validator import EmailNotValidError, validate_email
from openpyxl import load_workbook
from openpyxl.utils.exceptions import InvalidFileException

MAX_FILE_SIZE_BYTES = 5 * 1024 * 1024  # 5 MB
_MAX_ROWS = 5000
_EMAIL_COLUMN_CANDIDATES = ("email", "email address", "e-mail")


# What openpyxl raises for a file that is not really a workbook: not a zip,
# a zip with parts missing, or broken XML (ParseError is a SyntaxError).
_UNREADABLE_XLSX = (
    InvalidFileException,
    BadZipFile,
    KeyError,
    OSError,
    ValueError,
    SyntaxError,
)


class RecipientFileError(Exception):
    """The file itself can't be processed — wrong type, too large, corrupt,
    or structurally missing what's needed (header row, email column).
    """


@dataclass(frozen=True)
class RecipientRowIssue:
    row_number: int  # 1-based, header row excluded
    reason: str
    email: str | None = None


@dataclass(frozen=True)
class NormalizedRecipient:
    email: str
    variables: dict[str, str]


@dataclass(frozen=True)
class RecipientParseResult:
    recipients: list[NormalizedRecipient]
    issues: list[RecipientRowIssue] = field(default_factory=list)
    total_rows: int = 0


@dataclass(frozen=True)
class SpreadsheetRow:
    row_number: int  # as shown in the spreadsheet: the header is row 1
    cells: dict[str, object]


@dataclass(frozen=True)
class Spreadsheet:
    headers: list[str]
    rows: list[SpreadsheetRow]


def read_spreadsheet(*, filename: str, content: bytes) -> Spreadsheet:
    """Read a table without deciding what it means.

    Unlike ``parse_recipient_file``, cells keep their native Excel type (a date
    stays a date) and rows keep the number the owner sees, blank rows included.
    """
    _check_size(content)
    lowered = filename.lower()
    if lowered.endswith(".csv"):
        records = _csv_records(content)
    elif lowered.endswith(".xlsx"):
        records = _xlsx_records(content)
    else:
        raise RecipientFileError("Unsupported file type — upload a .csv or .xlsx file.")

    headers: list[str] | None = None
    rows: list[SpreadsheetRow] = []
    last_filled = 0
    for row_number, record in enumerate(records, start=1):
        if headers is None:
            headers = _read_headers(record)
            continue
        # Formatting can leave a million blank rows below the data, so blank
        # rows past the limit are not kept.
        filled = any(str(value).strip() for value in record if value is not None)
        if len(rows) >= _MAX_ROWS:
            if filled:
                raise RecipientFileError(f"File has more than {_MAX_ROWS} rows.")
            continue
        cells = {
            header: record[index] if index < len(record) else None
            for index, header in enumerate(headers)
            if header
        }
        rows.append(SpreadsheetRow(row_number, cells))
        if filled:
            last_filled = len(rows)

    if headers is None:
        raise RecipientFileError("File has no header row.")
    if last_filled == 0:
        raise RecipientFileError("File has no data rows.")
    return Spreadsheet(headers=[h for h in headers if h], rows=rows[:last_filled])


def _read_headers(record: Sequence[object]) -> list[str]:
    headers = ["" if value is None else str(value).strip() for value in record]
    named = [header for header in headers if header]
    if not named:
        raise RecipientFileError("The first row must have the column names.")
    # Keeping only one of two "Amount" columns could pick the wrong amount.
    repeated = sorted({header for header in named if named.count(header) > 1})
    if repeated:
        raise RecipientFileError(
            f'More than one column is called "{repeated[0]}". Rename one and upload it again.'
        )
    return headers


def _csv_records(content: bytes) -> Iterator[Sequence[object]]:
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise RecipientFileError("CSV file is not valid UTF-8 text.") from exc
    try:
        yield from csv.reader(io.StringIO(text, newline=""))
    except csv.Error as exc:
        raise RecipientFileError("Could not read file as a CSV.") from exc


def _xlsx_records(content: bytes) -> Iterator[Sequence[object]]:
    try:
        workbook = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
        if not workbook.worksheets:
            raise RecipientFileError("XLSX workbook has no sheets.")
        # The sheet that was open when the file was saved, unless it is a chart.
        sheet = workbook.active
        if sheet not in workbook.worksheets:
            sheet = workbook.worksheets[0]
        yield from sheet.iter_rows(values_only=True)
    except _UNREADABLE_XLSX as exc:
        raise RecipientFileError("Could not read file as an XLSX workbook.") from exc


def _check_size(content: bytes) -> None:
    if len(content) == 0:
        raise RecipientFileError("Uploaded file is empty.")
    if len(content) > MAX_FILE_SIZE_BYTES:
        limit_mb = MAX_FILE_SIZE_BYTES // (1024 * 1024)
        raise RecipientFileError(f"Uploaded file exceeds the {limit_mb} MB limit.")


def parse_recipient_file(*, filename: str, content: bytes) -> RecipientParseResult:
    _check_size(content)

    lowered = filename.lower()
    if lowered.endswith(".csv"):
        rows = _parse_csv(content)
    elif lowered.endswith(".xlsx"):
        rows = _parse_xlsx(content)
    else:
        raise RecipientFileError("Unsupported file type — upload a .csv or .xlsx file.")

    if len(rows) > _MAX_ROWS:
        raise RecipientFileError(f"File has more than {_MAX_ROWS} rows.")

    return _normalize(rows)


def _parse_csv(content: bytes) -> list[dict[str, str]]:
    try:
        text = content.decode("utf-8-sig")
    except UnicodeDecodeError as exc:
        raise RecipientFileError("CSV file is not valid UTF-8 text.") from exc
    reader = csv.DictReader(io.StringIO(text))
    if reader.fieldnames is None:
        raise RecipientFileError("CSV file has no header row.")
    return [dict(row) for row in reader]


def _parse_xlsx(content: bytes) -> list[dict[str, str]]:
    try:
        workbook = load_workbook(io.BytesIO(content), read_only=True, data_only=True)
    except _UNREADABLE_XLSX as exc:
        raise RecipientFileError("Could not read file as an XLSX workbook.") from exc

    sheet = workbook.active
    if sheet is None:
        raise RecipientFileError("XLSX workbook has no sheets.")

    rows_iter = sheet.iter_rows(values_only=True)
    header = next(rows_iter, None)
    if header is None:
        raise RecipientFileError("XLSX sheet has no header row.")

    headers = [str(cell).strip() if cell is not None else "" for cell in header]
    rows: list[dict[str, str]] = []
    for raw_row in rows_iter:
        row = {
            headers[i]: ("" if raw_row[i] is None else str(raw_row[i]))
            for i in range(len(headers))
            if headers[i] and i < len(raw_row)
        }
        rows.append(row)
    return rows


def _normalize(rows: list[dict[str, str]]) -> RecipientParseResult:
    if not rows:
        raise RecipientFileError("File has no data rows.")

    email_column = _find_email_column(rows[0])
    if email_column is None:
        raise RecipientFileError(
            "No email column found — include a column named 'email', 'Email Address', or similar."
        )

    recipients: list[NormalizedRecipient] = []
    issues: list[RecipientRowIssue] = []
    seen_emails: set[str] = set()

    for index, row in enumerate(rows, start=1):
        variables = {
            key.strip(): (value or "").strip()
            for key, value in row.items()
            if key and key.strip() and key.strip() != email_column
        }
        raw_email = (row.get(email_column) or "").strip()

        if not raw_email and not any(variables.values()):
            issues.append(RecipientRowIssue(row_number=index, reason="empty row"))
            continue

        if not raw_email:
            issues.append(RecipientRowIssue(row_number=index, reason="missing email"))
            continue

        try:
            validated = validate_email(raw_email, check_deliverability=False)
        except EmailNotValidError as exc:
            issues.append(
                RecipientRowIssue(row_number=index, reason=f"invalid email: {exc}", email=raw_email)
            )
            continue

        normalized_email = validated.normalized.lower()
        if normalized_email in seen_emails:
            issues.append(
                RecipientRowIssue(
                    row_number=index, reason="duplicate email", email=normalized_email
                )
            )
            continue

        seen_emails.add(normalized_email)
        recipients.append(NormalizedRecipient(email=normalized_email, variables=variables))

    return RecipientParseResult(recipients=recipients, issues=issues, total_rows=len(rows))


def _find_email_column(sample_row: dict[str, str]) -> str | None:
    for key in sample_row:
        if key and key.strip().lower() in _EMAIL_COLUMN_CANDIDATES:
            return key
    return None
