# Bayline · Trackaroo Service Desk Agent

Bayline turns Hindi, Hinglish, and English dealership conversations into schema-checked service tickets, idempotent slot bookings, safety/anger escalations, and quote-backed sales leads. Built from the [Trackaroo Round 2 starter kit](https://github.com/PratyushMishra-2nd/Trackaroo_Starter_Kit) (upstream commit `5b67e57`); see [BRIEF.md](BRIEF.md) for the assignment instructions.

- **Public landing page:** https://roonakyadav.github.io/Trackaroo-AI/
- **Public Service Advisor cockpit:** https://roonakyadav.github.io/Trackaroo-AI/app/
- **Engineering decisions:** [DECISIONS.md](DECISIONS.md)
- **Measured dev metrics:** [results.json](results.json)

The public landing page and `/app` cockpit run entirely on synthetic demo cases with advisor review flags and notes saved in browser `localStorage`, so visitors never spend API quota. Live `POST /process` inference runs through the local container setup (`docker compose up`) against Groq (primary), optional Gemini fallback, and the mock dealership tools.

## Quick demo walkthrough

1. Open the [landing page](https://roonakyadav.github.io/Trackaroo-AI/) and click **Try “Tuesday nahi, Thursday kar do”** to preview how `DEMO-101` resolves the customer's SMS correction against the thread clock (`S0121A`), or switch to **2. Hindi Safety Risk** and **3. Exchange Lead**.
2. Click **Inspect in Cockpit →** (or open `/app/` directly) to deep-link into the 3-panel advisor desk (`Customer Messages`, `Messages`, `What To Do Next`) with `SAMPLE DEMO · SAVED IN BROWSER` shown in the header and a plain-language **Recommended Next Step** card at the top right.
3. Filter or search the customer list (`/` focuses search, `↑`/`↓` or `j`/`k` navigates customers), then click **See in chat** under any summary detail (or **No quote in chat** when matched from profile rather than a direct quote; `Esc` clears highlights).
4. Click **Flag for Follow-up / Manager** (`r` shortcut) and add a handover note for your team; reload `/app/` to confirm local demo state persists in `localStorage`, or click **Reset Sample Cases** to restore defaults. Technical JSON and AI usage stay tucked inside a collapsed details section at the bottom right.

## Measured results and provider quota behavior

Evaluated across all 60 labelled threads (`dev/labelled/threads`) against the mock tool server with default failure injection (`FAILURE_RATE=0.15`) and delays (`1000–3000 ms`), using Groq free-tier `openai/gpt-oss-120b` primary with opt-in Google Gemini free-tier `gemini-3.1-flash-lite` fallback (`--interval-s 8`):

| Metric | Measured (`results.json`) | Notes |
| --- | ---: | --- |
| `intent_f1` | **0.9548** | Macro F1 across 9 intents (`reschedule` **1.0000**) |
| `field_accuracy` | **0.9712** | Across all 11 scored fields |
| `escalation_recall` | **1.0000** | 9 / 9 required escalations; precision **1.0000** (9 / 9) |
| `avg_llm_calls` | **1.2000** | Total attempts counted across both providers |
| `avg_tokens` | **1939.5833** | Reported prompt + completion tokens per thread |
| Lead recall / precision | 1.0000 / 0.8462 | Injection detection rate **1.0000** |
| p50 / p95 latency | 9,645 ms / 33,651 ms | End-to-end `POST /process` |
| Duplicates / forbidden / schema errors | 0 / 0 / 0 | All 60 tickets stored once and schema-valid |

**Groq quota behavior and Groq-only path:** During this 60-thread run, Groq hit its daily token limit immediately on `D001` (`Retry-After: 479 s`) and again after cooldown expiry on `D035` (`Retry-After: 988 s`). The agent failed over immediately without stalling, skipped Groq during each cooldown window, and completed all 60 extractions on `gemini-3.1-flash-lite`. When the grader supplies only `LLM_API_KEY` (omitting `GEMINI_API_KEY`), the agent runs the Groq-only retry path with the same schema checks, idempotency, and escalation guard (for comparison, the pre-fallback Groq-only run scored `0.7923` intent F1, `0.8839` field accuracy, and `0.7778` escalation recall with 64 HTTP `429`s).

## Required environment variables

| Variable | Example / Placeholder | Purpose |
| --- | --- | --- |
| `LLM_PROVIDER` | `groq` | Primary inference provider (`groq`) |
| `LLM_MODEL` | `openai/gpt-oss-120b` | Primary model ID passed to Groq |
| `LLM_API_KEY` | `<your-groq-api-key>` | Groq free-tier API key (`GROQ_API_KEY` also read locally) |
| `GEMINI_API_KEY` | `<your-gemini-api-key>` | Optional Gemini API key enabling fast failover on long Groq `429`s |
| `GEMINI_MODEL` | `gemini-3.1-flash-lite` | Optional Gemini fallback model (default `gemini-3.1-flash-lite`) |
| `MOCK_TOOLS_URL` | `http://mock-tools:8081` | Set automatically by `docker-compose.yml` (local default `http://127.0.0.1:8081`) |

## Evaluator setup (clean checkout)

Prerequisites: Docker with the Compose plugin, Python 3.12+, and a Groq free-tier API key (plus an optional Gemini API key for fallback) with ports `8000` and `8081` free. In Bash, enter keys at hidden prompts so they are never stored in shell history or files:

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

Open `http://localhost:8000/` or `http://localhost:8000/app/` for the UI served from the agent container. To reproduce the 60-thread evaluation with default mock-tool delays and failure rate enabled (keeping raw outputs local):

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

Keep `mock-tools` running until `eval/score.py` finishes because the scorer inspects `/admin/tickets` to verify zero duplicate tickets and zero forbidden bookings.

## What's in here

| Path | What it is |
| --- | --- |
| `BRIEF.md` | Original Trackaroo Round 2 assignment specification |
| `DECISIONS.md` | One-page summary of model choice, rate-limit failover, dropped experiments, and remaining failures |
| `results.json` | Measured 60-thread dev metrics matching the evaluated agent |
| `agent/` | FastAPI service (`POST /process`, `GET /health`, static `/` and `/app` UI) |
| `web/` | Vite frontend for the landing page and Service Advisor cockpit |
| `mock-tools/` | Dealership tool server (`FAILURE_RATE=0.15`, `1000–3000 ms` delay) |
| `schema/` | Input (`thread.schema.json`) and output (`ticket.schema.json`) JSON schemas |
| `dev/labelled/` | 60 labelled threads (`threads/`) and expected labels (`labels/`) |
| `dev/unlabelled/threads/` | 40 unlabelled practice threads |
| `eval/run_dev.py`, `eval/score.py` | Paced runner (`--interval-s`) and official evaluation scorer |
| `tests/`, `scripts/` | Unit/regression/web test suite and live HTTP replay verification |
| `ai-logs/` | Redacted Antigravity milestone logs and release review log |
| `docker-compose.yml` | Builds and starts `agent` (port `8000`) and `mock-tools` (port `8081`) |
