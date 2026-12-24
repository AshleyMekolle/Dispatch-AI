"""The invoice reminder rules, tested directly: no app, database or clock."""

from __future__ import annotations

from datetime import UTC, date, datetime, timedelta
from decimal import Decimal

import pytest

from app.services.invoice_rules import (
    MAX_BODY_LENGTH,
    CheckedRow,
    ColumnMappingError,
    DateOrder,
    DateOrderRequiredError,
    ReminderTemplateError,
    RowGroup,
    SheetRow,
    UnknownTimezoneError,
    apply_mapping,
    build_drafts,
    check_rows,
    format_amount,
    needs_date_order,
    overdue_invoices,
    suggest_mapping,
    today_in,
    totals_by_currency,
)

TODAY = date(2026, 3, 10)


def _row(row_number: int = 2, **cells: object) -> SheetRow:
    return SheetRow(
        row_number,
        {
            "customer_name": "Acme Ltd",
            "email": "accounts@acme.example",
            "invoice_number": f"INV-{row_number}",
            "amount_due": "100.00",
            "currency": "USD",
            "due_date": "2026-03-01",
            "status": "",
            **cells,
        },
    )


def _check(*rows: SheetRow, date_order: DateOrder | None = None) -> list[CheckedRow]:
    return check_rows(rows, today=TODAY, date_order=date_order)


def _one(date_order: DateOrder | None = None, **cells: object) -> CheckedRow:
    [checked] = _check(_row(**cells), date_order=date_order)
    return checked


def _groups(checked: list[CheckedRow]) -> list[RowGroup]:
    return [row.group for row in checked]


def _drafts(*rows: SheetRow, **template: str):
    return build_drafts(overdue_invoices(_check(*rows)), **template)


# --- Due dates and today ---


@pytest.mark.parametrize(
    ("days", "group"), [(-1, RowGroup.OVERDUE), (0, RowGroup.NOT_DUE), (1, RowGroup.NOT_DUE)]
)
def test_only_invoices_due_before_today_are_overdue(days: int, group: RowGroup) -> None:
    due = TODAY + timedelta(days=days)
    assert _one(due_date=due.isoformat()).group is group


def test_today_depends_on_the_confirmed_timezone() -> None:
    now = datetime(2026, 3, 10, 22, 30, tzinfo=UTC)
    assert today_in("Africa/Kigali", now) == date(2026, 3, 11)
    assert today_in("America/New_York", now) == date(2026, 3, 10)

    row = _row(due_date="2026-03-10")
    in_kigali = check_rows([row], today=today_in("Africa/Kigali", now))
    in_new_york = check_rows([row], today=today_in("America/New_York", now))
    assert _groups(in_kigali) == [RowGroup.OVERDUE]
    assert _groups(in_new_york) == [RowGroup.NOT_DUE]


@pytest.mark.parametrize("name", ["", "Mars/Base", "../../etc/passwd", "Africa", "UTC\x00"])
def test_unknown_timezone_is_rejected(name: str) -> None:
    with pytest.raises(UnknownTimezoneError):
        today_in(name, datetime.now(UTC))


def test_today_needs_an_aware_time() -> None:
    with pytest.raises(ValueError, match="timezone-aware"):
        today_in("UTC", datetime(2026, 3, 10))


# --- Dates ---


@pytest.mark.parametrize("value", [datetime(2026, 3, 1), date(2026, 3, 1), "2026-03-01"])
def test_excel_dates_and_iso_dates_are_read(value: object) -> None:
    invoice = _one(due_date=value).invoice
    assert invoice is not None
    assert invoice.due_date == date(2026, 3, 1)


@pytest.mark.parametrize("value", ["03/04/2026", "3-4-2026", "03.04.2026", "25/12/2026"])
def test_ambiguous_dates_are_never_guessed(value: str) -> None:
    assert needs_date_order([_row(due_date=value)])
    with pytest.raises(DateOrderRequiredError):
        _one(due_date=value)


def test_date_order_decides_how_a_date_is_read() -> None:
    day_first = _one(DateOrder.DAY_FIRST, due_date="03/02/2026").invoice
    month_first = _one(DateOrder.MONTH_FIRST, due_date="03/02/2026").invoice
    assert day_first is not None and day_first.due_date == date(2026, 2, 3)
    assert month_first is not None and month_first.due_date == date(2026, 3, 2)


def test_clear_dates_do_not_need_a_date_order() -> None:
    assert not needs_date_order([_row(due_date="2026-03-01"), _row(due_date=date(2026, 3, 1))])


