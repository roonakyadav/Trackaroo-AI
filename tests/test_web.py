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
        assert 'href="../assets/bayline-icon.png"' in r_app.text
        assert '"/assets/' not in r_app.text

        r_icon = client.get("/assets/bayline-icon.png")
        assert r_icon.status_code == 200
        assert r_icon.headers["content-type"].startswith("image/png")

        r_health = client.get("/health")
        assert r_health.status_code == 200
        assert r_health.json()["status"] == "ok"
