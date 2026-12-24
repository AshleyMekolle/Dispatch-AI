"""An approved version runs once, whatever happens: a second request, two
requests at the same moment, or a failure halfway through.
"""

from __future__ import annotations

import asyncio
import base64
import json
from email import message_from_bytes, policy
from pathlib import Path

import httpx
import pytest
from httpx import AsyncClient, Response
from sqlalchemy.ext.asyncio import create_async_engine

from app.integrations.gmail.client import GmailClient, GmailSendResult
from app.integrations.gmail.errors import (
    GmailError,
    GmailInvalidMessageError,
    GmailUnconfirmedError,
    GmailUnreachableError,
)
from tests import test_gmail_execution
from tests.test_gmail_execution import _connect_gmail, _register, _settings, running_app

EMAIL = {"to": "a@example.com", "subject": "Hi", "body": "Hello"}


async def _approved_plan(client: AsyncClient, headers: dict, action: str, params: dict) -> str:
    created = await client.post(
        "/api/v1/workflows", headers=headers, json={"action_type": action, "params": params}
    )
    url = f"/api/v1/workflows/{created.json()['id']}"
    assert (await client.post(f"{url}/approve", headers=headers)).status_code == 200
    return f"{url}/executions"


def _bulk(count: int) -> dict:
    recipients = [{"email": f"p{n}@example.com"} for n in range(count)]
    return {"recipients": recipients, "subject": "Hi", "body": "Hello"}


async def _history(client: AsyncClient, headers: dict) -> list[dict]:
    return (await client.get("/api/v1/workflows/executions", headers=headers)).json()


async def test_a_second_run_is_refused(monkeypatch: pytest.MonkeyPatch) -> None:
    settings = _settings()
    async with running_app(settings) as (client, _):
        headers, user_id, _ = await _register(client, "owner@example.com")
        await _connect_gmail(client, settings, user_id, monkeypatch=monkeypatch)
        sent = []

        async def fake_send(self, *, access_token, to, subject, body):
            sent.append(to)
            return GmailSendResult(message_id="msg")

        monkeypatch.setattr(GmailClient, "send_message", fake_send)
        run = await _approved_plan(client, headers, "send_email", EMAIL)
        assert (await client.post(run, headers=headers)).status_code == 200
        again = await client.post(run, headers=headers)
        assert again.status_code == 409
        assert "already been run" in again.json()["detail"]
        assert sent == ["a@example.com"]
        assert len(await _history(client, headers)) == 1