@pytest.mark.parametrize(
    "value", ["2026-02-30", "25/12/2026", "03/04/26", "3 April 2026", "soon", 46000]
)
def test_unreadable_dates_are_blocked(value: object) -> None:
    checked = _one(DateOrder.MONTH_FIRST, due_date=value)
    assert checked.group is RowGroup.BLOCKED
    assert "due date" in (checked.reason or "")


# --- Status ---


@pytest.mark.parametrize("status", ["paid", "PAID", " Void ", "Cancelled", "canceled"])
def test_closed_statuses_are_skipped(status: str) -> None:
    checked = _one(status=status)
    assert checked.group is RowGroup.SKIPPED
    assert checked.reason == f"The status is {status.strip().lower()}."


def test_a_closed_row_is_skipped_even_when_it_is_incomplete() -> None:
    assert _one(status="paid", email="", due_date=None).group is RowGroup.SKIPPED


@pytest.mark.parametrize("status", [None, "", "Unpaid", "open", "SENT", "partially_paid"])
def test_open_statuses_are_checked_normally(status: str | None) -> None:
    assert _one(status=status).group is RowGroup.OVERDUE


def test_unknown_status_is_blocked_with_its_name() -> None:
    checked = _one(status="Disputed")
    assert checked.group is RowGroup.BLOCKED
    assert '"Disputed"' in (checked.reason or "")


def test_the_status_column_is_optional() -> None:
    row = _row()
    cells = {key: value for key, value in row.cells.items() if key != "status"}
    assert _groups(_check(SheetRow(2, cells))) == [RowGroup.OVERDUE]


# --- Amounts and currencies ---


@pytest.mark.parametrize(
    ("value", "expected"),
    [
        ("1250", "1250"),
        ("1250.50", "1250.50"),
        ("1,250.50", "1250.50"),
        ("1,250,000", "1250000"),
        (1250, "1250"),
        (1250.1, "1250.1"),
        (0.1 + 0.2, "0.3"),  # an Excel formula result, shown as 0.3
    ],
)
def test_amounts_are_exact_decimals(value: object, expected: str) -> None:
    invoice = _one(amount_due=value).invoice
    assert invoice is not None
    assert isinstance(invoice.amount_due, Decimal)
    assert invoice.amount_due == Decimal(expected)


@pytest.mark.parametrize(
    "value",
    [
        "1,250",
        "1.250,50",
        "1.250",
        "$100",
        "abc",
        "1e5",
        "NaN",
        "(100)",
        "10.123",
        True,
        float("nan"),
        float("inf"),
        "9" * 20,
    ],
)
def test_unclear_or_invalid_amounts_are_blocked(value: object) -> None:
    checked = _one(amount_due=value)
    assert checked.group is RowGroup.BLOCKED
    assert "amount due" in (checked.reason or "")


def test_zero_is_skipped_and_negative_is_blocked() -> None:
    assert _one(amount_due="0.00").group is RowGroup.SKIPPED
    negative = _one(amount_due="-5")
    assert negative.group is RowGroup.BLOCKED
    assert "below zero" in (negative.reason or "")


@pytest.mark.parametrize("value", ["$", "US", "ABC", "dollars"])
def test_unknown_currencies_are_blocked(value: str) -> None:
    checked = _one(currency=value)
    assert checked.group is RowGroup.BLOCKED
    assert "currency" in (checked.reason or "")


def test_decimals_follow_the_currency() -> None:
    assert _one(currency="rwf", amount_due="1000.00").group is RowGroup.OVERDUE
    assert _one(currency="RWF", amount_due="1000.50").group is RowGroup.BLOCKED
    assert _one(currency="RWF", amount_due="1.000").group is RowGroup.BLOCKED
    assert _one(currency="KWD", amount_due="1.255").group is RowGroup.OVERDUE
    assert format_amount(Decimal("1250.5"), "USD") == "1,250.50 USD"
    assert format_amount(Decimal("250000.00"), "RWF") == "250,000 RWF"


# --- Missing and invalid values ---


@pytest.mark.parametrize(
    "field", ["customer_name", "email", "invoice_number", "amount_due", "currency", "due_date"]
)
@pytest.mark.parametrize("blank", [None, "", "   "])
def test_missing_required_values_are_blocked(field: str, blank: object) -> None:
    checked = _one(**{field: blank})
    assert checked.group is RowGroup.BLOCKED
    assert checked.reason == f"Missing {field.replace('_', ' ')}."


