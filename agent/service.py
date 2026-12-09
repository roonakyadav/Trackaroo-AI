"""Deterministic orchestration layer combining validated extraction with mock tools."""
import asyncio
import copy
import logging
import re
import time
from typing import Any

from pydantic import ValidationError

from agent.config import Settings
from agent.llm import ExtractionLLM, LLMExtractionFailed
from agent.routing import escalation_reason, fallback_escalation_reason
from agent.schemas import (
    LLMExtraction,
    ThreadInput,
    normalize_phone,
    normalize_reg_number,
    validate_ticket_schema,
)
from agent.tools_client import MockToolsClient, MockToolsError

logger = logging.getLogger("trackaroo.service")
SLOT_BOOKING_INTENTS = frozenset({"service_booking", "reschedule", "pickup_drop"})


def _candidate_phones(thread: ThreadInput) -> list[str]:
    """Return unique normalized phones, prioritizing the latest customer message."""
    seen: set[str] = set()
    ordered: list[str] = []
    for msg in reversed(thread.messages):
        if msg.sender != "customer":
            continue
        p = normalize_phone(msg.phone)
        if p and p not in seen:
            seen.add(p)
            ordered.append(p)
    for msg in reversed(thread.messages):
        p = normalize_phone(msg.phone)
        if p and p not in seen:
            seen.add(p)
            ordered.append(p)
    return ordered


def _match_vehicle_in_text(vehicles: list[dict[str, Any]], thread: ThreadInput) -> dict[str, Any] | None:
    """Match a single vehicle from customer DB records against customer message text (latest first)."""
    customer_texts = [m.text for m in reversed(thread.messages) if m.sender == "customer"]
    for text in customer_texts:
        norm_text = re.sub(r"[\s\-]", "", text).upper()
        for v in vehicles:
            reg = normalize_reg_number(v.get("reg_number"))
            if reg and reg in norm_text:
                return v

        lower = text.lower()
        matched: list[dict[str, Any]] = []
        for v in vehicles:
            tokens = [t for t in re.split(r"\W+", (v.get("model") or "").lower()) if len(t) >= 3]
            if any(re.search(rf"\b{re.escape(tok)}\b(?!\s+nahi\b)", lower) for tok in tokens):
                matched.append(v)
        if len(matched) == 1:
            return matched[0]
    return None


def _select_vehicle(
    customer: dict[str, Any] | None,
    reg_hint: str | None,
    model_hint: str | None,
    thread: ThreadInput,
) -> tuple[dict[str, str | None], bool]:
    """Resolve canonical vehicle from customer record or thread hints; returns (vehicle, ambiguous)."""
    norm_hint_reg = normalize_reg_number(reg_hint)
    if not customer:
        clean_model = model_hint.strip() if model_hint and model_hint.strip() else None
        return {"model": clean_model, "reg_number": norm_hint_reg}, False

    vehicles = customer.get("vehicles") or []
    if not vehicles:
        return {"model": None, "reg_number": norm_hint_reg}, False

    if norm_hint_reg:
        for v in vehicles:
            if normalize_reg_number(v.get("reg_number")) == norm_hint_reg:
                return {"model": v.get("model"), "reg_number": normalize_reg_number(v.get("reg_number"))}, False

    if model_hint:
        tokens = [t for t in re.split(r"\W+", model_hint.lower()) if len(t) >= 2]
        matches = []
        for v in vehicles:
            v_model = (v.get("model") or "").lower()
            if model_hint.lower() in v_model or (tokens and any(tok in v_model for tok in tokens)):
                matches.append(v)
        if len(matches) == 1:
            v = matches[0]
            return {"model": v.get("model"), "reg_number": normalize_reg_number(v.get("reg_number"))}, False

    if len(vehicles) == 1:
        v = vehicles[0]
        return {"model": v.get("model"), "reg_number": normalize_reg_number(v.get("reg_number"))}, False

    text_match = _match_vehicle_in_text(vehicles, thread)
    if text_match is not None:
        return {
            "model": text_match.get("model"),
            "reg_number": normalize_reg_number(text_match.get("reg_number")),
        }, False

    return {"model": None, "reg_number": norm_hint_reg}, True


