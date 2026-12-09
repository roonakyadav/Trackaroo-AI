"""Schema contract and HTTP route tests for Milestone 4 web landing and cockpit."""
import json
from pathlib import Path
import subprocess
import sys

from fastapi.testclient import TestClient
from jsonschema import Draft202012Validator

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT))

from agent.app import WEB_DIST_DIR, create_app  # noqa: E402
from agent.config import Settings  # noqa: E402

THREAD_VALIDATOR = Draft202012Validator(
    json.loads((ROOT / "schema" / "thread.schema.json").read_text(encoding="utf-8"))
)
TICKET_VALIDATOR = Draft202012Validator(
    json.loads((ROOT / "schema" / "ticket.schema.json").read_text(encoding="utf-8"))
)


def _load_demo_cases() -> list[dict]:
    script = (
        "import { DEMO_CASES } from './web/src/data/demoCases.js';"
        "console.log(JSON.stringify(DEMO_CASES));"
    )
    res = subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=str(ROOT),
        check=True,
        capture_output=True,
        text=True,
    )
    return json.loads(res.stdout)


def test_demo_cases_strictly_match_official_schemas_and_evidence_spans():
    cases = _load_demo_cases()
    assert len(cases) >= 5
    langs = {c["languageTag"] for c in cases}
    assert {"Hindi", "Hinglish", "English"}.issubset(langs)
    assert any(c["ticket"]["escalation"]["escalate"] for c in cases)
    assert any(c["ticket"]["sales_lead"]["is_lead"] for c in cases)
    assert any(c["ticket"]["booking"]["status"] == "awaiting_customer" for c in cases)

    for case in cases:
        thread_errs = list(THREAD_VALIDATOR.iter_errors(case["thread"]))
        assert not thread_errs, f"{case['id']} thread schema errors: {thread_errs}"

        ticket_errs = list(TICKET_VALIDATOR.iter_errors(case["ticket"]))
        assert not ticket_errs, f"{case['id']} ticket schema errors: {ticket_errs}"

        msgs_by_id = {m["id"]: m["text"] for m in case["thread"]["messages"]}
        for field_key, ev in case["cockpitEvidence"].items():
            if ev is None:
                continue
            assert ev["messageId"] in msgs_by_id, f"{case['id']}.{field_key} missing msg"
            assert ev["quote"].lower() in msgs_by_id[ev["messageId"]].lower(), (
                f"{case['id']}.{field_key} quote not found in {ev['messageId']}"
            )
        for q in case["ticket"]["sales_lead"]["evidence"]:
            assert any(q.lower() in text.lower() for text in msgs_by_id.values())


def test_web_dist_built_and_served_by_fastapi():
    assert (WEB_DIST_DIR / "index.html").exists(), "Run npm run build in web/ first"
    assert (WEB_DIST_DIR / "app" / "index.html").exists()

    cfg = Settings(
        llm_provider="groq",
        llm_model="openai/gpt-oss-120b",
        llm_api_key="test-key",
        mock_tools_url="http://mock-tools.test",
    )
    app = create_app(settings=cfg)
    with TestClient(app) as client:
        r_root = client.get("/")
        assert r_root.status_code == 200
        assert "Tuesday nahi, Thursday kar do" in r_root.text
        assert 'href="./assets/bayline-icon.png"' in r_root.text
        assert '"/assets/' not in r_root.text

        r_app_redir = client.get("/app", follow_redirects=False)
        assert r_app_redir.status_code == 307
        assert r_app_redir.headers["location"] == "/app/"

        r_app = client.get("/app/")
        assert r_app.status_code == 200
        assert "Bayline Advisor Desk" in r_app.text
        assert "What To Do Next" in r_app.text
        assert "Live Thread Workbench" in r_app.text
        assert 'id="workbench-dialog"' in r_app.text
        assert 'href="../assets/bayline-icon.png"' in r_app.text
        assert '"/assets/' not in r_app.text

        r_icon = client.get("/assets/bayline-icon.png")
        assert r_icon.status_code == 200
        assert r_icon.headers["content-type"].startswith("image/png")

        r_health = client.get("/health")
        assert r_health.status_code == 200
        assert r_health.json()["status"] == "ok"