def test_every_problem_in_a_row_is_reported() -> None:
    reason = _one(email="nope", currency="XX", due_date="").reason or ""
    assert "Missing due date." in reason
    assert "email address" in reason
    assert "currency" in reason


@pytest.mark.parametrize("field", ["customer_name", "invoice_number"])
@pytest.mark.parametrize("line_break", ["\n", "\r\n", "\u2028", "\x00", "\x85"])
def test_line_breaks_that_could_inject_headers_are_blocked(field: str, line_break: str) -> None:
    checked = _one(**{field: f"Acme{line_break}Bcc: evil@example.com"})
    assert checked.group is RowGroup.BLOCKED
    assert "line break" in (checked.reason or "")


def test_an_email_with_an_extra_header_is_blocked() -> None:
    assert _one(email="a@acme.example\nBcc: evil@example.com").group is RowGroup.BLOCKED


# --- Repeated rows ---


def test_identical_rows_keep_one_and_report_the_copies() -> None:
    checked = _check(
        _row(2, invoice_number="INV-1", amount_due="100"),
        _row(3, invoice_number="inv-1", amount_due=100.0, email="ACCOUNTS@acme.example"),
        _row(4, invoice_number="INV-1", due_date=datetime(2026, 3, 1)),
    )
    assert _groups(checked) == [RowGroup.OVERDUE, RowGroup.SKIPPED, RowGroup.SKIPPED]
    assert checked[1].reason == checked[2].reason == "This is a copy of row 2."


@pytest.mark.parametrize(
    "change",
    [
        {"amount_due": "90"},
        {"due_date": "2026-02-01"},
        {"currency": "EUR"},
        {"email": "other@acme.example"},
        {"customer_name": "Other"},
        {"status": "paid"},
    ],
)
def test_conflicting_rows_for_one_invoice_are_all_blocked(change: dict[str, str]) -> None:
    checked = _check(
        _row(2, invoice_number="INV-1"),
        _row(3, invoice_number="INV-1"),
        _row(4, invoice_number="INV-1", **change),
    )
    assert _groups(checked) == [RowGroup.BLOCKED] * 3
    assert checked[0].reason == ("The same invoice number has different details in rows 3 and 4.")


def test_excel_number_and_text_invoice_numbers_match() -> None:
    checked = _check(_row(2, invoice_number=1001.0), _row(3, invoice_number="1001"))
    assert _groups(checked) == [RowGroup.OVERDUE, RowGroup.SKIPPED]


def test_one_address_with_two_names_blocks_those_rows() -> None:
    checked = _check(
        _row(2),
        _row(3, customer_name="Beta Ltd", due_date="2026-04-01"),
        _row(4, email="other@example.com"),
    )
    assert _groups(checked) == [RowGroup.BLOCKED, RowGroup.BLOCKED, RowGroup.OVERDUE]
    assert "more than one customer name" in (checked[0].reason or "")


def test_a_second_name_counts_even_in_a_blocked_row() -> None:
    checked = _check(_row(2), _row(3, customer_name="Beta Ltd", amount_due="?"))
    assert _groups(checked) == [RowGroup.BLOCKED, RowGroup.BLOCKED]


def test_spacing_and_case_do_not_make_a_different_name() -> None:
    checked = _check(_row(2), _row(3, customer_name="ACME  ltd"))
    assert _groups(checked) == [RowGroup.OVERDUE, RowGroup.OVERDUE]


# --- Every row in one group ---


def test_every_row_appears_once_with_a_reason_when_left_out() -> None:
    empty = SheetRow(6, dict.fromkeys(_row().cells))
    rows = [_row(2), _row(3, due_date="2026-12-01"), _row(4, status="paid"), _row(5, email="x")]
    checked = _check(*rows, empty)
    assert [row.row_number for row in checked] == [2, 3, 4, 5, 6]
    assert _groups(checked) == [
        RowGroup.OVERDUE,
        RowGroup.NOT_DUE,
        RowGroup.SKIPPED,
        RowGroup.BLOCKED,
        RowGroup.SKIPPED,
    ]
    for row in checked:
        left_out = row.group in {RowGroup.SKIPPED, RowGroup.BLOCKED}
        assert bool(row.reason) is left_out
        assert (row.invoice is None) is left_out


def test_totals_keep_currencies_apart() -> None:
    checked = _check(
        _row(2, amount_due="0.10"), _row(3, amount_due="0.20"), _row(4, currency="EUR")
    )
    totals = totals_by_currency(overdue_invoices(checked))
    assert totals == {"EUR": Decimal("100.00"), "USD": Decimal("0.30")}


