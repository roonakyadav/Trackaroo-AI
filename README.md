<div align="center">

<img src="./web/public/assets/bayline-icon.png" alt="Bayline Logo" width="56" />

# Bayline · Dealership Service Desk Copilot

**Every WhatsApp & SMS service thread, booked once and verified in plain view.**

[![Live Landing Page](https://img.shields.io/badge/Live_Demo-GitHub_Pages-c83e1b?style=for-the-badge)](https://roonakyadav.github.io/Trackaroo-AI/)
[![Advisor Desk (/app)](https://img.shields.io/badge/Open_Advisor_Desk-%2Fapp%2F-141517?style=for-the-badge)](https://roonakyadav.github.io/Trackaroo-AI/app/)
[![Engineering Decisions](https://img.shields.io/badge/Engineering-DECISIONS.md-154d92?style=for-the-badge)](./DECISIONS.md)
[![Starter Kit Attribution](https://img.shields.io/badge/Starter_Kit-Reference-4a4e56?style=for-the-badge)](./STARTER_KIT.md)

<br />

![Intent F1](https://img.shields.io/badge/Intent_F1-0.9548-146c43?style=flat-square)
![Field Accuracy](https://img.shields.io/badge/Field_Accuracy-0.9712-146c43?style=flat-square)
![Escalation Recall](https://img.shields.io/badge/Escalation_Recall-100%25_(9%2F9)-146c43?style=flat-square)
![Duplicates](https://img.shields.io/badge/Duplicate_Tickets-0-154d92?style=flat-square)
![Schema Errors](https://img.shields.io/badge/Schema_Invalid-0-154d92?style=flat-square)
![Stack](https://img.shields.io/badge/Stack-FastAPI_%C2%B7_Vite_%C2%B7_Groq_%C2%B7_Gemini-2b2f36?style=flat-square)

</div>

---

**Bayline** converts messy Hindi, Hinglish, and English dealership conversations across WhatsApp and SMS into schema-validated service tickets, idempotent bay bookings, immediate roadside/legal escalations, and quote-backed sales leads.

> **Public UI vs. Local Container API:** The live [landing page](https://roonakyadav.github.io/Trackaroo-AI/) and [`/app/` Advisor Desk](https://roonakyadav.github.io/Trackaroo-AI/app/) run on **synthetic sample threads** with team handover flags/notes saved in browser `localStorage` so visitors never spend API quota. Live `POST /process` inference runs through `docker compose up` against Groq (`openai/gpt-oss-120b` primary), optional Gemini fallback (`gemini-3.1-flash-lite`), and the dealership tool server.

<p align="center">
  <a href="https://roonakyadav.github.io/Trackaroo-AI/">
    <img src="./docs/assets/landing-desktop.png" alt="Bayline landing page showing interactive Tuesday-to-Thursday appointment correction preview" width="100%" />
  </a>
</p>

---

## Service Advisor Desk (`/app/`) UI Showcase

Designed for non-technical dealership service advisors working on laptops all day: plain everyday wording instead of schema codes, an unmistakable **Recommended Next Step** card at the top right, and one-click **See in chat** message highlighting.

<table>
  <tr>
    <td width="50%" valign="top">
      <strong>1. Slot Change Highlighted in Plain View</strong><br />
      <sub><code>DEMO-101</code> · Clicking <em>See in chat</em> scrolls directly to <code>m3</code> and highlights the customer's SMS correction from Tuesday to Thursday afternoon.</sub>
      <br /><br />
      <img src="./docs/assets/cockpit-desktop-booking.png" alt="Bayline Advisor Desk desktop view highlighting Thursday slot change in chat" width="100%" />
    </td>
    <td width="50%" valign="top">
      <strong>2. Urgent Hindi Roadside Safety Escalation</strong><br />
      <sub><code>DEMO-102</code> · Spongy brakes and heavy steering trigger an immediate <em>Call customer &amp; send roadside technician now</em> alert with Hindi quote proof.</sub>
      <br /><br />
      <img src="./docs/assets/cockpit-desktop-safety.png" alt="Bayline Advisor Desk showing urgent roadside safety escalation in Hindi" width="100%" />
    </td>
  </tr>
  <tr>
    <td width="38%" valign="top" align="center">
      <strong>3. Mobile Advisor Desk (<code>390×844</code>)</strong><br />
      <sub>Sticky <code>Customers | Messages | Next Step</code> switcher with zero horizontal overflow.</sub>
      <br /><br />
      <img src="./docs/assets/cockpit-mobile.png" alt="Bayline Advisor Desk mobile viewport showing message highlight" width="260" />
    </td>
    <td width="62%" valign="top">
      <strong>4. Built Around Real Dealership Handoffs</strong><br />
      <sub>Service reception, workshop bay scheduling, roadside safety dispatch, and exchange sales-lead routing.</sub>
      <br /><br />
      <img src="./web/public/assets/service-bay.jpg" alt="White SUV parked inside an Indian automotive service reception bay" width="100%" />
    </td>
  </tr>
</table>

### Quick Demo Walkthrough

1. **Try the live correction:** Open the [landing page](https://roonakyadav.github.io/Trackaroo-AI/) and click **Try “Tuesday nahi, Thursday kar do”** to preview `DEMO-101` resolving relative dates against the thread clock (`S0121A`), or switch to **2. Hindi Safety Risk** and **3. Exchange Lead**.
2. **Deep-link to the Advisor Desk:** Click **Inspect in Cockpit →** (or open [`/app/`](https://roonakyadav.github.io/Trackaroo-AI/app/) directly) to open the 3-panel workspace (`Customer Messages`, `Messages`, `What To Do Next`) clearly marked `SAMPLE DEMO · SAVED IN BROWSER`.
3. **Verify evidence in one click:** Filter or search the customer list (`/` focuses search, `↑`/`↓` or `j`/`k` steps through cases), then click **See in chat** on any detail card—or see **No quote in chat** when matched from customer profile data (`Esc` clears highlights).
4. **Save team handover notes:** Click **Flag for Follow-up / Manager** (`r`) and add a handover note; reload `/app/` to confirm local browser persistence or click **Reset Sample Cases** to restore defaults. Raw `ticket.schema.json` JSON and token telemetry stay collapsed under *Technical details* at the bottom.

---

## Architecture & Rate-Limit Failover

```mermaid
flowchart LR
    T["WhatsApp / SMS Thread<br/>(POST /process)"] --> C{"Groq Cooldown<br/>Active?"}
    C -- "No" --> G["Groq Primary<br/>openai/gpt-oss-120b"]
    G -- "200 Valid JSON" --> R["Deterministic Escalation Guard<br/>(agent/routing.py)"]
    G -- "Short 429 (<=10s)" --> G1["1 Bounded Retry"]
    G1 -- "200 Valid JSON" --> R
    G1 -- "429 / 5xx / Invalid" --> M["Gemini Fallback (Opt-in)<br/>gemini-3.1-flash-lite"]
    G -- "Long 429 (>10s)<br/>Cache Retry-After" --> M
    C -- "Yes (Skip Groq)" --> M
    M -- "200 Valid JSON" --> R
    M -- "Both Fail" --> F["needs_human=true Fallback<br/>(Preserves Safety/Anger/Legal)"]
    R --> MT["Mock Tools (Idempotency-Key)<br/>customer_lookup · slot_availability · create_ticket"]
    F --> MT
    MT --> OUT["Validated ticket.schema.json<br/>(< 120s budget · Honest Usage)"]
```

- **Groq-only grading mode:** When `GEMINI_API_KEY` is omitted, `FailoverLLMClient` delegates directly to `GroqLLMClient` with bounded `Retry-After` retries under the `110 s` deadline (`18 s` tool reserve).
- **Idempotent tool safety:** `MockToolsClient` validates all extractions before any booking call, never substitutes unapproved slots, and reuses `trackaroo:<thread_id>` as `Idempotency-Key` so `503`-after-save retries never create duplicate tickets.

---

## Measured Dev Evaluation

Scored across all **60 labelled threads** (`dev/labelled/threads`) against `mock-tools` with default failure injection (`FAILURE_RATE=0.15`, `1000–3000 ms` delay) using `eval/run_dev.py --interval-s 8` and `eval/score.py`:

| Metric | Measured (`results.json`) | Target / Notes |
| --- | ---: | --- |
| `intent_f1` | **0.9548** | Macro F1 across 9 intents (`reschedule` **1.0000**) |
| `field_accuracy` | **0.9712** | Across all 11 official scored fields |
| `escalation_recall` | **1.0000** | **9 / 9** required escalations · precision **1.0000** |
| `avg_llm_calls` | **1.2000** | Target `<= 3.0` · counts attempts across both providers |
| `avg_tokens` | **1939.5833** | Target `<= 4,000` · reported input + output tokens |
| Lead recall / precision | 1.0000 / 0.8462 | Injection detection rate **1.0000** |
| Latency p50 / p95 | 9,645 ms / 33,651 ms | End-to-end `POST /process` (`< 120 s`) |
| Duplicates / forbidden / schema errors | **0 / 0 / 0** | All 60 tickets stored once and schema-valid |

<details>
<summary><strong>Provider quota behavior &amp; Groq-only comparison</strong></summary>

During the 60-thread run, Groq hit its daily token limit immediately on `D001` (`Retry-After: 479 s`) and again on `D035` (`Retry-After: 988 s`). The agent failed over immediately without stalling, skipped Groq during each cooldown window, and completed all 60 extractions on `gemini-3.1-flash-lite`. When `GEMINI_API_KEY` is omitted, the agent uses the Groq-only path (the pre-fallback Groq-only baseline scored `0.7923` intent F1, `0.8839` field accuracy, and `0.7778` escalation recall with `64` HTTP `429`s).

</details>

---

## Evaluator Setup (Clean Checkout)

### Environment Variables

| Variable | Example / Placeholder | Purpose |
| --- | --- | --- |
| `LLM_PROVIDER` | `groq` | Primary inference provider (`groq`) |
| `LLM_MODEL` | `openai/gpt-oss-120b` | Primary Groq model ID |
| `LLM_API_KEY` | `<your-groq-api-key>` | Groq free-tier API key (`GROQ_API_KEY` also read locally) |
| `GEMINI_API_KEY` | `<your-gemini-api-key>` | Optional AI Studio key enabling fast failover on long Groq `429`s |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | Optional Gemini fallback model (default `gemini-3.1-flash-lite`) |
| `MOCK_TOOLS_URL` | `http://mock-tools:8081` | Set automatically by `docker-compose.yml` (`http://127.0.0.1:8081` locally) |

### Run & Verify with Docker Compose

Prerequisites: Docker with the Compose plugin, Python 3.12+, and free ports `8000` and `8081`. Enter keys at the hidden Bash prompts so credentials never touch shell history or files:

```bash
read -rsp 'Groq key: ' LLM_API_KEY && echo
read -rsp 'Optional Gemini key (Enter to skip for Groq-only): ' GEMINI_API_KEY && echo
export LLM_API_KEY GEMINI_API_KEY LLM_PROVIDER=groq LLM_MODEL=openai/gpt-oss-120b GEMINI_MODEL=gemini-3.1-flash-lite

docker compose up -d --build
curl -fsS --retry 20 --retry-all-errors --retry-delay 1 http://localhost:8000/health
curl -fsS --retry 20 --retry-all-errors --retry-delay 1 http://localhost:8081/health

python3 -m venv .venv
. .venv/bin/activate
python -m pip install -r eval/requirements.txt
mkdir -p eval/outputs
curl -fsS --max-time 120 -H 'Content-Type: application/json' \
  --data-binary @dev/labelled/threads/D001.json \
  http://localhost:8000/process -o eval/outputs/smoke.json

python - <<'PYTHON'
import json
from pathlib import Path
from jsonschema import Draft202012Validator
ticket = json.loads(Path("eval/outputs/smoke.json").read_text())
Draft202012Validator(json.loads(Path("schema/ticket.schema.json").read_text())).validate(ticket)
print("Schema valid", ticket["thread_id"], ticket["usage"])
PYTHON
```

Open `http://localhost:8000/` or `http://localhost:8000/app/` for the UI served from the agent container. To run the full 60-thread evaluation (keeping `mock-tools` running until `score.py` inspects `/admin/tickets`):

```bash
out="eval/outputs/run-$(date +%Y%m%d-%H%M%S)"
run_started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
python eval/run_dev.py --agent http://localhost:8000/process --tools http://localhost:8081 \
  --threads dev/labelled/threads --out "$out" --interval-s 8
python eval/score.py --outputs "$out" --labels dev/labelled/labels \
  --tools http://localhost:8081 --json > "$out/score.json"
docker compose logs --since "$run_started" agent | grep -E 'groq_transient_error|groq_failover_to_gemini|gemini_transient_error' || true
docker compose down
unset LLM_API_KEY GEMINI_API_KEY
```

---

## Repository Separation: Bayline vs. Starter Kit

### Bayline Application & Submission Deliverables

| Path | What it is |
| --- | --- |
| `agent/` | FastAPI service (`app.py`, `llm.py`, `routing.py`, `service.py`, `tools_client.py`, `schemas.py`, `config.py`, `Dockerfile`) |
| `web/` | Vite editorial landing page (`/`) and Service Advisor Desk (`/app/`) |
| `DECISIONS.md` | One-page engineering summary (models, rate-limit failover, dropped ideas, remaining gaps) |
| `results.json` | Measured 60-thread dev metrics matching the evaluated agent |
| `tests/`, `scripts/` | 67 automated agent/mock-tools/web tests + live HTTP replay check |
| `ai-logs/` | Human-readable Markdown & clean redacted JSONL AI session logs (M1–M6) |
| `docs/assets/` | Desktop & mobile UI screenshots displayed in this README |
| `.github/workflows/pages.yml` | GitHub Pages build & deploy workflow for `web/` |
| `docker-compose.yml` | Builds and wires `agent` (`8000`) and `mock-tools` (`8081`) |

### Trackaroo Round 2 Starter Kit (Upstream `5b67e57`)

Built from [PratyushMishra-2nd/Trackaroo_Starter_Kit](https://github.com/PratyushMishra-2nd/Trackaroo_Starter_Kit). The starter kit files remain at their required root paths (`BRIEF.md`, `schema/`, `dev/`, `mock-tools/`, `eval/`) so evaluation scripts run unchanged; full starter-kit reference docs are separated into **[STARTER_KIT.md](STARTER_KIT.md)** and **[BRIEF.md](BRIEF.md)**.
