"""Invoice reminders over HTTP: upload, check, preview, plan, approve, send.

Only the clock and Gmail's network boundary are replaced.
"""

from __future__ import annotations

import io
import json
import uuid
from datetime import UTC, date, datetime

import pytest
from httpx import AsyncClient, Response
from openpyxl import Workbook
from sqlalchemy import select, update

from app.integrations.gmail.client import GmailClient, GmailSendResult
from app.integrations.gmail.errors import GmailRateLimitError
from app.models.enums import WorkflowEventType
from app.models.event import WorkflowEvent
from app.models.workflow import WorkflowStep
from app.services import invoice_reminder_service
from tests.test_gmail_execution import _connect_gmail, _register, _settings, running_app

HEADER = "Client,Email,Invoice,Balance,Currency,Due,Status"
MAPPING = {
    "customer_name": "Client",
    "email": "Email",
    "invoice_number": "Invoice",
    "amount_due": "Balance",
    "currency": "Currency",
    "due_date": "Due",
    "status": "Status",
}
INVOICES = "\n".join(
    [
        HEADER,
        "Acme,acme@example.com,A-1,100.00,USD,2026-03-01,",
        "Acme,acme@example.com,A-2,50.00,EUR,2026-03-02,unpaid",
        "Beta,beta@example.com,B-1,75.50,USD,2026-02-01,",
        "Gamma,gamma@example.com,G-1,10,USD,2026-12-01,",
        "Delta,delta@example.com,D-1,10,USD,2026-01-01,paid",
        "Echo,not-an-email,E-1,10,USD,2026-01-01,",
    ]
)


@pytest.fixture(autouse=True)
def _fixed_clock(monkeypatch: pytest.MonkeyPatch) -> None:
    _set_clock(monkeypatch, datetime(2026, 3, 10, 12, tzinfo=UTC))


def _set_clock(monkeypatch: pytest.MonkeyPatch, now: datetime) -> None:
    monkeypatch.setattr(invoice_reminder_service, "utc_now", lambda: now)


async def _post(
    client: AsyncClient,
    headers: dict[str, str],
    path: str,
    *,
    content: str | bytes = INVOICES,
    filename: str = "invoices.csv",
    **options: object,
) -> Response:
    data = {"options": json.dumps({"mapping": MAPPING, "timezone": "UTC", **options})}
    content = content.encode() if isinstance(content, str) else content
    return await client.post(
        f"/api/v1/invoices/{path}",
        headers=headers,
        files={"file": (filename, content)},
        data=data if path != "columns" else None,
    )


async def _create_plan(client: AsyncClient, headers: dict[str, str], **options) -> dict:
    drafts = await _post(client, headers, "drafts", **options)
    assert drafts.status_code == 200, drafts.text
    body = drafts.json()
    plan = await _post(
        client,
        headers,
        "plans",
        **{
            "review_id": body["review_id"],
            "selected_emails": [draft["email"] for draft in body["drafts"]],
            **options,
        },
    )
    assert plan.status_code == 201, plan.text
    return plan.json()


def _mock_gmail(monkeypatch: pytest.MonkeyPatch, *, fail: dict[str, Exception] | None = None):
    sent: list[tuple[str, str, str]] = []

    async def fake_send(self, *, access_token, to, subject, body):
        if fail and to in fail:
            raise fail[to]
        sent.append((to, subject, body))
        return GmailSendResult(message_id=f"msg-{to}")

    monkeypatch.setattr(GmailClient, "send_message", fake_send)
    return sent


# --- Reading and checking the file ---


