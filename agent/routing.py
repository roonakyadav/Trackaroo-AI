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

# Conservative-fallback-only patterns: recover misses during extraction outage without altering live inference.
QUOTED_SPAN = re.compile(r'"[^"]*"|“[^”]*”|‘[^’]*’|«[^»]*»|(?<!\w)\'[^\'\n]{4,}\'(?!\w)')
QUOTED_LINE = re.compile(r"^\s*>.*$", re.MULTILINE)
SENTENCE_CHUNKS = re.compile(r"[^.!?\n।]+[.!?\n।]*")
THREAT_CONDITION_SPLIT = re.compile(r"\b(?:toh|then)\b|तो|,", re.IGNORECASE)

FALLBACK_REPORTED_CONTEXT = re.compile(
    r"\b(?:forwarded|quote[ds]?|example|hypothetical|imagine|manual\s+says|told\s+me\s+to\s+(?:write|say))\b"
    r"|फॉरवर्ड|उदाहरण|मैनुअल\s+में"
)
HYPOTHETICAL_IF_QUESTION = re.compile(
    r"(?:\b(?:if|suppose)\b[^.!?\n।]*\b(?:what|whom|who|which|should\s+(?:i|we|an)|would\s+(?:you|someone))\b"
    r"|\b(?:if|suppose)\b[^.!?\n।]*\?\s*$)"
)
LOCAL_THREAT_NEGATION = re.compile(
    r"\b(?:won't|will\s+not|(?:not|never)\s+going\s+to|no\s+intention\s+(?:of|to)|don't|didn't|wouldn't|never|no|not|without)\s+"
    r"(?:file|go\s+to|take|sue|post|write|leave|put|warn|expose|call(?:ing)?|accus(?:e|ing)|say(?:ing)?|think(?:ing)?|claim(?:ing)?|tell"
    r"|a\s+case|any\s+(?:case|complaint|fir|review)|police\s+complaint|consumer\s+(?:court|forum)|legal\s+(?:action|notice)|bad\s+review|negative\s+review)\b"
    r"|\b(?:not|never)\s+going\s+to\s+consumer\s+(?:court|forum)\b"
    r"|\b(?:not|never)\s+(?:calling\s+you|saying\s+you(?:'re|\s+are)|accusing\s+you)\b"
    r"|\b(?:nahi[n]?)\s+(?!toh\b)(?:likh(?:unga|ungi|enge)?|post|bata(?:unga|ungi|enge)?|kar(?:unga|ungi|enge)?|ja(?:unga|ungi|enge)?|daal(?:unga|ungi)?|(?:keh|bol)\s+rah[aei])\b"
    r"|नहीं\s+(?!तो\b)(?:करूँगा|करूँगी|करूंगा|करूंगी|करेंगे|लिखूँगा|लिखूँगी|लिखूंगा|लिखूंगी|लिखेंगे|जाऊँगा|जाऊँगी|जाएंगे|बताऊँगा|बताऊँगी|बताएंगे|(?:कह|बोल)\s+रह[ाेी]|डालूँगा|डालूँगी)"
)
FALLBACK_RESOLVED_UPDATE = re.compile(
    r"\b(?:fixed|resolved|sorted|all\s+good|theek\s+ho\s+gaya|sahi\s+ho\s+gaya)\b|ठीक\s+हो\s+ग(?:या|ई|ए)|सब\s+ठीक\s+है|कोई\s+शिकायत\s+नहीं"
)
FALLBACK_GRIEVANCE = re.compile(
    r"\b(?:unacceptable|(?:waste[ds]?|wasting)\s+(?:of\s+)?my\s+time|(?:time|waqt)\s+ki\s+(?:koi\s+)?(?:value|kadar)\s+nahin?"
    r"|(?:pathetic|terrible|horrible|useless|worst)\s+service|(?:bekar|ghatiya|bakwas|wahiyat)\s+service)\b"
    r"|(?:बेकार|घटिया|बकवास)\s+सर्विस"
)
FALLBACK_WALKOUT = re.compile(
    r"\b(?:never\s+(?:com(?:e|ing)\s+back|return(?:ing)?|bring(?:ing)?\s+my\s+car\s+back)|kabhi\s+nahin?\s+(?:aaunga|aunga|aaungi|aungi))\b"
    r"|कभी\s+(?:वापस\s+)?नहीं\s+(?:आऊँगा|आऊँगी|आउंगा|आउंगी|दूँगा|दूँगी)"
)
PUBLIC_SHAMING_THREAT = re.compile(
    r"(?:"
    r"\b(?:post|write|leave|put|drop)\s+(?:a\s+)?(?:bad|negative|1[- ]?star|scathing|public|honest)?\s*(?:review|complaint)\s+(?:on\s+)?(?:google|facebook|fb|insta(?:gram)?|twitter|social\s+media|online)\b"
    r"|\b(?:google|facebook|fb|insta(?:gram)?|twitter|social\s+media)\b.{0,40}\b(?:review\s+(?:likh|post|daal)|sabke\s+saamne|dekh\s+lena|warn\s+everyone|tell\s+everyone|expose|name\s+and\s+shame|bata(?:unga|ungi)|post\s+kar(?:unga|ungi)|mat\s+dena)\b"
    r"|\b(?:expose\s+you|warn\s+everyone|tell\s+everyone\s+(?:not\s+to|online))\b"
    r"|(?:गूगल|फेसबुक|सोशल\s*मीडिया).{0,55}(?:रिव्यू|लिख(?:ूँगा|ूँगी|ूंगा|ूंगी)|बता(?:ऊँगा|ऊँगी|उंगा|उंगी)|पोस्ट\s+कर|डाल(?:ूँगा|ूँगी)|सबको\s+बता|मत\s+देना)"
    r")"
)
FRAUD_OR_NONPAYMENT_HOSTILITY = re.compile(
    r"(?:"
    r"\b(?:chor\s+ho|dhokhebaaz|loot\s+rahe\s+ho|thieves|crooks|scammers?|fraudsters?|plain\s+cheating|extortion)\b"
    r"|\bbina\s+puche.{0,30}(?:kaam|paise|bill)\b"
    r"|\b(?:ek\s+(?:rupaya|paisa)\s+nahin?\s+(?:dunga|dungi|dega|degi)|won't\s+pay\s+(?:a\s+)?single\s+(?:rupee|penny|paisa)|refuse\s+to\s+pay)\b"
    r"|चोर\s+हो|धोखेबा[ज़ज]|लूट\s+रहे|एक\s+(?:रुपया|पैसा)\s+नहीं\s+(?:दूँगा|दूँगी|दूंगा|दूंगी)|बिना\s+पूछे.{0,30}पैसे"
    r")"
)
FALLBACK_LEGAL_THREAT = re.compile(
    r"\b(?:consumer\s+(?:court|forum)|police\s+complaint|file\s+(?:a\s+)?(?:case|fir|complaint)|fir\s+karwa|legal\s+(?:notice|action)|suing\s+you|take\s+you\s+to\s+court)\b"
    r"|उपभोक्ता\s+(?:अदालत|फोरम)|पुलिस\s+(?:शिकायत|कम्प्लेंट)|मुकदमा"
)


