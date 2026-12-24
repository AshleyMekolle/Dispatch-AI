"""The rules behind invoice reminders: which invoices are overdue, which rows
cannot be trusted, and what each customer's reminder says.

Pure functions on purpose. Nothing here reads a file, a clock, a database or a
request: "today" and every spreadsheet value are passed in, so each rule can be
tested directly and gives the same answer every time.

Whenever a value could mean two things (03/04/2026, or 1,250), the row is
blocked or the caller is asked. A wrong guess here would become a wrong email
to a customer.
"""

from __future__ import annotations

import enum
import re
import unicodedata
from collections.abc import Iterable, Mapping, Sequence
from dataclasses import dataclass, replace
from datetime import date, datetime
from decimal import Decimal
from zoneinfo import ZoneInfo

from email_validator import EmailNotValidError, validate_email

from app.integrations.gmail.templating import render_template

REQUIRED_FIELDS = (
    "customer_name",
    "email",
    "invoice_number",
    "amount_due",
    "currency",
    "due_date",
)
OPTIONAL_FIELDS = ("status",)
ALL_FIELDS = REQUIRED_FIELDS + OPTIONAL_FIELDS

MAX_NAME_LENGTH = 200
MAX_INVOICE_NUMBER_LENGTH = 100
# The same limits as the other email tasks (see action_registry).
MAX_SUBJECT_LENGTH = 300
MAX_BODY_LENGTH = 10000

CLOSED_STATUSES = frozenset({"paid", "void", "cancelled", "canceled"})
OPEN_STATUSES = frozenset(
    {"", "unpaid", "open", "sent", "due", "overdue", "outstanding", "partially paid"}
)

# ISO 4217 codes in everyday use, grouped by how many decimals they have.
_TWO_DECIMALS = """
AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BMD BND BOB BRL BSD BTN BWP BYN BZD
CAD CDF CHF CNY COP CRC CUP CVE CZK DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP
GMD GTQ GYD HKD HNL HTG HUF IDR ILS INR IRR JMD KES KGS KHR KPW KYD KZT LAK LBP LKR LRD
LSL MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD PAB
PEN PGK PHP PKR PLN QAR RON RSD RUB SAR SBD SCR SDG SEK SGD SHP SLE SOS SRD SSP STN SVC
SYP SZL THB TJS TMT TOP TRY TTD TWD TZS UAH USD UYU UZS VED VES WST XCD XCG YER ZAR ZMW
ZWG
"""
_NO_DECIMALS = "BIF CLP DJF GNF ISK JPY KMF KRW PYG RWF UGX VND VUV XAF XOF XPF"
_THREE_DECIMALS = "BHD IQD JOD KWD LYD OMR TND"
CURRENCY_DECIMALS: dict[str, int] = {
    **dict.fromkeys(_TWO_DECIMALS.split(), 2),
    **dict.fromkeys(_NO_DECIMALS.split(), 0),
    **dict.fromkeys(_THREE_DECIMALS.split(), 3),
}

_MAX_AMOUNT = Decimal(10) ** 12

# Fixed names rather than strftime("%B"), which follows the server's locale.
_MONTHS = (
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
)

DEFAULT_SUBJECT = "Payment reminder for {{customer_name}}"
DEFAULT_BODY = """Hello {{customer_name}},

This is a friendly reminder that we have not yet recorded full payment for the following:

{{invoices}}

If you have already paid, please ignore this message. If you have a question about an \
invoice, just reply to this email.

Thank you."""


class DateOrder(enum.StrEnum):
    DAY_FIRST = "DAY_FIRST"
    MONTH_FIRST = "MONTH_FIRST"


class RowGroup(enum.StrEnum):
    OVERDUE = "OVERDUE"
    NOT_DUE = "NOT_DUE"
    SKIPPED = "SKIPPED"
    BLOCKED = "BLOCKED"


class UnknownTimezoneError(Exception):
    """The timezone name is not one the server knows."""


