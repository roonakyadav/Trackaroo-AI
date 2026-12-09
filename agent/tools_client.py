"""Resilient async client for the official mock-tools HTTP API."""
import asyncio
from dataclasses import dataclass
import random
import time
from typing import Any

import httpx

from agent.config import Settings


class MockToolsError(RuntimeError):
    """Raised when mock-tools fails permanently or exhausts bounded retries."""


@dataclass(frozen=True)
class TicketCreateOutcome:
    """Outcome of POST /create_ticket distinguishing 409 slot_full from 200 success."""

    ticket: dict[str, Any] | None
    slot_full_409: bool = False


class MockToolsClient:
    """Calls only documented customer/slot/ticket endpoints on mock-tools (never /admin/*)."""

    def __init__(self, settings: Settings, http_client: httpx.AsyncClient | None = None) -> None:
        self._settings = settings
        self._client = http_client

    async def lookup_customer_by_phone(self, phone: str, deadline: float) -> dict[str, Any] | None:
        """Look up customer by E.164 phone; returns None on 404."""
        resp = await self._request_with_retry("GET", "/customer_lookup", deadline=deadline, params={"phone": phone})
        if resp.status_code == 404:
            return None
        return resp.json()

    async def lookup_customer_by_reg(self, reg_number: str, deadline: float) -> dict[str, Any] | None:
        """Look up customer by vehicle registration number; returns None on 404."""
        resp = await self._request_with_retry(
            "GET", "/customer_lookup", deadline=deadline, params={"reg_number": reg_number}
        )
        if resp.status_code == 404:
            return None
        return resp.json()

    async def lookup_customer_by_name(self, name: str, deadline: float) -> list[dict[str, Any]]:
        """Look up candidate customers by name."""
        resp = await self._request_with_retry("GET", "/customer_lookup", deadline=deadline, params={"name": name})
        if resp.status_code == 404:
            return []
        return list((resp.json() or {}).get("matches") or [])

    async def check_slot_availability(self, date: str, window: str, deadline: float) -> dict[str, Any] | None:
        """Check exact date + window slot; returns None on 404 (closed_sunday / out_of_range)."""
        resp = await self._request_with_retry(
            "GET", "/slot_availability", deadline=deadline, params={"date": date, "window": window}
        )
        if resp.status_code == 404:
            return None
        return resp.json()

    async def create_ticket(
        self, payload: dict[str, Any], idempotency_key: str, deadline: float
    ) -> TicketCreateOutcome:
        """Create a ticket preserving exact payload and Idempotency-Key across 503/timeout retries."""
        headers = {"Idempotency-Key": idempotency_key}
        # Copy once so callers cannot mutate payload mid-retry.
        frozen_payload = dict(payload)
        resp = await self._request_with_retry(
            "POST",
            "/create_ticket",
            deadline=deadline,
            json=frozen_payload,
            headers=headers,
            allowed_statuses={200, 409},
        )
        if resp.status_code == 409:
            return TicketCreateOutcome(ticket=None, slot_full_409=True)
        return TicketCreateOutcome(ticket=resp.json(), slot_full_409=False)

    async def _request_with_retry(
        self,
        method: str,
        path: str,
        *,
        deadline: float,
        allowed_statuses: set[int] | None = None,
        **kwargs: Any,
    ) -> httpx.Response:
        ok_statuses = allowed_statuses or {200, 404}
        owns_client = self._client is None
        client = self._client or httpx.AsyncClient(base_url=self._settings.mock_tools_url)
        last_error: str = "deadline_exceeded"
        try:
            for attempt in range(self._settings.tool_max_attempts):
                remaining = deadline - time.monotonic()
                if remaining <= 0.2:
                    break
                timeout = min(self._settings.tool_timeout_s, remaining)
                try:
                    resp = await client.request(method, path, timeout=timeout, **kwargs)
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    last_error = f"{type(exc).__name__}: {exc}"
                    if attempt + 1 < self._settings.tool_max_attempts:
                        await self._backoff(attempt, deadline)
                        continue
                    raise MockToolsError(f"{method} {path} failed after {attempt + 1} attempts: {last_error}") from exc

                if resp.status_code in ok_statuses:
                    return resp

                if resp.status_code == 503:
                    last_error = f"HTTP 503 ({resp.text[:120]})"
                    if attempt + 1 < self._settings.tool_max_attempts:
                        await self._backoff(attempt, deadline)
                        continue
                    raise MockToolsError(f"{method} {path} returned 503 after {attempt + 1} attempts")

                raise MockToolsError(f"{method} {path} returned unexpected HTTP {resp.status_code}: {resp.text[:200]}")
        finally:
            if owns_client:
                await client.aclose()

        raise MockToolsError(f"{method} {path} exceeded deadline: {last_error}")

    async def _backoff(self, attempt: int, deadline: float) -> None:
        base = self._settings.tool_backoff_base_s * (2**attempt)
        jitter = random.uniform(0.0, 0.25)
        remaining = deadline - time.monotonic() - 0.5
        if remaining > 0:
            await asyncio.sleep(min(base + jitter, remaining))
