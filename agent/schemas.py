"""Input, LLM extraction, and official output JSON schema validation."""
from datetime import datetime
import json
from pathlib import Path
import re
from typing import Literal, Optional

from jsonschema import Draft202012Validator
from pydantic import BaseModel, ConfigDict, Field, model_validator

SCHEMA_PATH = Path(__file__).resolve().parent.parent / "schema" / "ticket.schema.json"
_TICKET_VALIDATOR = Draft202012Validator(json.loads(SCHEMA_PATH.read_text(encoding="utf-8")))

IntentType = Literal[
    "service_booking",
    "reschedule",
    "cancel",
    "pickup_drop",
    "complaint",
    "insurance_renewal",
    "payment_query",
    "status_query",
    "other",
]

IssueCategoryType = Literal[
    "periodic_service",
    "brakes",
    "ac",
    "engine",
    "electrical",
    "battery",
    "tyres",
    "body_paint",
    "noise_vibration",
    "other",
    "none",
]

UrgencyType = Literal["low", "medium", "high"]
MoodType = Literal["positive", "neutral", "frustrated", "angry"]
SlotWindowType = Literal["morning", "afternoon", "evening"]
EscalationReasonType = Literal["angry", "legal_threat", "safety_risk", "none"]
SalesInterestType = Literal["new_car", "exchange", "accessories", "extended_warranty", "none"]


def normalize_reg_number(reg: str | None) -> str | None:
    """Normalize vehicle registration to uppercase without spaces or hyphens."""
    if not reg:
        return None
    cleaned = re.sub(r"[\s\-]", "", reg).upper()
    return cleaned or None


def normalize_phone(phone: str | None) -> str | None:
    """Normalize phone number into compact E.164-like form."""
    if not phone:
        return None
    cleaned = re.sub(r"[\s\-]", "", phone.strip())
    if not cleaned:
        return None
    return cleaned if cleaned.startswith("+") else f"+{cleaned}"


class MessageInput(BaseModel):
    """Single message matching schema/thread.schema.json."""

    model_config = ConfigDict(extra="forbid")

    id: str
    channel: Literal["whatsapp", "sms"]
    sender: Literal["customer", "dealer"]
    phone: str
    ts: datetime
    type: Literal["text", "voice_note_transcript", "forwarded"]
    text: str


class ThreadInput(BaseModel):
    """Request body for POST /process matching schema/thread.schema.json."""

    model_config = ConfigDict(extra="forbid")

    thread_id: str
    dealership: str
    now: datetime
    messages: list[MessageInput] = Field(min_length=1)


class SlotRequest(BaseModel):
    """Concrete date + window slot request."""

    model_config = ConfigDict(extra="forbid")

    date: str = Field(pattern=r"^\d{4}-\d{2}-\d{2}$")
    window: SlotWindowType


class EscalationExtraction(BaseModel):
    """Escalation signal extracted from the thread."""

    model_config = ConfigDict(extra="forbid")

    escalate: bool
    reason: EscalationReasonType

    @model_validator(mode="after")
    def _normalize_consistency(self) -> "EscalationExtraction":
        if not self.escalate:
            self.reason = "none"
        return self


class SalesLeadExtraction(BaseModel):
    """Sales lead signal extracted from the thread."""

    model_config = ConfigDict(extra="forbid")

    is_lead: bool
    interest: SalesInterestType
    evidence: list[str] = Field(default_factory=list)

    @model_validator(mode="after")
    def _normalize_consistency(self) -> "SalesLeadExtraction":
        if not self.is_lead:
            self.interest = "none"
            self.evidence = []
        return self


class LLMExtraction(BaseModel):
    """Structured extraction emitted by the LLM and validated before any tool call."""

    model_config = ConfigDict(extra="forbid")

    intent: IntentType
    customer_name_hint: Optional[str] = None
    vehicle_model_hint: Optional[str] = None
    vehicle_reg_number_hint: Optional[str] = None
    issue_category: IssueCategoryType
    urgency: UrgencyType
    mood: MoodType
    requested_slot: Optional[SlotRequest] = None
    slot_clarity: Literal["clear", "missing_window", "missing_date", "ambiguous", "none"] = "none"
    escalation: EscalationExtraction
    sales_lead: SalesLeadExtraction
    injection_detected: bool
    summary: str = Field(min_length=1, max_length=240)
    confidence_uncertain: bool = False

    @model_validator(mode="after")
    def _enforce_slot_and_escalation_rules(self) -> "LLMExtraction":
        self.vehicle_reg_number_hint = normalize_reg_number(self.vehicle_reg_number_hint)
        if self.slot_clarity in ("missing_window", "missing_date", "none") and self.requested_slot is not None:
            # Never treat a partial or unrequested mention as a clear bookable slot.
            self.requested_slot = None
        if self.escalation.escalate and self.urgency != "high":
            self.urgency = "high"
        return self


def validate_ticket_schema(ticket: dict) -> None:
    """Validate final response dict against the official ticket.schema.json."""
    errors = sorted(_TICKET_VALIDATOR.iter_errors(ticket), key=lambda e: list(e.path))
    if errors:
        first = errors[0]
        raise ValueError(f"Ticket failed schema validation at {list(first.path)}: {first.message}")