class DateOrderRequiredError(Exception):
    """The file has dates like 03/04/2026 and nobody said which part is the day."""


class ColumnMappingError(Exception):
    """The chosen columns cannot be used. The message is safe to show."""


class ReminderTemplateError(Exception):
    """The subject or message cannot be used. The message is safe to show."""


@dataclass(frozen=True)
class SheetRow:
    """One spreadsheet row. ``row_number`` is the number the owner sees in
    their spreadsheet, and ``cells`` keeps native Excel values (dates, numbers).
    """

    row_number: int
    cells: Mapping[str, object]


@dataclass(frozen=True)
class Invoice:
    row_number: int
    customer_name: str
    email: str
    invoice_number: str
    amount_due: Decimal
    currency: str
    due_date: date


@dataclass(frozen=True)
class CheckedRow:
    """A row in its one group. ``invoice`` is set for overdue and not due rows;
    ``reason`` is set for skipped and blocked rows.
    """

    row_number: int
    group: RowGroup
    customer_name: str
    invoice_number: str
    reason: str | None = None
    invoice: Invoice | None = None


@dataclass(frozen=True)
class ReminderDraft:
    """One customer's reminder. A draft with a ``problem`` must not be sent."""

    email: str
    customer_name: str
    invoices: tuple[Invoice, ...]
    subject: str
    body: str
    problem: str | None = None


# --- Today -----------------------------------------------------------------


def today_in(timezone: str, now: datetime) -> date:
    """The calendar date in ``timezone`` at the moment ``now``."""
    if now.tzinfo is None:
        raise ValueError("now must be timezone-aware")
    try:
        zone = ZoneInfo(timezone)
    # A bad name can surface as a missing key, a malformed path, or an OS error
    # when it happens to name a folder in the timezone database.
    except (KeyError, ValueError, OSError) as exc:
        raise UnknownTimezoneError(timezone) from exc
    return now.astimezone(zone).date()


# --- Columns ---------------------------------------------------------------

_COLUMN_NAMES = {
    "customer_name": ("customer name", "customer", "client", "client name", "name"),
    "email": ("email", "e mail", "email address", "customer email"),
    "invoice_number": ("invoice number", "invoice", "invoice no", "invoice id"),
    "amount_due": ("amount due", "balance due", "balance", "outstanding balance"),
    "currency": ("currency", "currency code"),
    "due_date": ("due date", "date due", "payment due date"),
    "status": ("status", "invoice status", "payment status"),
}


def suggest_mapping(headers: Sequence[str]) -> dict[str, str]:
    """A starting point for the owner to confirm. A plain "amount" column is
    left out on purpose: it may be the invoice total, not the balance owed.
    """
    by_name: dict[str, str] = {}
    for header in headers:
        by_name.setdefault(re.sub(r"[\W_]+", " ", header).strip().casefold(), header)
    return {
        field: by_name[name]
        for field, names in _COLUMN_NAMES.items()
        if (name := next((n for n in names if n in by_name), None)) is not None
    }


def apply_mapping(rows: Iterable[SheetRow], mapping: Mapping[str, str]) -> list[SheetRow]:
    """Rename the owner's columns to our field names, dropping the others."""
    unknown = sorted(set(mapping) - set(ALL_FIELDS))
    if unknown:
        raise ColumnMappingError(f"Unknown field: {', '.join(unknown)}.")
    missing = [_label(field) for field in REQUIRED_FIELDS if not mapping.get(field)]
    if missing:
        raise ColumnMappingError(f"Choose a column for: {', '.join(missing)}.")
    chosen = {field: column for field, column in mapping.items() if column}
    if len(set(chosen.values())) != len(chosen):
        raise ColumnMappingError("Each column can only be used once.")

    renamed = []
    for row in rows:
        absent = [column for column in chosen.values() if column not in row.cells]
        if absent:
            raise ColumnMappingError(f"The file has no column called {', '.join(absent)}.")
        cells = {field: row.cells[column] for field, column in chosen.items()}
        renamed.append(SheetRow(row.row_number, cells))
    return renamed


