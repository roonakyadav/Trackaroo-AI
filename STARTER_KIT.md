# Trackaroo Round 2 Starter Kit Reference

Bayline was built on top of the official [Trackaroo Round 2 starter kit](https://github.com/PratyushMishra-2nd/Trackaroo_Starter_Kit) (upstream commit `5b67e57aa45781c2f3fb5f3281ad393e37728fec`).

To keep automated evaluation (`docker compose up`, `eval/run_dev.py`, `eval/score.py`, `schema/ticket.schema.json`) working out-of-the-box without changing path conventions, the starter-kit datasets, mock server, schemas, and assignment brief stay at their original repository root paths while documentation for the starter kit lives here separately from Bayline's product README.

See [BRIEF.md](BRIEF.md) for the full Round 2 assignment instructions and scoring rubric.

## Starter kit files (preserved at root)

| Path | Purpose |
| --- | --- |
| `BRIEF.md` | Original Round 2 assignment specification and scoring rubric |
| `schema/thread.schema.json` | Input schema for `POST /process` |
| `schema/ticket.schema.json` | Output JSON schema required from the agent |
| `dev/labelled/` | 60 labelled practice threads (`threads/`) and ground-truth labels (`labels/`) |
| `dev/unlabelled/threads/` | 40 unlabelled practice threads |
| `mock-tools/` | Simulated dealership tool server (`FAILURE_RATE=0.15`, `1000–3000 ms` delay) |
| `eval/run_dev.py`, `eval/score.py` | Official dev runner and scoring script |

## Mock tool endpoints (`MOCK_TOOLS_URL`)

Inside Docker Compose, `MOCK_TOOLS_URL` resolves to `http://mock-tools:8081` (standalone default `http://127.0.0.1:8081`):

| Call | Behavior |
| --- | --- |
| `GET /customer_lookup?phone=+91...` or `?reg_number=KA05RY5217` | Returns customer profile, vehicles, open job, pending payment, and insurance expiry (`404` if not found). |
| `GET /customer_lookup?name=rahul` | Returns `{"matches": [...]}` (up to 5 matches). |
| `GET /slot_availability?date=YYYY-MM-DD[&window=morning\|afternoon\|evening]` | Returns availability for a single slot or list of slots (`404` on Sundays `closed_sunday` or outside slot range `out_of_range`). |
| `POST /create_ticket` | Accepts `{thread_id, customer_id, intent, slot_id, summary, escalate}` and `Idempotency-Key`; returns `{ticket_id, slot_id, status}` or `409` if full. |

Every tool endpoint sleeps `1–3 s` and fails with HTTP `503` ~15% of the time (including post-commit failures on `POST /create_ticket` that require `Idempotency-Key` retries to prevent duplicate tickets). `/admin/reset` and `/admin/tickets` are test-only endpoints used by the evaluator (`eval/run_dev.py`, `eval/score.py`) and never called by the agent.

## Domain rules & contract

- **Dealership & clock:** Sharma Motors Service, Bengaluru. Every thread includes a `now` timestamp in January 2027; relative phrases (*kal*, *parso*, *next Saturday*) resolve against `thread.now`.
- **Service windows:** Monday–Saturday, `2027-01-12` through `2027-02-06` (`morning`, `afternoon`, `evening`). Sundays are closed.
- **No unrequested bookings:** Never book an unapproved slot; set `booking.status` to `awaiting_customer` if full or unclear.
- **Agent contract:** `POST /process` accepts one `thread.schema.json` body, returns one `ticket.schema.json` payload within `120 s`, reads `LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`, and `MOCK_TOOLS_URL` from the environment, uses free-tier models only, and logs honest `usage` (`llm_calls`, `prompt_tokens`, `completion_tokens`).
