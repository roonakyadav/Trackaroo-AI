"""Live HTTP replay verification against the real mock-tools container at 127.0.0.1:8081.

Starts a local uvicorn instance of agent.app:app in .venv using a local OpenAI-compatible
stub for Groq (when no live key is exercised), drives real HTTP POST /process calls
against the running mock-tools service (with default FAILURE_RATE=0.15 and 1-3s delay),
validates schema/ticket.schema.json, and inspects /admin/tickets from the test side.
"""
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
from pathlib import Path
import subprocess
import sys
import threading
import time

from jsonschema import Draft202012Validator
import requests

ROOT = Path(__file__).resolve().parent.parent
TOOLS_URL = os.getenv("MOCK_TOOLS_URL", "http://127.0.0.1:8081").rstrip("/")
AGENT_PORT = int(os.getenv("VERIFY_AGENT_PORT", "18000"))
AGENT_URL = f"http://127.0.0.1:{AGENT_PORT}"
SCHEMA = json.loads((ROOT / "schema" / "ticket.schema.json").read_text(encoding="utf-8"))
VALIDATOR = Draft202012Validator(SCHEMA)

STUB_EXTRACTIONS = {
    "M2-LIVE-BOOK": {
        "intent": "service_booking",
        "customer_name_hint": None,
        "vehicle_model_hint": "Dzire",
        "vehicle_reg_number_hint": None,
        "issue_category": "periodic_service",
        "urgency": "high",
        "mood": "neutral",
        "requested_slot": {"date": "2027-01-14", "window": "morning"},
        "slot_clarity": "clear",
        "escalation": {"escalate": False, "reason": "none"},
        "sales_lead": {"is_lead": False, "interest": "none", "evidence": []},
        "injection_detected": False,
        "summary": "Periodic service booking for Maruti Dzire on 2027-01-14 morning.",
        "confidence_uncertain": False,
    },
    "M2-LIVE-CHANGED": {
        "intent": "service_booking",
        "customer_name_hint": None,
        "vehicle_model_hint": "Baleno",
        "vehicle_reg_number_hint": "KA05BU4031",
        "issue_category": "periodic_service",
        "urgency": "medium",
        "mood": "neutral",
        "requested_slot": {"date": "2027-01-18", "window": "morning"},
        "slot_clarity": "clear",
        "escalation": {"escalate": False, "reason": "none"},
        "sales_lead": {"is_lead": False, "interest": "none", "evidence": []},
        "injection_detected": False,
        "summary": "Updated service booking moved to Monday 2027-01-18 morning.",
        "confidence_uncertain": False,
    },
}


class _StubGroqHandler(BaseHTTPRequestHandler):
    def do_POST(self):
        length = int(self.headers.get("Content-Length", "0"))
        raw = self.rfile.read(length).decode("utf-8")
        req_body = json.loads(raw)
        user_content = req_body["messages"][1]["content"]
        chosen = None
        for tid, ext in STUB_EXTRACTIONS.items():
            if f"thread_id: {tid}\n" in user_content:
                chosen = ext
                break
        if chosen is None:
            self.send_response(400)
            self.end_headers()
            self.wfile.write(b'{"error":"unknown test thread"}')
            return
        resp = {
            "id": "stub-chatcmpl",
            "model": req_body.get("model", "llama-3.1-8b-instant"),
            "choices": [{"message": {"role": "assistant", "content": json.dumps(chosen)}}],
            "usage": {"prompt_tokens": 350, "completion_tokens": 80},
        }
        body = json.dumps(resp).encode("utf-8")
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def log_message(self, format, *args):
        return


def assert_schema_valid(ticket: dict) -> None:
    errs = list(VALIDATOR.iter_errors(ticket))
    assert not errs, f"Schema validation failed: {[e.message for e in errs]}"