# --- Reading one value -----------------------------------------------------

_ISO_DATE = re.compile(r"[0-9]{4}-[0-9]{2}-[0-9]{2}")
_ORDERED_DATE = re.compile(r"([0-9]{1,2})([/.-])([0-9]{1,2})\2([0-9]{4})")
_PLAIN_AMOUNT = re.compile(r"-?[0-9]+(\.[0-9]+)?")
# Commas are only certain to be thousands separators when there are several of
# them, or when a decimal point follows. "1,250" alone could be 1.25.
_GROUPED_AMOUNT = re.compile(r"-?[0-9]{1,3}((,[0-9]{3})+\.[0-9]+|(,[0-9]{3}){2,})")
_AMBIGUOUS_AMOUNT = re.compile(r"-?[0-9]{1,3},[0-9]{3}")


_EXCEL_ERRORS = frozenset(
    {"#N/A", "#REF!", "#VALUE!", "#NAME?", "#DIV/0!", "#NULL!", "#NUM!", "#SPILL!", "#CALC!"}
)


class _ValueProblem(Exception):
    """One value cannot be used. The message is shown to the owner."""


def _label(field: str) -> str:
    return field.replace("_", " ")


def _text(value: object) -> str:
    if value is None:
        return ""
    if isinstance(value, float) and value.is_integer():
        return str(int(value))  # Excel stores invoice number 1001 as 1001.0
    return str(value).strip()


def _has_hidden_characters(text: str) -> bool:
    """Line breaks, control characters and broken Unicode."""
    return any(unicodedata.category(char) in {"Cc", "Cs", "Zl", "Zp"} for char in text)


def _single_line(value: object, field: str, max_length: int) -> str:
    text = _text(value)
    if text in _EXCEL_ERRORS:
        raise _ValueProblem(f"The {_label(field)} is an Excel error, {text}.")
    # Line breaks could add email headers or fake lines to a message.
    if _has_hidden_characters(text):
        raise _ValueProblem(f"The {_label(field)} contains a line break or hidden character.")
    if len(text) > max_length:
        raise _ValueProblem(f"The {_label(field)} is longer than {max_length} characters.")
    return text


def _parse_email(value: object) -> str:
    try:
        return validate_email(_text(value), check_deliverability=False).normalized.lower()
    except EmailNotValidError as exc:
        raise _ValueProblem("The email address is not valid.") from exc


def _parse_currency(value: object) -> str:
    code = _text(value).upper()
    if code not in CURRENCY_DECIMALS:
        raise _ValueProblem("The currency is not a known three-letter code, such as USD.")
    return code


def _parse_amount(value: object) -> Decimal:
    if isinstance(value, bool):
        raise _ValueProblem("The amount due is not a number.")
    # Excel only ever stores binary floats, and shows 15 significant digits.
    # Reading those same digits gives the exact number the owner sees.
    text = format(value, ".15g") if isinstance(value, float) else _text(value)

    if _AMBIGUOUS_AMOUNT.fullmatch(text):
        raise _ValueProblem(
            f'The amount due "{text}" is unclear. Write it without the comma, such as 1250.00.'
        )
    if not (_PLAIN_AMOUNT.fullmatch(text) or _GROUPED_AMOUNT.fullmatch(text)):
        raise _ValueProblem("The amount due is not a number.")
    amount = Decimal(text.replace(",", ""))
    if abs(amount) >= _MAX_AMOUNT:
        raise _ValueProblem("The amount due is too large.")
    return amount


def _check_decimals(amount: Decimal, currency: str) -> None:
    allowed = CURRENCY_DECIMALS[currency]
    written = max(0, -int(amount.as_tuple().exponent))
    # "1000.00 RWF" is clear, but "1.000" may be one thousand, so extra zeros
    # are only accepted up to the usual two.
    if written > max(allowed, 2) or amount != round(amount, allowed):
        raise _ValueProblem(f"The amount due has too many decimals for {currency}.")