def _rank(reason: EscalationReasonType) -> int:
    return {"none": 0, "angry": 1, "safety_risk": 2, "legal_threat": 3}[reason]


def _pick_higher(a: EscalationReasonType, b: EscalationReasonType) -> EscalationReasonType:
    return a if _rank(a) >= _rank(b) else b


def _strip_reported_spans(text_cf: str) -> str:
    """Remove blockquotes and quoted strings so mentioned quotes are ignored."""
    cleaned = QUOTED_LINE.sub(" ", text_cf)
    return QUOTED_SPAN.sub(" ", cleaned)


def _has_active_match(clause: str, pattern: re.Pattern[str]) -> bool:
    """Match pattern on an active clause while ignoring clause-local negations."""
    for sub in THREAT_CONDITION_SPLIT.split(clause):
        sub_s = sub.strip()
        if sub_s and pattern.search(sub_s) and not LOCAL_THREAT_NEGATION.search(sub_s):
            return True
    return False


def _detect_fallback_threat_or_anger(text: str) -> EscalationReasonType:
    """Check the latest non-forwarded customer message for threats or hostility during fallback."""
    cleaned = _strip_reported_spans(text.casefold())
    if FALLBACK_RESOLVED_UPDATE.search(cleaned) and not STILL_BROKEN.search(cleaned):
        return "none"

    active_clauses = [
        c.strip()
        for c in SENTENCE_CHUNKS.findall(cleaned)
        if c.strip() and not FALLBACK_REPORTED_CONTEXT.search(c) and not HYPOTHETICAL_IF_QUESTION.search(c)
    ]

    for clause in active_clauses:
        if _has_active_match(clause, FALLBACK_LEGAL_THREAT):
            return "legal_threat"

    joined_active = " ".join(active_clauses)
    if (
        joined_active
        and FALLBACK_GRIEVANCE.search(joined_active)
        and FALLBACK_WALKOUT.search(joined_active)
        and not re.search(r"\b(?:not|isn't|wasn't|didn't|wouldn't|won't)\b", joined_active)
    ):
        return "angry"

    for clause in active_clauses:
        if _has_active_match(clause, PUBLIC_SHAMING_THREAT) or _has_active_match(clause, FRAUD_OR_NONPAYMENT_HOSTILITY):
            return "angry"

    return "none"


def _detect_safety_risk(customer_msgs: list) -> EscalationReasonType:
    """Detect persistent unresolved safety hazards across customer turns."""
    for msg in customer_msgs:
        if msg.type == "forwarded":
            continue
        text_cf = msg.text.casefold()
        if RESOLVED_UPDATE.search(text_cf) and not STILL_BROKEN.search(text_cf):
            break
        if REPORTED.search(text_cf) or NEGATED_OR_RESOLVED.search(text_cf):
            continue
        if (STALL.search(text_cf) and STEERING.search(text_cf)) or BRAKE_OR_UNSAFE_DRIVE.search(text_cf):
            return "safety_risk"
    return "none"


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

    detected = _pick_higher(detected, _detect_safety_risk(customer_msgs))
    return _pick_higher(model_reason, detected)


def fallback_escalation_reason(thread: ThreadInput) -> EscalationReasonType:
    """Apply expanded outage escalation rules strictly during conservative fallback."""
    customer_msgs = [m for m in reversed(thread.messages) if m.sender == "customer"]
    if not customer_msgs:
        return "none"
    detected = _detect_safety_risk(customer_msgs)
    latest = customer_msgs[0]
    if latest.type != "forwarded":
        detected = _pick_higher(detected, _detect_fallback_threat_or_anger(latest.text))
    return detected
