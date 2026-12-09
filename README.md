# Bayline · Trackaroo Service Desk Agent

Bayline turns dealership conversations into structured tickets. The public cockpit uses synthetic cases and stores review notes in the browser. The Compose service runs the agent against Groq and the dealership mock tools. [Open the demo](https://roonakyadav.github.io/Trackaroo-AI/) · [Open the cockpit](https://roonakyadav.github.io/Trackaroo-AI/app/) · [Engineering decisions](DECISIONS.md)

## What's in here
| Path | What it is |
|---|---|
| `BRIEF.md` | The assignment |
| `schema/thread.schema.json` | What your agent receives: the body of `POST /process` |
| `schema/ticket.schema.json` | What your agent must return. Read every field description. |
| `dev/labelled/` | 60 practice threads (`threads/`) with the correct answers (`labels/`) |
| `dev/unlabelled/threads/` | 40 more threads without answers. You can label them yourself. |
| `mock-tools/` | The dealership's tool server: customer lookup, slots, tickets. It is slow and fails on purpose. |
| `eval/run_dev.py`, `eval/score.py` | Run your agent on the dev set and score it with the same metrics we use |
| `docker-compose.yml` | Builds and starts the agent and mock tools. |

## Evaluator setup

From a clean checkout, use Docker with the Compose plugin, Python 3.12+ and a Groq free-tier API key for `openai/gpt-oss-120b`. Ports 8000 and 8081 must be available. In Bash, enter the key at the hidden prompt. Compose passes it to the agent at runtime.

```bash
read -rsp 'Groq key: ' LLM_API_KEY && echo
export LLM_API_KEY LLM_PROVIDER=groq LLM_MODEL=openai/gpt-oss-120b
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

Open `http://localhost:8000/` or `http://localhost:8000/app/` for the UI. The public deployment serves the same static demo. To reproduce the evaluation, use a dedicated Compose stack. The official runner resets its mock tickets and slot inventory before the first thread. The commands below leave the default tool delays and failure rate enabled and keep the raw outputs local.

```bash
out="eval/outputs/run-$(date +%Y%m%d-%H%M%S)"
run_started=$(date -u +%Y-%m-%dT%H:%M:%SZ)
python eval/run_dev.py --agent http://localhost:8000/process --tools http://localhost:8081 \
  --threads dev/labelled/threads --out "$out" --interval-s 22
python eval/score.py --outputs "$out" --labels dev/labelled/labels \
  --tools http://localhost:8081 --json > "$out/score.json"
docker compose logs --since "$run_started" agent | grep -c 'groq_transient_error .*status=429 '
docker compose down
unset LLM_API_KEY
```

The interval sets the minimum time between request starts. A depleted daily quota can still cause abstentions. The scorer needs the same mock server while its ticket state is still present to count duplicates and forbidden bookings. See [DECISIONS.md](DECISIONS.md) for the submitted run.

## The tools your agent can call
These are at `MOCK_TOOLS_URL`, which is `http://mock-tools:8081` inside Docker Compose.

| Call | Returns |
|---|---|
| `GET /customer_lookup?phone=+91...` or `?reg_number=KA05RY5217` | One customer with their vehicles, open job, pending payment and insurance expiry. 404 if not found. |
| `GET /customer_lookup?name=rahul` | `{"matches": [...]}`, up to 5 |
| `GET /slot_availability?date=YYYY-MM-DD[&window=morning\|afternoon\|evening]` | With `window`: one slot `{slot_id, date, window, available, remaining}`. Without it: a list of that day's slots. 404 on Sundays (`closed_sunday`) and outside the slot range (`out_of_range`). |
| `POST /create_ticket` | Takes `{thread_id, customer_id, intent, slot_id, summary, escalate}` and an optional `Idempotency-Key` header. Returns `{ticket_id, slot_id, status}`, or 409 if the slot is full. |

Every call takes 1–3 seconds and fails with **HTTP 503 about 15% of the time**. Some `create_ticket` failures happen *after* the ticket is saved. If you retry without an `Idempotency-Key`, you will create duplicate tickets, and duplicates cost points. Create exactly one ticket per thread.

For testing you can set `FAILURE_RATE=0`, `MIN_DELAY_MS=0` and `MAX_DELAY_MS=0`, but your agent must work with the defaults. `POST /admin/reset` clears tickets between runs. The `/admin/*` endpoints are for testing only; your agent must not call them.

## The world
- The dealership is Sharma Motors Service, Bengaluru, a multi-brand service centre.
- Every thread has a `now` timestamp in January 2027. Resolve "kal", "parso" and "next Saturday" against `now`, not against today's date.
- Slots run Monday to Saturday from 2027-01-12 to 2027-02-06, in three windows: morning, afternoon and evening. Sundays are closed. Some slots are already full.
- **Never book a slot the customer didn't ask for.** If their slot is full or unclear, set `booking.status` to `awaiting_customer`.

## Your agent's contract
- `POST /process`: the body is one thread (see `thread.schema.json`). It returns one ticket (see `ticket.schema.json`) within 120 s.
- Read `LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY` and `MOCK_TOOLS_URL` from the environment. We grade with our own keys, using the models you chose.
- Use **free models only**: the Groq free tier, the Gemini API free tier, OpenRouter `:free` models, or local models through Ollama.
- `docker compose up` must start both the mock tools and your agent.
- Fill `usage` honestly with the LLM calls and tokens for each thread.

## Submitting
Your repo must contain:
- the agent;
- `results.json`, with your own dev numbers in the keys that `score.py --json` prints: `intent_f1`, `field_accuracy`, `escalation_recall`, `avg_llm_calls`, `avg_tokens`;
- `DECISIONS.md`;
- `ai-logs/`;
- the cockpit at `/app` and the landing page at `/` of your live URL.

Then fill in the Google Form linked in the email.

We score your agent on a separate hidden set of about 200 threads. We also compare your `results.json` with what we measure. Overfitting to the dev set will show up as a big gap, so report your numbers honestly.