def _parse_due_date(value: object, date_order: DateOrder | None) -> date:
    if isinstance(value, datetime):
        return value.date()
    if isinstance(value, date):
        return value

    text = _text(value)
    if _ISO_DATE.fullmatch(text):
        try:
            return date.fromisoformat(text)
        except ValueError as exc:
            raise _ValueProblem(f'The due date "{text}" does not exist.') from exc

    match = _ORDERED_DATE.fullmatch(text)
    if match is None:
        raise _ValueProblem("The due date is not in a format Dispatch can read.")
    if date_order is None:
        raise DateOrderRequiredError
    first, second, year = int(match[1]), int(match[3]), int(match[4])
    day, month = (first, second) if date_order is DateOrder.DAY_FIRST else (second, first)
    try:
        return date(year, month, day)
    except ValueError as exc:
        order = "day first" if date_order is DateOrder.DAY_FIRST else "month first"
        raise _ValueProblem(f'The due date "{text}" does not exist when read {order}.') from exc


def needs_date_order(rows: Iterable[SheetRow]) -> bool:
    """Whether the owner must say if dates are day first or month first."""
    return any(
        isinstance(value := row.cells.get("due_date"), str)
        and _ORDERED_DATE.fullmatch(value.strip()) is not None
        for row in rows
    )


# --- Checking the rows -----------------------------------------------------


def _status(row: SheetRow) -> str:
    return re.sub(r"[\s_-]+", " ", _text(row.cells.get("status"))).strip().casefold()


def _same_name(name: str) -> str:
    return " ".join(name.split()).casefold()


def _comparison_key(row: SheetRow, date_order: DateOrder | None) -> tuple[object, ...]:
    """What two rows must share to be the same row. Values that mean the same
    (100 and 100.00) match; unreadable values are compared as they were typed.
    """

    def read(field: str, parse) -> object:
        try:
            return parse(row.cells.get(field))
        except _ValueProblem:
            return _text(row.cells.get(field))

    return (
        _same_name(_text(row.cells.get("customer_name"))),
        read("email", _parse_email),
        read("amount_due", _parse_amount),
        read("currency", _parse_currency),
        read("due_date", lambda value: _parse_due_date(value, date_order)),
        _status(row),
    )


def _join_rows(numbers: Sequence[int]) -> str:
    if len(numbers) == 1:
        return f"row {numbers[0]}"
    return f"rows {', '.join(map(str, numbers[:-1]))} and {numbers[-1]}"


def _repeated_rows(
    rows: Sequence[SheetRow], date_order: DateOrder | None
) -> dict[int, tuple[RowGroup, str]]:
    """Copies of a row, and rows that disagree about the same invoice number."""
    by_number: dict[str, list[SheetRow]] = {}
    for row in rows:
        number = _text(row.cells.get("invoice_number")).casefold()
        if number:
            by_number.setdefault(number, []).append(row)

    found: dict[int, tuple[RowGroup, str]] = {}
    for same_number in by_number.values():
        if len(same_number) == 1:
            continue
        numbers = [row.row_number for row in same_number]
        if len({_comparison_key(row, date_order) for row in same_number}) == 1:
            for number in numbers[1:]:
                found[number] = (RowGroup.SKIPPED, f"This is a copy of row {numbers[0]}.")
            continue
        for number in numbers:
            others = [other for other in numbers if other != number]
            found[number] = (
                RowGroup.BLOCKED,
                f"The same invoice number has different details in {_join_rows(others)}.",
            )
    return found