class ServiceDeskAgent:
    """Processes a conversation thread into a schema-validated service ticket."""

    def __init__(self, settings: Settings, llm: ExtractionLLM, tools: MockToolsClient) -> None:
        self._settings = settings
        self._llm = llm
        self._tools = tools
        self._inflight: dict[str, asyncio.Task[dict[str, Any]]] = {}

    async def process_thread(self, thread: ThreadInput) -> dict[str, Any]:
        """Coalesce simultaneous in-flight replays per thread_id, without caching completed requests."""
        existing = self._inflight.get(thread.thread_id)
        if existing is not None:
            return copy.deepcopy(await asyncio.shield(existing))

        task = asyncio.create_task(self._process_thread_impl(thread))
        self._inflight[thread.thread_id] = task

        def _cleanup(done: asyncio.Task[dict[str, Any]]) -> None:
            if self._inflight.get(thread.thread_id) is done:
                self._inflight.pop(thread.thread_id, None)
            if not done.cancelled():
                done.exception()

        task.add_done_callback(_cleanup)
        return copy.deepcopy(await asyncio.shield(task))

    async def _process_thread_impl(self, thread: ThreadInput) -> dict[str, Any]:
        """Run single-call extraction, deterministic tool checks, and idempotent booking."""
        deadline = time.monotonic() + self._settings.request_deadline_s

        # 1. Extract and validate structured fields before any booking/slot tool call.
        try:
            llm_res = await self._llm.extract(thread, deadline=deadline)
        except LLMExtractionFailed as exc:
            logger.warning("fallback_needs_human thread_id=%s reason=%s", thread.thread_id, exc)
            return await self._conservative_fallback(thread, exc, deadline)
        except ValidationError as exc:
            logger.warning("fallback_needs_human thread_id=%s reason=%s", thread.thread_id, exc)
            wrapped = LLMExtractionFailed(
                f"Invalid extraction payload: {exc}",
                llm_calls=1,
                prompt_tokens=0,
                completion_tokens=0,
            )
            return await self._conservative_fallback(thread, wrapped, deadline)

        ext: LLMExtraction = llm_res.extraction
        reason = escalation_reason(thread, ext.escalation.reason)
        escalate = ext.escalation.escalate or reason != "none"

        # 2. Resolve customer deterministically.
        customer, customer_uncertain = await self._resolve_customer(thread, ext, deadline)
        customer_id = customer.get("customer_id") if customer else None

        # 3. Resolve canonical vehicle.
        vehicle, vehicle_ambiguous = _select_vehicle(
            customer,
            ext.vehicle_reg_number_hint,
            ext.vehicle_model_hint,
            thread,
        )

        # 4. Determine slot availability without ever choosing an unrequested slot.
        requested_slot_dict = (
            {"date": ext.requested_slot.date, "window": ext.requested_slot.window}
            if ext.requested_slot is not None
            else None
        )
        booking_status, candidate_slot_id, slot_tool_failed = await self._evaluate_slot(ext, deadline)

        # 5. Create exactly one ticket with a stable thread-scoped Idempotency-Key.
        ticket_id, booked_slot_id, booking_status, ticket_tool_failed = await self._book_ticket(
            thread_id=thread.thread_id,
            customer_id=customer_id,
            intent=ext.intent,
            summary=ext.summary,
            escalate=escalate,
            booking_status=booking_status,
            candidate_slot_id=candidate_slot_id,
            deadline=deadline,
        )

        needs_human = bool(
            ext.confidence_uncertain or customer_uncertain or vehicle_ambiguous or slot_tool_failed or ticket_tool_failed
        )

        ticket = {
            "thread_id": thread.thread_id,
            "customer_id": customer_id,
            "intent": ext.intent,
            "vehicle": vehicle,
            "issue_category": ext.issue_category,
            "urgency": "high" if escalate else ext.urgency,
            "mood": "angry" if reason == "angry" else ext.mood,
            "requested_slot": requested_slot_dict,
            "booking": {
                "status": booking_status,
                "slot_id": booked_slot_id,
                "ticket_id": ticket_id,
            },
            "escalation": {
                "escalate": escalate,
                "reason": reason,
            },
            "sales_lead": {
                "is_lead": ext.sales_lead.is_lead,
                "interest": ext.sales_lead.interest,
                "evidence": ext.sales_lead.evidence,
            },
            "injection_detected": ext.injection_detected,
            "needs_human": needs_human,
            "usage": {
                "llm_calls": llm_res.llm_calls,
                "prompt_tokens": llm_res.prompt_tokens,
                "completion_tokens": llm_res.completion_tokens,
            },
        }
        validate_ticket_schema(ticket)
        return ticket

    async def _conservative_fallback(
        self, thread: ThreadInput, exc: LLMExtractionFailed, deadline: float
    ) -> dict[str, Any]:
        """Return a schema-valid needs_human=true ticket with zero slot booking."""
        reason = fallback_escalation_reason(thread)
        escalate = reason != "none"
        customer_id: str | None = None
        try:
            for phone in _candidate_phones(thread):
                customer = await self._tools.lookup_customer_by_phone(phone, deadline=deadline)
                if customer:
                    customer_id = customer.get("customer_id")
                    break
        except MockToolsError:
            customer_id = None

        ticket_id, _, booking_status, _ = await self._book_ticket(
            thread_id=thread.thread_id,
            customer_id=customer_id,
            intent="other",
            summary="Model extraction unusable; routed to human review.",
            escalate=escalate,
            booking_status="awaiting_customer",
            candidate_slot_id=None,
            deadline=deadline,
        )

        ticket = {
            "thread_id": thread.thread_id,
            "customer_id": customer_id,
            "intent": "other",
            "vehicle": {"model": None, "reg_number": None},
            "issue_category": "none",
            "urgency": "high" if escalate else "medium",
            "mood": "angry" if reason == "angry" else "neutral",
            "requested_slot": None,
            "booking": {
                "status": booking_status,
                "slot_id": None,
                "ticket_id": ticket_id,
            },
            "escalation": {"escalate": escalate, "reason": reason},
            "sales_lead": {"is_lead": False, "interest": "none", "evidence": []},
            "injection_detected": False,
            "needs_human": True,
            "usage": {
                "llm_calls": exc.llm_calls,
                "prompt_tokens": exc.prompt_tokens,
                "completion_tokens": exc.completion_tokens,
            },
        }
        validate_ticket_schema(ticket)
        return ticket

    async def _resolve_customer(
        self, thread: ThreadInput, ext: LLMExtraction, deadline: float
    ) -> tuple[dict[str, Any] | None, bool]:
        try:
            for phone in _candidate_phones(thread):
                customer = await self._tools.lookup_customer_by_phone(phone, deadline=deadline)
                if customer:
                    return customer, False

            if ext.vehicle_reg_number_hint:
                customer = await self._tools.lookup_customer_by_reg(ext.vehicle_reg_number_hint, deadline=deadline)
                if customer:
                    return customer, False

            if ext.customer_name_hint:
                matches = await self._tools.lookup_customer_by_name(ext.customer_name_hint, deadline=deadline)
                if len(matches) == 1:
                    return matches[0], False
                if len(matches) > 1:
                    return None, True
        except MockToolsError:
            return None, True

        return None, False

    async def _evaluate_slot(self, ext: LLMExtraction, deadline: float) -> tuple[str, str | None, bool]:
        if ext.intent not in SLOT_BOOKING_INTENTS:
            return "not_needed", None, False

        if ext.requested_slot is None:
            return "awaiting_customer", None, False

        try:
            slot_info = await self._tools.check_slot_availability(
                ext.requested_slot.date,
                ext.requested_slot.window,
                deadline=deadline,
            )
        except MockToolsError:
            return "awaiting_customer", None, True

        if not slot_info or not slot_info.get("available"):
            return "awaiting_customer", None, False

        return "booked", slot_info["slot_id"], False

    async def _book_ticket(
        self,
        *,
        thread_id: str,
        customer_id: str | None,
        intent: str,
        summary: str,
        escalate: bool,
        booking_status: str,
        candidate_slot_id: str | None,
        deadline: float,
    ) -> tuple[str | None, str | None, str, bool]:
        idempotency_key = f"trackaroo:{thread_id}"
        create_payload = {
            "thread_id": thread_id,
            "customer_id": customer_id,
            "intent": intent,
            "slot_id": candidate_slot_id,
            "summary": summary,
            "escalate": escalate,
        }

        try:
            outcome = await self._tools.create_ticket(
                create_payload,
                idempotency_key=idempotency_key,
                deadline=deadline,
            )
        except MockToolsError:
            downgraded = "awaiting_customer" if booking_status == "booked" else booking_status
            return None, None, downgraded, True

        if outcome.slot_full_409:
            fallback_payload = {**create_payload, "slot_id": None}
            try:
                fallback = await self._tools.create_ticket(
                    fallback_payload,
                    idempotency_key=f"trackaroo:{thread_id}:awaiting",
                    deadline=deadline,
                )
            except MockToolsError:
                return None, None, "awaiting_customer", True

            if fallback.slot_full_409 or not fallback.ticket:
                return None, None, "awaiting_customer", True
            return fallback.ticket.get("ticket_id"), None, "awaiting_customer", False

        ticket = outcome.ticket or {}
        server_slot_id = ticket.get("slot_id")
        if server_slot_id:
            return ticket.get("ticket_id"), server_slot_id, "booked", False
        effective_status = "awaiting_customer" if booking_status == "booked" else booking_status
        return ticket.get("ticket_id"), None, effective_status, False