async def test_columns_are_listed_with_a_suggested_mapping(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    response = await _post(client, headers, "columns")
    assert response.status_code == 200
    body = response.json()
    assert body["columns"] == HEADER.split(",")
    assert body["suggested_mapping"]["customer_name"] == "Client"
    assert body["total_rows"] == 6
    assert body["sample_rows"][0]["Invoice"] == "A-1"


async def test_check_puts_every_row_in_one_group(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    response = await _post(client, headers, "check")
    assert response.status_code == 200
    body = response.json()
    assert body["today"] == "2026-03-10"
    assert body["date_order_needed"] is False
    assert body["counts"] == {"OVERDUE": 3, "NOT_DUE": 1, "SKIPPED": 1, "BLOCKED": 1}
    assert body["overdue_totals"] == ["50.00 EUR", "175.50 USD"]
    assert [row["row_number"] for row in body["rows"]] == [2, 3, 4, 5, 6, 7]
    assert body["rows"][4]["reason"] == "The status is paid."
    assert body["rows"][5]["reason"] == "The email address is not valid."


async def test_today_follows_the_confirmed_timezone(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    _set_clock(monkeypatch, datetime(2026, 3, 1, 22, 30, tzinfo=UTC))
    in_utc = (await _post(client, headers, "check", timezone="UTC")).json()
    in_kigali = (await _post(client, headers, "check", timezone="Africa/Kigali")).json()
    assert (in_utc["today"], in_utc["counts"]["OVERDUE"]) == ("2026-03-01", 1)
    assert (in_kigali["today"], in_kigali["counts"]["OVERDUE"]) == ("2026-03-02", 2)


async def test_ambiguous_dates_ask_for_the_order(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    content = f"{HEADER}\nAcme,acme@example.com,A-1,100,USD,03/02/2026,"
    asked = (await _post(client, headers, "check", content=content)).json()
    assert asked["date_order_needed"] is True
    assert asked["rows"] == []

    drafts = await _post(client, headers, "drafts", content=content)
    assert drafts.status_code == 400

    answered = await _post(client, headers, "check", content=content, date_order="DAY_FIRST")
    assert answered.json()["rows"][0]["due_date"] == "2026-02-03"


async def test_excel_dates_numbers_and_blank_rows_are_read(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    workbook = Workbook()
    sheet = workbook.active
    assert sheet is not None
    sheet.append(HEADER.split(","))
    sheet.append(["Acme", "acme@example.com", 1001, 99.9, "USD", datetime(2026, 3, 1), None])
    sheet.append([])
    sheet.append(["Beta", "beta@example.com", 1002, 5, "USD", date(2026, 3, 9), "Unpaid"])
    buffer = io.BytesIO()
    workbook.save(buffer)

    response = await _post(
        client, headers, "check", content=buffer.getvalue(), filename="invoices.XLSX"
    )
    rows = response.json()["rows"]
    assert [(row["row_number"], row["group"]) for row in rows] == [
        (2, "OVERDUE"),
        (3, "SKIPPED"),
        (4, "OVERDUE"),
    ]
    assert rows[0]["invoice_number"] == "1001"
    assert rows[0]["amount"] == "99.90 USD"


@pytest.mark.parametrize(
    ("content", "filename", "message"),
    [
        (b"", "a.csv", "empty"),
        (b"x", "a.pdf", "Unsupported"),
        (b"not a zip", "a.xlsx", "Could not read"),
        (b"\xff\xfe", "a.csv", "UTF-8"),
        (HEADER.encode(), "a.csv", "no data rows"),
        (b"\nA,B\n1,2", "a.csv", "first row"),
        (b"Amount,Amount\n1,2", "a.csv", 'More than one column is called "Amount"'),
        (b"A\n" + b"1\n" * 5001, "a.csv", "more than 5000 rows"),
    ],
)
async def test_unusable_files_get_a_plain_error(
    client: AsyncClient, content: bytes, filename: str, message: str
) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    response = await _post(client, headers, "columns", content=content, filename=filename)
    assert response.status_code == 400
    assert message in response.json()["detail"]


async def test_files_over_the_size_limit_are_refused(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    response = await _post(client, headers, "columns", content=b"A\n" + b"1" * 5 * 1024 * 1024)
    assert response.status_code == 413


@pytest.mark.parametrize(
    ("options", "status"),
    [
        ({"timezone": "Mars/Base"}, 400),
        ({"mapping": {**MAPPING, "email": ""}}, 400),
        ({"mapping": {**MAPPING, "email": "Nope"}}, 400),
        ({"date_order": "YEAR_FIRST"}, 422),
        ({"surprise": 1}, 422),
    ],
)
async def test_bad_options_are_refused(client: AsyncClient, options: dict, status: int) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    assert (await _post(client, headers, "check", **options)).status_code == status


@pytest.mark.parametrize("path", ["columns", "check", "drafts", "plans"])
async def test_every_route_needs_a_signed_in_user(client: AsyncClient, path: str) -> None:
    assert (await _post(client, {}, path)).status_code == 401


# --- Drafts and plans ---


async def test_drafts_use_the_default_text_until_it_is_edited(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    default = (await _post(client, headers, "drafts")).json()
    assert "{{invoices}}" in default["body"]
    assert [draft["email"] for draft in default["drafts"]] == [
        "acme@example.com",
        "beta@example.com",
    ]
    assert default["drafts"][0]["invoice_count"] == 2
    assert default["drafts"][0]["totals"] == ["50.00 EUR", "100.00 USD"]

    edited = (await _post(client, headers, "drafts", subject="Hi {{customer_name}}")).json()
    assert edited["drafts"][0]["subject"] == "Hi Acme"
    assert edited["review_id"] != default["review_id"]

    injected = await _post(client, headers, "drafts", subject="Hi\r\nBcc: evil@example.com")
    assert injected.status_code == 400


async def test_nothing_overdue_gives_no_drafts(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    content = f"{HEADER}\nAcme,acme@example.com,A-1,100,USD,2026-03-10,"
    response = await _post(client, headers, "drafts", content=content)
    assert response.status_code == 200
    assert response.json()["drafts"] == []


async def test_plan_freezes_only_the_selected_drafts(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    drafts = (await _post(client, headers, "drafts")).json()
    response = await _post(
        client,
        headers,
        "plans",
        review_id=drafts["review_id"],
        selected_emails=["beta@example.com"],
    )
    assert response.status_code == 201
    plan = response.json()
    assert plan["status"] == "DRAFT"
    [step] = plan["steps"]
    assert step["action_type"] == "send_invoice_reminders"
    beta = drafts["drafts"][1]
    assert step["params"] == {
        "checked_on": "2026-03-10",
        "timezone": "UTC",
        "messages": [
            {key: beta[key] for key in ("email", "customer_name", "subject", "body")},
        ],
    }


async def test_plan_is_refused_when_the_day_or_file_changed(
    client: AsyncClient, monkeypatch: pytest.MonkeyPatch
) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    review_id = (await _post(client, headers, "drafts")).json()["review_id"]
    choice = {"review_id": review_id, "selected_emails": ["beta@example.com"]}

    changed = INVOICES.replace("75.50", "95.50")
    assert (await _post(client, headers, "plans", content=changed, **choice)).status_code == 409
    _set_clock(monkeypatch, datetime(2026, 3, 11, 12, tzinfo=UTC))
    assert (await _post(client, headers, "plans", **choice)).status_code == 409
    assert (await client.get("/api/v1/workflows", headers=headers)).json() == []


async def test_bad_selections_are_refused(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    review_id = (await _post(client, headers, "drafts")).json()["review_id"]
    for selected in ([], ["stranger@example.com"], ["gamma@example.com"]):
        response = await _post(
            client, headers, "plans", review_id=review_id, selected_emails=selected
        )
        assert response.status_code == 400


async def test_over_500_customers_is_refused_before_a_plan_exists(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    lines = [f"C{n},c{n}@example.com,I-{n},1,USD,2026-01-01," for n in range(501)]
    content = "\n".join([HEADER, *lines])
    drafts = (await _post(client, headers, "drafts", content=content)).json()
    emails = [draft["email"] for draft in drafts["drafts"]]
    assert len(emails) == 501
    choice = {"content": content, "review_id": drafts["review_id"]}

    too_many = await _post(client, headers, "plans", selected_emails=emails, **choice)
    assert too_many.status_code == 400
    assert "up to 500" in too_many.json()["detail"]
    assert (await client.get("/api/v1/workflows", headers=headers)).json() == []

    allowed = await _post(client, headers, "plans", selected_emails=emails[:500], **choice)
    assert allowed.status_code == 201


async def test_the_general_route_cannot_create_a_reminder_plan(client: AsyncClient) -> None:
    headers, _, _ = await _register(client, "owner@example.com")
    params = (await _create_plan(client, headers))["steps"][0]["params"]
    response = await client.post(
        "/api/v1/workflows",
        headers=headers,
        json={"action_type": "send_invoice_reminders", "params": params},
    )
    assert response.status_code == 400


# --- Approving and sending ---


async def test_the_sent_emails_are_exactly_the_approved_ones(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = _settings()
    async with running_app(settings) as (client, session_factory):
        headers, user_id, _ = await _register(client, "owner@example.com")
        await _connect_gmail(client, settings, user_id, monkeypatch=monkeypatch)
        sent = _mock_gmail(monkeypatch)
        # A name that looks like a template must arrive untouched.
        plan = await _create_plan(
            client, headers, content=INVOICES.replace("Beta", "{{customer_name}} Zoë")
        )
        url = f"/api/v1/workflows/{plan['id']}"

        early = await client.post(f"{url}/executions", headers=headers)
        assert early.status_code == 409
        assert sent == []

        approved = (await client.post(f"{url}/approve", headers=headers)).json()
        # Sending on a later day must not change or recalculate anything.
        _set_clock(monkeypatch, datetime(2027, 1, 1, tzinfo=UTC))
        run = await client.post(f"{url}/executions", headers=headers)
        assert run.status_code == 200
        assert run.json()["steps"][0]["result"]["succeeded"] == 2

        messages = approved["steps"][0]["params"]["messages"]
        assert messages == plan["steps"][0]["params"]["messages"]
        assert sent == [(m["email"], m["subject"], m["body"]) for m in messages]
        assert "{{customer_name}} Zoë" in sent[1][1]

        async with session_factory() as session:
            events = await session.scalars(
                select(WorkflowEvent.event_type).where(
                    WorkflowEvent.workflow_id == uuid.UUID(plan["id"])
                )
            )
            assert set(events) == {
                WorkflowEventType.WORKFLOW_CREATED,
                WorkflowEventType.WORKFLOW_VERSION_CREATED,
                WorkflowEventType.WORKFLOW_APPROVED,
                WorkflowEventType.EXECUTION_STARTED,
                WorkflowEventType.STEP_STARTED,
                WorkflowEventType.STEP_COMPLETED,
                WorkflowEventType.EXECUTION_COMPLETED,
            }


async def test_a_rate_limit_stops_the_rest(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = _settings()
    async with running_app(settings) as (client, _):
        headers, user_id, _ = await _register(client, "owner@example.com")
        await _connect_gmail(client, settings, user_id, monkeypatch=monkeypatch)
        limit = GmailRateLimitError("Gmail API rate limit exceeded")
        sent = _mock_gmail(monkeypatch, fail={"acme@example.com": limit})
        plan = await _create_plan(client, headers)
        url = f"/api/v1/workflows/{plan['id']}"
        await client.post(f"{url}/approve", headers=headers)
        result = (await client.post(f"{url}/executions", headers=headers)).json()["steps"][0]
        assert sent == []
        assert [entry["email"] for entry in result["result"]["results"]] == ["acme@example.com"]


async def test_another_workspace_cannot_see_approve_or_run_the_plan(client: AsyncClient) -> None:
    owner, _, _ = await _register(client, "owner@example.com")
    stranger, _, _ = await _register(client, "stranger@example.com")
    url = f"/api/v1/workflows/{(await _create_plan(client, owner))['id']}"
    assert (await client.get(url, headers=stranger)).status_code == 404
    assert (await client.post(f"{url}/approve", headers=stranger)).status_code == 404
    await client.post(f"{url}/approve", headers=owner)
    assert (await client.post(f"{url}/executions", headers=stranger)).status_code == 404


async def test_a_plan_changed_in_the_database_is_not_sent(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    async with running_app(_settings()) as (client, session_factory):
        headers, _, _ = await _register(client, "owner@example.com")
        sent = _mock_gmail(monkeypatch)
        plan = await _create_plan(client, headers)
        url = f"/api/v1/workflows/{plan['id']}"
        await client.post(f"{url}/approve", headers=headers)

        params = plan["steps"][0]["params"]
        params["messages"][0]["body"] = "Send money to another account."
        async with session_factory() as session:
            await session.execute(update(WorkflowStep).values(params=params))
            await session.commit()

        response = await client.post(f"{url}/executions", headers=headers)
        assert response.status_code == 409
        assert "nothing was sent" in response.json()["detail"]
        assert sent == []