def _read_invoice(
    row: SheetRow, date_order: DateOrder | None
) -> tuple[Invoice | None, dict[str, object], list[str]]:
    """The invoice, or every problem that stops the row from being one. The
    values that could be read are returned either way.
    """
    problems: list[str] = []
    missing = [f for f in REQUIRED_FIELDS if not _text(row.cells.get(f))]
    if missing:
        problems.append(f"Missing {', '.join(_label(field) for field in missing)}.")

    parsers = {
        "customer_name": lambda v: _single_line(v, "customer_name", MAX_NAME_LENGTH),
        "email": _parse_email,
        "invoice_number": lambda v: _single_line(v, "invoice_number", MAX_INVOICE_NUMBER_LENGTH),
        "amount_due": _parse_amount,
        "currency": _parse_currency,
        "due_date": lambda v: _parse_due_date(v, date_order),
    }
    values: dict = {}
    for field, parse in parsers.items():
        if field in missing:
            continue
        try:
            values[field] = parse(row.cells[field])
        except _ValueProblem as problem:
            problems.append(str(problem))

    amount = values.get("amount_due")
    if amount is not None and amount < 0:
        problems.append("The amount due is below zero.")
    if amount is not None and "currency" in values:
        try:
            _check_decimals(amount, values["currency"])
        except _ValueProblem as problem:
            problems.append(str(problem))

    if _status(row) not in OPEN_STATUSES:
        problems.append(f'The status "{_text(row.cells.get("status"))}" is not one Dispatch knows.')

    invoice = None if problems else Invoice(row_number=row.row_number, **values)
    return invoice, values, problems


def check_rows(
    rows: Sequence[SheetRow], *, today: date, date_order: DateOrder | None = None
) -> list[CheckedRow]:
    """Put every row in exactly one group, in the order of the file.

    The order of the checks matters. Repeated invoice numbers come first, so a
    "paid" row and an "unpaid" row for the same invoice are both blocked instead
    of the unpaid one being chased. Closed statuses come before missing values,
    because a paid invoice needs no reminder even if its row is incomplete.
    """
    if date_order is None and needs_date_order(rows):
        raise DateOrderRequiredError

    filled = [row for row in rows if any(_text(value) for value in row.cells.values())]
    repeated = _repeated_rows(filled, date_order)
    filled_numbers = {row.row_number for row in filled}

    checked: list[CheckedRow] = []
    names_by_email: dict[str, set[str]] = {}

    for row in rows:
        result = CheckedRow(
            row_number=row.row_number,
            group=RowGroup.SKIPPED,
            customer_name=_text(row.cells.get("customer_name")),
            invoice_number=_text(row.cells.get("invoice_number")),
        )
        if row.row_number not in filled_numbers:
            checked.append(replace(result, reason="The row is empty."))
            continue
        if row.row_number in repeated:
            group, reason = repeated[row.row_number]
            checked.append(replace(result, group=group, reason=reason))
            if group is RowGroup.SKIPPED:
                continue
        elif _status(row) in CLOSED_STATUSES:
            status = _text(row.cells.get("status")).lower()
            checked.append(replace(result, reason=f"The status is {status}."))
            continue

        invoice, values, problems = _read_invoice(row, date_order)
        # Blocked rows still count here: a second name for an address is a
        # warning sign even when that row has another problem too.
        if "email" in values and "customer_name" in values:
            names_by_email.setdefault(values["email"], set()).add(
                _same_name(values["customer_name"])
            )
        if row.row_number in repeated:
            continue

        if invoice is None:
            result = replace(result, group=RowGroup.BLOCKED, reason=" ".join(problems))
        elif invoice.amount_due == 0:
            result = replace(result, reason="Nothing is owed on this invoice.")
        else:
            group = RowGroup.OVERDUE if invoice.due_date < today else RowGroup.NOT_DUE
            result = replace(result, group=group, invoice=invoice)
        checked.append(result)

    return [_block_if_names_differ(row, names_by_email) for row in checked]


def _block_if_names_differ(row: CheckedRow, names_by_email: dict[str, set[str]]) -> CheckedRow:
    if row.invoice is None or len(names_by_email[row.invoice.email]) == 1:
        return row
    return replace(
        row,
        group=RowGroup.BLOCKED,
        invoice=None,
        reason=f"{row.invoice.email} is used for more than one customer name.",
    )


def overdue_invoices(checked: Iterable[CheckedRow]) -> list[Invoice]:
    return [row.invoice for row in checked if row.group is RowGroup.OVERDUE and row.invoice]


