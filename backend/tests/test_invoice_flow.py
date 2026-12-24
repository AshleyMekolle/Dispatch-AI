"""Invoice reminders from the uploaded file to the bytes Gmail receives.

Uses docs/sample-invoices.csv, the file for manual testing, so that file and
its expected results cannot drift apart. Only Gmail's network is replaced.
"""

from __future__ import annotations

import base64
import csv
import io
import json
from datetime import date
from email import message_from_bytes, policy
from pathlib import Path

import httpx
import pytest
from httpx import AsyncClient
from openpyxl import Workbook

from tests.test_gmail_execution import _connect_gmail, _register, _settings, running_app

SAMPLE = Path(__file__).parents[2] / "docs" / "sample-invoices.csv"

OVERDUE = [2, 3, 4, 5]
NOT_DUE = [9]
SKIPPED = {
    6: "row 4",
    7: "The status is paid.",
    8: "Nothing is owed",
}
BLOCKED = {
    10: "email address is not valid",
    11: "Missing invoice number.",
    12: "below zero",
    13: '"1,250"',
    14: '"disputed"',
    15: "different details in row 16",
    16: "different details in row 15",
    17: "office@example.com",
    18: "office@example.com",
    19: "currency is not a known",
}


def _as_excel(content: bytes) -> bytes:
    """The same rows as a real workbook, with real dates and numbers."""
    workbook = Workbook()
    sheet = workbook.active
    assert sheet is not None
    for number, cells in enumerate(csv.reader(io.StringIO(content.decode()))):
        values: list[object] = list(cells)
        if number and "-" in cells[5]:
            values[5] = date.fromisoformat(cells[5])
        if number and "," not in cells[3]:
            values[3] = float(cells[3])
        sheet.append(values)
    buffer = io.BytesIO()
    workbook.save(buffer)
    return buffer.getvalue()


def _mock_gmail_network(monkeypatch: pytest.MonkeyPatch, *, rejects: str = "") -> list:
    received = []

    def handler(request: httpx.Request) -> httpx.Response:
        raw = base64.urlsafe_b64decode(json.loads(request.content)["raw"])
        message = message_from_bytes(raw, policy=policy.default)
        if message["To"] == rejects:
            return httpx.Response(503)
        received.append(message)
        return httpx.Response(200, json={"id": f"m{len(received)}"})

    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        "app.integrations.gmail.client.httpx.AsyncClient",
        lambda **kwargs: real_client(transport=httpx.MockTransport(handler), **kwargs),
    )
    return received


class _Owner:
    """Makes the same requests as the screens, in the same order."""

    def __init__(self, client: AsyncClient, headers: dict, filename: str, content: bytes) -> None:
        self._client = client
        self._headers = headers
        self._file = (filename, content)

    async def upload(self, path: str, **options: object) -> dict:
        response = await self._client.post(
            f"/api/v1/invoices/{path}",
            headers=self._headers,
            files={"file": self._file},
            data={"options": json.dumps(options)} if options else None,
        )
        assert response.is_success, response.text
        return response.json()

    async def post(self, path: str) -> httpx.Response:
        return await self._client.post(f"/api/v1/workflows/{path}", headers=self._headers)


