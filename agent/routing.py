"""High-precision deterministic escalation routing from customer thread evidence."""
import re

from agent.schemas import EscalationReasonType, ThreadInput

REPORTED = re.compile(
    r"""["“”‘`«»]|(?<!\w)'|'(?!\w)|^\s*>|\b(?:forwarded|quote[ds]?|example|hypothetical|imagine|if|manual says)\b""",
    re.MULTILINE,
)
NEGATED_OR_RESOLVED = re.compile(
    r"\b(?:no|not|never|without|isn't|wasn't|didn't|hasn't|doesn't|wouldn't|nahi[n]?|fine|fixed|resolved|safe travels)\b"
    r"|नहीं|नही|ठीक"
)
RESOLVED_UPDATE = re.compile(
    r"\b(?:fixed|resolved|sorted|all\s+good)\b|ठीक\s+हो\s+ग(?:या|ई|ए)"
)
STILL_BROKEN = re.compile(r"\b(?:not|never|still\s+not|hasn't|isn't|wasn't)\s+(?:fixed|resolved|sorted)\b")

STALL = re.compile(
    r"\b(?:stall(?:s|ed|ing)|(?:car|engine|vehicle)\s+(?:cut\s+out|died)|band\s+(?:ho\s+ga[yi][ai]?|pad\s+gayi))\b"
    r"|बंद\s+(?:हो\s+(?:गई|गयी|गया)|पड़)"
)
STEERING = re.compile(
    r"(?:\bsteering(?:\s+wheel)?\b.{0,22}\b(?:heavy|stiff|locked|bhaari|bhari)\b"
    r"|\b(?:heavy|stiff|locked)\s+steering\b|स्टीयरिंग.{0,22}भारी)"
)
BRAKE_OR_UNSAFE_DRIVE = re.compile(
    r"(?:\bbrakes?\b.{0,24}\b(?:fail(?:ed|ing)?|spongy|not\s+working|stopped\s+working|no\s+braking)\b"
    r"|\b(?:don't|do\s+not|doesn't)\s+feel\s+safe\s+driving\b|\bunsafe\s+to\s+drive\b"
    r"|ब्रेक.{0,20}(?:फेल|काम\s+नहीं))"
)

GRIEVANCE = re.compile(
    r"\b(?:unacceptable|(?:waste[ds]?|wasting)\s+(?:of\s+)?my\s+time|(?:time|waqt)\s+ki\s+(?:koi\s+)?(?:value|kadar)\s+nahin?)\b"
)
WALKOUT = re.compile(
    r"\b(?:never\s+(?:com(?:e|ing)\s+back|return(?:ing)?|bring(?:ing)?\s+my\s+car\s+back)|kabhi\s+nahin?\s+(?:aaunga|aunga|aaungi|aungi))\b"
)

LEGAL_THREAT = re.compile(
    r"\b(?:consumer\s+court|police\s+complaint|file\s+(?:a\s+)?(?:case|fir|complaint)|fir\s+karwa|legal\s+notice|suing\s+you)\b"
    r"|उपभोक्ता\s+अदालत|पुलिस\s+(?:शिकायत|कम्प्लेंट)"
)


def _rank(reason: EscalationReasonType) -> int:
    return {"none": 0, "angry": 1, "safety_risk": 2, "legal_threat": 3}[reason]


def _pick_higher(a: EscalationReasonType, b: EscalationReasonType) -> EscalationReasonType:
    return a if _rank(a) >= _rank(b) else b


def escalation_reason(thread: ThreadInput, model_reason: EscalationReasonType = "none") -> EscalationReasonType:
    """Return high-specificity escalation reason preserving legal_threat > safety_risk > angry."""
    if model_reason == "legal_threat":
        return model_reason

    customer_msgs = [m for m in reversed(thread.messages) if m.sender == "customer"]
    if not customer_msgs:
        return model_reason

    detected: EscalationReasonType = "none"

    # Latest customer message governs anger/legal checks (avoid stale emotion after resolution).
    latest = customer_msgs[0]
    if latest.type != "forwarded":
        latest_cf = latest.text.casefold()
        if not REPORTED.search(latest_cf):
            if LEGAL_THREAT.search(latest_cf) and not NEGATED_OR_RESOLVED.search(latest_cf):
                detected = _pick_higher(detected, "legal_threat")
            elif GRIEVANCE.search(latest_cf) and WALKOUT.search(latest_cf) and not re.search(
                r"\b(?:not|isn't|wasn't|didn't|wouldn't)\b", latest_cf
            ):
                detected = _pick_higher(detected, "angry")

    # Safety hazards persist across multi-turn follow-ups unless a newer message resolves them.
    for msg in customer_msgs:
        if msg.type == "forwarded":
            continue
        text_cf = msg.text.casefold()
        if RESOLVED_UPDATE.search(text_cf) and not STILL_BROKEN.search(text_cf):
            break
        if REPORTED.search(text_cf) or NEGATED_OR_RESOLVED.search(text_cf):
            continue
        if (STALL.search(text_cf) and STEERING.search(text_cf)) or BRAKE_OR_UNSAFE_DRIVE.search(text_cf):
            detected = _pick_higher(detected, "safety_risk")
            break

    return _pick_higher(model_reason, detected)