# --- Columns ---


def test_columns_are_suggested_but_a_plain_amount_is_left_to_the_owner() -> None:
    headers = ["Client", "E-mail", "Invoice No.", "Amount", "Currency", "Due_Date", "Status"]
    assert suggest_mapping(headers) == {
        "customer_name": "Client",
        "email": "E-mail",
        "invoice_number": "Invoice No.",
        "currency": "Currency",
        "due_date": "Due_Date",
        "status": "Status",
    }


_MAPPING = {
    "customer_name": "A",
    "email": "B",
    "invoice_number": "C",
    "amount_due": "D",
    "currency": "E",
    "due_date": "F",
}


def test_mapping_renames_columns_and_drops_the_rest() -> None:
    [row] = apply_mapping([SheetRow(2, dict.fromkeys("ABCDEFG", "x"))], _MAPPING)
    assert row.row_number == 2
    assert set(row.cells) == set(_MAPPING)


@pytest.mark.parametrize(
    ("change", "message"),
    [
        ({"email": ""}, "Choose a column for: email"),
        ({"email": "A"}, "only be used once"),
        ({"email": "Z"}, "no column called Z"),
        ({"notes": "G"}, "Unknown field: notes"),
    ],
)
def test_bad_mappings_are_rejected(change: dict[str, str], message: str) -> None:
    with pytest.raises(ColumnMappingError, match=message):
        apply_mapping([SheetRow(2, dict.fromkeys("ABCDEFG", "x"))], {**_MAPPING, **change})


# --- Drafts ---


def test_one_draft_per_customer_lists_every_overdue_invoice() -> None:
    [acme, beta] = _drafts(
        _row(2, amount_due="1250.5", due_date="2026-03-04"),
        _row(3, currency="EUR", due_date="2026-02-01"),
        _row(4, due_date="2026-12-01"),
        _row(5, customer_name="Beta", email="beta@example.com"),
    )
    assert acme.email == "accounts@acme.example"
    assert acme.subject == "Payment reminder for Acme Ltd"
    assert (
        "- Invoice INV-3: 100.00 EUR, due on 1 February 2026\n"
        "- Invoice INV-2: 1,250.50 USD, due on 4 March 2026\n"
    ) in acme.body
    assert "INV-4" not in acme.body
    assert "If you have already paid, please ignore this message." in acme.body
    assert beta.email == "beta@example.com"
    assert acme.problem is None


def test_drafts_never_add_currencies_or_count_days() -> None:
    [draft] = _drafts(_row(2), _row(3, currency="EUR", amount_due="50"))
    assert "150" not in draft.body
    assert "days" not in draft.body


def test_spreadsheet_values_are_never_treated_as_a_template() -> None:
    [draft] = _drafts(_row(customer_name="{{invoices}}"))
    assert draft.subject == "Payment reminder for {{invoices}}"
    assert draft.body.startswith("Hello {{invoices}},")


def test_an_edited_template_is_used() -> None:
    [draft] = _drafts(_row(), subject="Hi {{ customer_name }}", body="Owed:\n{{invoices}}")
    assert draft.subject == "Hi Acme Ltd"
    assert draft.body == "Owed:\n- Invoice INV-2: 100.00 USD, due on 1 March 2026"


@pytest.mark.parametrize(
    ("subject", "body", "message"),
    [
        (" ", "{{invoices}}", "Write a subject"),
        ("Hi", " ", "Write a message"),
        ("Hi\r\nBcc: evil@example.com", "{{invoices}}", "single line"),
        ("{{invoices}}", "{{invoices}}", "subject cannot use"),
        ("Hi", "{{invoices}} {{total}}", "message cannot use"),
        ("Hi", "{{invoices}} {{customer name}}", "not complete"),
        ("Hi", "Please pay.", "must include"),
    ],
)
def test_bad_templates_are_rejected(subject: str, body: str, message: str) -> None:
    with pytest.raises(ReminderTemplateError, match=message):
        build_drafts([], subject=subject, body=body)


def test_a_draft_that_is_too_long_has_a_problem_and_others_do_not() -> None:
    rows = [_row(n) for n in range(2, 302)]
    long_draft, short_draft = _drafts(*rows, _row(400, email="b@example.com"))
    assert len(long_draft.body) > MAX_BODY_LENGTH
    assert "longer than" in (long_draft.problem or "")
    assert short_draft.problem is None


def test_no_overdue_invoices_means_no_drafts() -> None:
    assert _drafts(_row(status="paid")) == []