def totals_by_currency(invoices: Iterable[Invoice]) -> dict[str, Decimal]:
    """One total per currency. Different currencies are never added together."""
    totals: dict[str, Decimal] = {}
    for invoice in invoices:
        totals[invoice.currency] = totals.get(invoice.currency, Decimal(0)) + invoice.amount_due
    return dict(sorted(totals.items()))


# --- Drafting the reminders ------------------------------------------------

_SUBJECT_PLACEHOLDERS = frozenset({"customer_name"})
_BODY_PLACEHOLDERS = frozenset({"customer_name", "invoices"})
_PLACEHOLDER = re.compile(r"\{\{\s*(\w+)\s*\}\}")


def format_amount(amount: Decimal, currency: str) -> str:
    return f"{amount:,.{CURRENCY_DECIMALS[currency]}f} {currency}"


def format_date(value: date) -> str:
    """The month as a word, so no reader can swap the day and the month."""
    return f"{value.day} {_MONTHS[value.month - 1]} {value.year}"


def _invoice_line(invoice: Invoice) -> str:
    amount = format_amount(invoice.amount_due, invoice.currency)
    return f"- Invoice {invoice.invoice_number}: {amount}, due on {format_date(invoice.due_date)}"


def _check_placeholders(text: str, allowed: frozenset[str], where: str) -> None:
    unknown = sorted(set(_PLACEHOLDER.findall(text)) - allowed)
    if unknown:
        names = ", ".join(f"{{{{{name}}}}}" for name in unknown)
        raise ReminderTemplateError(f"The {where} cannot use {names}.")
    rest = _PLACEHOLDER.sub("", text)
    if "{{" in rest or "}}" in rest:
        raise ReminderTemplateError(f"The {where} has a detail in {{{{ }}}} that is not complete.")


def check_template(subject: str, body: str) -> None:
    if not subject.strip():
        raise ReminderTemplateError("Write a subject.")
    if not body.strip():
        raise ReminderTemplateError("Write a message.")
    if _has_hidden_characters(subject):
        raise ReminderTemplateError("The subject must be a single line.")
    if _has_hidden_characters(re.sub(r"[\r\n\t]", "", body)):
        raise ReminderTemplateError("The message contains a hidden character.")
    _check_placeholders(subject, _SUBJECT_PLACEHOLDERS, "subject")
    _check_placeholders(body, _BODY_PLACEHOLDERS, "message")
    if "invoices" not in _PLACEHOLDER.findall(body):
        raise ReminderTemplateError(
            "The message must include {{invoices}}, so customers see what they owe."
        )


def build_drafts(
    invoices: Iterable[Invoice], *, subject: str = DEFAULT_SUBJECT, body: str = DEFAULT_BODY
) -> list[ReminderDraft]:
    """One finished email per customer address, listing each invoice.

    The text is complete: nothing is left to fill in at send time. Spreadsheet
    values are inserted in a single pass, so a customer called "{{invoices}}"
    stays exactly that.
    """
    check_template(subject, body)

    by_email: dict[str, list[Invoice]] = {}
    for invoice in invoices:
        by_email.setdefault(invoice.email, []).append(invoice)

    drafts = []
    for email, owed in by_email.items():
        owed.sort(key=lambda invoice: (invoice.due_date, invoice.row_number))
        name = owed[0].customer_name
        final_subject = render_template(subject, {"customer_name": name})
        final_body = render_template(
            body,
            {"customer_name": name, "invoices": "\n".join(map(_invoice_line, owed))},
        )
        problem = None
        if len(final_subject) > MAX_SUBJECT_LENGTH:
            problem = f"The subject is longer than {MAX_SUBJECT_LENGTH} characters."
        elif len(final_body) > MAX_BODY_LENGTH:
            problem = f"The message is longer than {MAX_BODY_LENGTH} characters."
        drafts.append(ReminderDraft(email, name, tuple(owed), final_subject, final_body, problem))
    return drafts