async def test_simultaneous_runs_send_once(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> None:
    # A file, so each request has its own connection as it would in production.
    monkeypatch.setattr(
        test_gmail_execution,
        "create_async_engine",
        lambda _url: create_async_engine(f"sqlite+aiosqlite:///{(tmp_path / 'db').as_posix()}"),
    )
    settings = _settings()
    async with running_app(settings) as (client, _):
        headers, user_id, _ = await _register(client, "owner@example.com")
        await _connect_gmail(client, settings, user_id, monkeypatch=monkeypatch)
        sent = []

        async def slow_send(self, *, access_token, to, subject, body):
            sent.append(to)
            await asyncio.sleep(0.05)
            return GmailSendResult(message_id="msg")

        monkeypatch.setattr(GmailClient, "send_message", slow_send)
        run = await _approved_plan(client, headers, "send_email", EMAIL)
        responses: list[Response] = await asyncio.gather(
            *(client.post(run, headers=headers) for _ in range(5))
        )
        assert sorted(r.status_code for r in responses) == [200, 409, 409, 409, 409]
        assert sent == ["a@example.com"]


async def test_an_unexpected_crash_is_recorded_and_cannot_be_repeated(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    settings = _settings()
    async with running_app(settings) as (client, _):
        headers, user_id, _ = await _register(client, "owner@example.com")
        await _connect_gmail(client, settings, user_id, monkeypatch=monkeypatch)
        sent = []

        async def crash_on_second(self, *, access_token, to, subject, body):
            if sent:
                raise RuntimeError("bug")
            sent.append(to)
            return GmailSendResult(message_id="msg")

        monkeypatch.setattr(GmailClient, "send_message", crash_on_second)
        run = await _approved_plan(client, headers, "send_bulk_email", _bulk(3))
        response = await client.post(run, headers=headers)
        assert response.status_code == 200
        assert response.json()["status"] == "FAILED"
        assert "may already have been sent" in response.json()["steps"][0]["error_message"]
        assert [entry["status"] for entry in await _history(client, headers)] == ["FAILED"]
        assert (await client.post(run, headers=headers)).status_code == 409
        assert sent == ["p0@example.com"]


async def test_one_lost_answer_does_not_stop_the_others(monkeypatch: pytest.MonkeyPatch) -> None:
    result = await _run_bulk(monkeypatch, 4, failing={"p1@example.com"})
    assert [entry["status"] for entry in result["results"]] == ["sent", "failed", "sent", "sent"]
    assert "did not confirm" in result["results"][1]["error"]


async def test_three_lost_connections_in_a_row_stop_the_run(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    everyone = {f"p{n}@example.com" for n in range(6)}
    result = await _run_bulk(monkeypatch, 6, failing=everyone)
    assert result["total"] == 6
    assert len(result["results"]) == 3


async def _run_bulk(monkeypatch: pytest.MonkeyPatch, count: int, *, failing: set[str]) -> dict:
    settings = _settings()
    async with running_app(settings) as (client, _):
        headers, user_id, _ = await _register(client, "owner@example.com")
        await _connect_gmail(client, settings, user_id, monkeypatch=monkeypatch)

        async def fake_send(self, *, access_token, to, subject, body):
            if to in failing:
                raise GmailUnconfirmedError("Gmail did not confirm this email")
            return GmailSendResult(message_id="msg")

        monkeypatch.setattr(GmailClient, "send_message", fake_send)
        run = await _approved_plan(client, headers, "send_bulk_email", _bulk(count))
        return (await client.post(run, headers=headers)).json()["steps"][0]["result"]


# --- The Gmail client itself, with only the network replaced ---


async def _send_through(monkeypatch: pytest.MonkeyPatch, handler, **message: str):
    real_client = httpx.AsyncClient
    monkeypatch.setattr(
        "app.integrations.gmail.client.httpx.AsyncClient",
        lambda **kwargs: real_client(transport=httpx.MockTransport(handler), **kwargs),
    )
    fields = {"to": "a@example.com", "subject": "Hi", "body": "Hello", **message}
    return await GmailClient().send_message(access_token="token", **fields)


@pytest.mark.parametrize(
    ("error", "expected"),
    [
        (httpx.ConnectError("no network"), GmailUnreachableError),
        (httpx.ConnectTimeout("slow"), GmailUnreachableError),
        (httpx.ReadTimeout("slow"), GmailUnconfirmedError),
        (httpx.RemoteProtocolError("closed"), GmailUnconfirmedError),
    ],
)
async def test_network_errors_become_gmail_errors(
    monkeypatch: pytest.MonkeyPatch, error: Exception, expected: type[GmailError]
) -> None:
    def handler(request: httpx.Request) -> httpx.Response:
        raise error

    with pytest.raises(expected):
        await _send_through(monkeypatch, handler)


async def test_an_unreadable_success_is_not_reported_as_unsent(
    monkeypatch: pytest.MonkeyPatch,
) -> None:
    with pytest.raises(GmailUnconfirmedError):
        await _send_through(monkeypatch, lambda _: httpx.Response(200, text="<html>"))


@pytest.mark.parametrize("subject", ["Hi\nBcc: evil@example.com", "Hé\r\nBcc: evil@example.com"])
async def test_a_subject_cannot_add_a_header(monkeypatch: pytest.MonkeyPatch, subject: str) -> None:
    calls = []
    with pytest.raises(GmailInvalidMessageError):
        await _send_through(monkeypatch, calls.append, subject=subject)
    assert calls == []


async def test_the_message_reaches_gmail_unchanged(monkeypatch: pytest.MonkeyPatch) -> None:
    raw = []

    def handler(request: httpx.Request) -> httpx.Response:

        data = base64.urlsafe_b64decode(json.loads(request.content)["raw"])
        raw.append(message_from_bytes(data, policy=policy.default))
        return httpx.Response(200, json={"id": "m1"})

    body = "Hello Zoë,\n\n- Invoice <b>1</b>: 5.00 USD\n"
    sent = await _send_through(monkeypatch, handler, subject="Hé & co", body=body)
    assert sent.message_id == "m1"
    assert raw[0]["To"] == "a@example.com"
    assert raw[0]["Subject"] == "Hé & co"
    assert raw[0].get_content_type() == "text/plain"
    assert raw[0].get_content() == body