def test_workbench_validation_evidence_and_live_client_helpers():
    script = r"""
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {
  buildLiveCase,
  extractVerbatimEvidence,
  probeLocalApi,
  submitLiveThread,
  validateThreadPayload,
} from './web/src/lib/workbench.js';

// 1. Validate all 60 official dev threads cleanly.
for (const f of fs.readdirSync('./dev/labelled/threads').sort()) {
  const raw = fs.readFileSync(`./dev/labelled/threads/${f}`, 'utf8');
  const res = validateThreadPayload(raw);
  assert.equal(res.ok, true, `${f}: ${res.error}`);
}

// 2. Reject invalid JSON, missing fields, bad enums, extra properties.
assert.equal(validateThreadPayload('{').ok, false);
assert.equal(validateThreadPayload('[]').ok, false);
const validObj = JSON.parse(fs.readFileSync('./dev/labelled/threads/D001.json', 'utf8'));
assert.equal(validateThreadPayload({ ...validObj, extra: 1 }).ok, false);
assert.equal(validateThreadPayload({ ...validObj, messages: [] }).ok, false);
assert.equal(
  validateThreadPayload({
    ...validObj,
    messages: [{ ...validObj.messages[0], channel: 'telegram' }],
  }).ok,
  false
);

// 3. Verbatim evidence extraction only matches genuine spans.
const sampleThread = {
  thread_id: 'WB-T1',
  dealership: 'Sharma Motors Service, Bengaluru',
  now: '2027-01-16T14:20:00+05:30',
  messages: [
    {
      id: 'm1',
      channel: 'whatsapp',
      sender: 'customer',
      phone: '+919886712340',
      ts: '2027-01-16T14:02:00+05:30',
      type: 'text',
      text: 'Hi, Venue KA-53-XR-3682 ka AC cooling kam ho gaya hai. Monday morning?',
    },
    {
      id: 'm2',
      channel: 'whatsapp',
      sender: 'customer',
      phone: '+919886712340',
      ts: '2027-01-16T14:16:00+05:30',
      type: 'text',
      text: 'Waise purani Venue ka exchange value kitna mil jata hai?',
    },
  ],
};
const sampleTicket = {
  thread_id: 'WB-T1',
  customer_id: 'C9103',
  intent: 'service_booking',
  vehicle: { model: 'Hyundai Venue', reg_number: 'KA53XR3682' },
  issue_category: 'ac',
  urgency: 'medium',
  mood: 'neutral',
  requested_slot: { date: '2027-01-18', window: 'morning' },
  booking: { status: 'booked', slot_id: 'S0118M', ticket_id: 'T00001' },
  escalation: { escalate: false, reason: 'none' },
  sales_lead: {
    is_lead: true,
    interest: 'exchange',
    evidence: ['purani Venue ka exchange value kitna mil jata hai?'],
  },
  injection_detected: false,
  needs_human: false,
  usage: { llm_calls: 1, prompt_tokens: 1500, completion_tokens: 210 },
};

const leadEv = extractVerbatimEvidence(sampleThread, sampleTicket, 'sales_lead');
assert.equal(leadEv.messageId, 'm2');
assert.equal(leadEv.quote, 'purani Venue ka exchange value kitna mil jata hai?');
const vehEv = extractVerbatimEvidence(sampleThread, sampleTicket, 'vehicle');
assert.equal(vehEv.messageId, 'm1');
assert.equal(vehEv.quote, 'KA-53-XR-3682');
assert.equal(extractVerbatimEvidence(sampleThread, sampleTicket, 'booking'), null);
assert.equal(extractVerbatimEvidence(sampleThread, sampleTicket, 'intent'), null);

// 4. Probe local API vs GitHub Pages HTML 404.
const okProbe = await probeLocalApi(async () => ({
  ok: true,
  headers: new Headers({ 'content-type': 'application/json' }),
  json: async () => ({ status: 'ok', provider: 'gemini', model: 'gemini-3.1-flash-lite' }),
}));
assert.deepEqual(okProbe, {
  available: true,
  provider: 'gemini',
  model: 'gemini-3.1-flash-lite',
  fallbackProvider: '',
  fallbackModel: '',
});

const staticProbe = await probeLocalApi(async () => ({
  ok: false,
  headers: new Headers({ 'content-type': 'text/html' }),
  json: async () => ({}),
}));
assert.deepEqual(staticProbe, { available: false });

// 5. Same-origin POST /process success & error paths.
let calledUrl = null;
const postOk = await submitLiveThread(sampleThread, async (url, init) => {
  calledUrl = url;
  assert.equal(init.method, 'POST');
  return {
    ok: true,
    status: 200,
    json: async () => sampleTicket,
  };
});
assert.equal(calledUrl, '../process');
assert.equal(postOk.ok, true);
assert.equal(postOk.httpStatus, 200);
assert.ok(postOk.elapsedMs >= 1);
assert.equal(postOk.ticket.booking.ticket_id, 'T00001');

const liveCase = buildLiveCase(sampleThread, sampleTicket, {
  elapsedMs: postOk.elapsedMs,
  httpStatus: 200,
  providerLabel: 'gemini (gemini-3.1-flash-lite)',
});
assert.equal(liveCase.isLive, true);
assert.equal(liveCase.id, 'WB-T1');

const postErr = await submitLiveThread(sampleThread, async () => ({
  ok: false,
  status: 503,
  statusText: 'Service Unavailable',
  json: async () => ({ detail: 'LLM_API_KEY is not configured' }),
}));
assert.equal(postErr.ok, false);
assert.equal(postErr.httpStatus, 503);
assert.match(postErr.error, /LLM_API_KEY/);
"""
    subprocess.run(
        ["node", "--input-type=module", "-e", script],
        cwd=str(ROOT),
        check=True,
    )


def test_cockpit_dom_ids_match_html():
    html = (ROOT / "web" / "app" / "index.html").read_text(encoding="utf-8")
    js = (ROOT / "web" / "src" / "cockpit.js").read_text(encoding="utf-8")
    import re
    referenced = re.findall(r'getElementById\("([^"]+)"\)', js)
    assert referenced
    for dom_id in referenced:
        assert f'id="{dom_id}"' in html, f"Missing id={dom_id!r} in web/app/index.html"