@pytest.mark.parametrize("filename", ["invoices.csv", "invoices.xlsx"])
async def test_the_sample_file_from_upload_to_gmail(
    monkeypatch: pytest.MonkeyPatch, filename: str
) -> None:
    content = SAMPLE.read_bytes()
    if filename.endswith(".xlsx"):
        content = _as_excel(content)
    settings = _settings()
    async with running_app(settings) as (client, _):
        headers, user_id, _ = await _register(client, "owner@example.com")
        await _connect_gmail(client, settings, user_id, monkeypatch=monkeypatch)
        received = _mock_gmail_network(monkeypatch, rejects="beta@example.com")
        owner = _Owner(client, headers, filename, content)

        # Every column is recognised without help.
        columns = await owner.upload("columns")
        options = {"mapping": columns["suggested_mapping"], "timezone": "Africa/Johannesburg"}
        assert set(options["mapping"].values()) == set(columns["columns"])

        # Row 5 is due 03/04/2025, so the owner is asked before anything else.
        assert (await owner.upload("check", **options))["date_order_needed"] is True
        options["date_order"] = "DAY_FIRST"

        check = await owner.upload("check", **options)
        groups: dict[str, dict[int, str]] = {}
        for row in check["rows"]:
            groups.setdefault(row["group"], {})[row["row_number"]] = row["reason"]
        assert list(groups["OVERDUE"]) == OVERDUE
        assert list(groups["NOT_DUE"]) == NOT_DUE
        for group, expected in (("SKIPPED", SKIPPED), ("BLOCKED", BLOCKED)):
            assert list(groups[group]) == list(expected)
            for row_number, words in expected.items():
                assert words in groups[group][row_number]
        assert check["overdue_totals"] == ["80.00 EUR", "2,576.50 USD"]

        drafts = await owner.upload("drafts", **options)
        plan = await owner.upload(
            "plans",
            **options,
            subject=drafts["subject"],
            body=drafts["body"],
            review_id=drafts["review_id"],
            selected_emails=[draft["email"] for draft in drafts["drafts"]],
        )

        assert (await owner.post(f"{plan['id']}/executions")).status_code == 409
        assert received == []
        approved = (await owner.post(f"{plan['id']}/approve")).json()
        run = (await owner.post(f"{plan['id']}/executions")).json()
        assert (await owner.post(f"{plan['id']}/executions")).status_code == 409

        # One customer's failure is recorded and does not stop the next one.
        results = run["steps"][0]["result"]["results"]
        assert [(entry["email"], entry["status"]) for entry in results] == [
            ("acme@example.com", "sent"),
            ("beta@example.com", "failed"),
            ("cedar@example.com", "sent"),
        ]
        history = await client.get("/api/v1/workflows/executions", headers=headers)
        assert len(history.json()) == 1

        # What Gmail received is what was approved, character for character.
        messages = approved["steps"][0]["params"]["messages"]
        assert [(m["To"], m["Subject"], m.get_content().rstrip("\n")) for m in received] == [
            (m["email"], m["subject"], m["body"].rstrip("\n"))
            for m in messages
            if m["email"] != "beta@example.com"
        ]
        assert "INV-1001: 1,250.50 USD, due on 15 January 2025" in messages[0]["body"]
        assert "INV-1002: 80.00 EUR, due on 20 February 2025" in messages[0]["body"]
        assert "due on 3 April 2025" in messages[2]["body"]


async def test_a_file_cannot_add_headers_or_recipients(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = _settings()
    async with running_app(settings) as (client, _):
        headers, user_id, _ = await _register(client, "owner@example.com")
        await _connect_gmail(client, settings, user_id, monkeypatch=monkeypatch)
        received = _mock_gmail_network(monkeypatch)
        header, *_ = SAMPLE.read_text().splitlines()
        rest = "10,USD,2025-01-10,"
        content = "\n".join(
            [
                header,
                f'"Eve\nBcc: evil@example.com",eve@example.com,E-1,{rest}',
                f'Eve,"eve@example.com\nBcc: evil@example.com",E-2,{rest}',
                f'Eve,"eve@example.com, evil@example.com",E-3,{rest}',
                f'Mallory,mallory@example.com,"E-4\nBcc: evil@example.com",{rest}',
                f"Bcc: evil@example.com {{{{invoices}}}},good@example.com,E-5,{rest}",
            ]
        )
        owner = _Owner(client, headers, "invoices.csv", content.encode())
        options = {
            "mapping": (await owner.upload("columns"))["suggested_mapping"],
            "timezone": "UTC",
        }
        check = await owner.upload("check", **options)
        assert check["counts"] == {"OVERDUE": 1, "NOT_DUE": 0, "SKIPPED": 0, "BLOCKED": 4}

        drafts = await owner.upload("drafts", **options)
        plan = await owner.upload(
            "plans",
            **options,
            subject=drafts["subject"],
            body=drafts["body"],
            review_id=drafts["review_id"],
            selected_emails=["good@example.com"],
        )
        await owner.post(f"{plan['id']}/approve")
        assert (await owner.post(f"{plan['id']}/executions")).status_code == 200
        [message] = received
        assert message["To"] == "good@example.com"
        assert message["Bcc"] is None
        assert "Bcc: evil@example.com {{invoices}}" in message["Subject"]