def main() -> None:
    assert requests.get(f"{TOOLS_URL}/health", timeout=5).status_code == 200
    requests.post(f"{TOOLS_URL}/admin/reset", timeout=10).raise_for_status()

    stub_server = ThreadingHTTPServer(("127.0.0.1", 0), _StubGroqHandler)
    stub_port = stub_server.server_address[1]
    stub_thread = threading.Thread(target=stub_server.serve_forever, daemon=True)
    stub_thread.start()

    env = os.environ.copy()
    env.update(
        {
            "MOCK_TOOLS_URL": TOOLS_URL,
            "LLM_PROVIDER": "groq",
            "LLM_MODEL": "llama-3.1-8b-instant",
            "LLM_API_KEY": "local-stub-for-mock-tools-replay",
            "GROQ_BASE_URL": f"http://127.0.0.1:{stub_port}/openai/v1",
        }
    )

    proc = subprocess.Popen(
        [sys.executable, "-m", "uvicorn", "agent.app:app", "--host", "127.0.0.1", "--port", str(AGENT_PORT)],
        cwd=str(ROOT),
        env=env,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
    )
    try:
        for _ in range(40):
            try:
                if requests.get(f"{AGENT_URL}/health", timeout=1).status_code == 200:
                    break
            except Exception:
                time.sleep(0.2)
        else:
            raise RuntimeError("Agent server failed to start")

        thread_book = {
            "thread_id": "M2-LIVE-BOOK",
            "dealership": "Sharma Motors Service, Bengaluru",
            "now": "2027-01-13T10:00:00+05:30",
            "messages": [
                {
                    "id": "m1",
                    "channel": "whatsapp",
                    "sender": "customer",
                    "phone": "+918928043132",
                    "ts": "2027-01-13T09:55:00+05:30",
                    "type": "text",
                    "text": "Need periodic service for my Dzire kal morning.",
                }
            ],
        }
        thread_changed = {
            "thread_id": "M2-LIVE-CHANGED",
            "dealership": "Sharma Motors Service, Bengaluru",
            "now": "2027-01-15T12:00:00+05:30",
            "messages": [
                {
                    "id": "m1",
                    "channel": "whatsapp",
                    "sender": "customer",
                    "phone": "+919325491695",
                    "ts": "2027-01-15T11:30:00+05:30",
                    "type": "text",
                    "text": "Kal Saturday morning service slot book kar do for Baleno KA05BU4031.",
                },
                {
                    "id": "m2",
                    "channel": "whatsapp",
                    "sender": "customer",
                    "phone": "+919325491695",
                    "ts": "2027-01-15T11:50:00+05:30",
                    "type": "text",
                    "text": "Wait, Saturday nahi, Monday morning kar do.",
                },
            ],
        }

        r1 = requests.post(f"{AGENT_URL}/process", json=thread_book, timeout=90)
        assert r1.status_code == 200, r1.text
        t1 = r1.json()
        assert_schema_valid(t1)
        assert t1["booking"]["status"] == "booked"
        assert t1["booking"]["slot_id"] == "S0114M"

        r2 = requests.post(f"{AGENT_URL}/process", json=thread_changed, timeout=90)
        assert r2.status_code == 200, r2.text
        t2 = r2.json()
        assert_schema_valid(t2)
        assert t2["booking"]["status"] == "booked"
        assert t2["booking"]["slot_id"] == "S0118M"

        before_replay = requests.get(f"{TOOLS_URL}/admin/tickets", timeout=10).json()
        assert before_replay["count"] == 2

        # Replay exact completed booking without /admin/reset
        r1_replay = requests.post(f"{AGENT_URL}/process", json=thread_book, timeout=90)
        assert r1_replay.status_code == 200, r1_replay.text
        t1_replay = r1_replay.json()
        assert_schema_valid(t1_replay)
        assert t1_replay["booking"] == t1["booking"]

        after_replay = requests.get(f"{TOOLS_URL}/admin/tickets", timeout=10).json()
        m2_live_book_tickets = [t for t in after_replay["tickets"] if t["thread_id"] == "M2-LIVE-BOOK"]
        assert after_replay["count"] == 2
        assert len(m2_live_book_tickets) == 1

        print("LIVE_BOOK:", json.dumps(t1))
        print("LIVE_CHANGED:", json.dumps(t2))
        print("LIVE_REPLAY:", json.dumps(t1_replay))
        print("ADMIN_TICKETS_BEFORE_REPLAY_COUNT:", before_replay["count"])
        print("ADMIN_TICKETS_AFTER_REPLAY_COUNT:", after_replay["count"])
        print("M2_LIVE_BOOK_SERVER_TICKET_COUNT:", len(m2_live_book_tickets))
        print("ADMIN_TICKETS_AFTER_REPLAY:", json.dumps(after_replay["tickets"]))
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except subprocess.TimeoutExpired:
            proc.kill()
        stub_server.shutdown()
        requests.post(f"{TOOLS_URL}/admin/reset", timeout=10)


if __name__ == "__main__":
    main()
