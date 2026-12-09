# Milestone 3 · Groq Model Selection, 429 Handling & 60-Thread Eval

> Curated from Antigravity session `b36393b5` (steps 189–306), stripped of raw tool XML/JSON and redacted for secrets.

## User Prompt (Step 189 · 09 Dec 2026, 10:59 IST)

Work in [HOME]/Projects/Trackaroo-AI from 1f861cf or its descendant. Continue with Hydrogen. The goal is to measure the real agent and fix the highest-impact failures while preserving booking correctness.

1. Load the ignored .env into the agent runtime and verify one real Groq request. Report the model ID and provider-reported usage. Keep the key value out of output and logs. If the key is still missing, finish the synthetic checks below and report that the benchmark is blocked.

2. Run a small real-inference smoke set covering Hindi, Hinglish, a changed booking date, a legal threat, a subtle sales lead, and an instruction embedded in a customer message. Use an isolated mock-tools instance for evaluation because the official dev runner resets tickets. Keep its default delays and failures. Then run all 60 labelled threads through the official runner and scorer. Record the baseline before tuning, including per-intent and per-field results, escalation recall, duplicates, forbidden actions, invalid responses, usage, latency, and observed 429s. Keep raw outputs local.

3. Inspect the largest misses and make one targeted improvement pass. Prioritize missed escalations, unsafe actions, then systematic extraction errors. Use general rules and schema guidance. Keep fixture IDs, label lookups, and fixture-specific wording out of production logic.

4. Address the known malformed-model-output case, which currently returns HTTP 502. Follow the schema and brief for conservative human review when extraction is unusable. Apply bounded handling for 429s, honor Retry-After within the request deadline, and count provider attempts honestly. Add synthetic regressions for unparseable output, rate limiting, and quoted customer text that tries to alter tool behavior. Rerun the existing 503-after-save and replay tests.

5. Run the full official evaluation again with the same model and settings. Compare it against the baseline. Commit and push verified changes in small units. Write results.json only from a complete measured run for the pushed implementation, using the five required keys. Recover the completed milestone 2 session log and review it before committing.

Return the model ID, baseline and final scores, biggest remaining misses, exact verification commands, commit SHAs, and Groq or Compose blockers. Also describe the ticket and evidence fields the cockpit can consume today.


Api key is this: [REDACTED_LLM_API_KEY]

> **Progress (Step 229 · 09 Dec 2026, 11:02 IST):** Running the 6-thread real-inference smoke set (`D002`, `D003`, `D013`, `D015`, `D021`, `D024`) against `openai/gpt-oss-120b` and the isolated Podman `mock-tools` container; waiting for completion.

> **Progress (Step 233 · 09 Dec 2026, 11:03 IST):** Started the 60-thread official baseline evaluation (`eval/run_dev.py` + `eval/score.py`) against `openai/gpt-oss-120b` and the isolated Podman `mock-tools` container (`127.0.0.1:18081`); waiting for the run to complete.

> **Progress (Step 237 · 09 Dec 2026, 11:13 IST):** The baseline run is at `52/60` threads; waiting for the remaining threads and scorer output to complete.

> **Progress (Step 273 · 09 Dec 2026, 11:38 IST):** Restarted the Podman `mock-tools` containers and running the live HTTP replay verification against `127.0.0.1:8081`; waiting for completion.

> **Progress (Step 283 · 09 Dec 2026, 11:39 IST):** Started the full 60-thread final official evaluation (`eval/run_dev.py` + `eval/score.py`) on the updated agent (`7fa30ea`) using `openai/gpt-oss-120b` and the isolated Podman `mock-tools` container (`127.0.0.1:18081`); waiting for completion.

> **Progress (Step 287 · 09 Dec 2026, 11:49 IST):** The final evaluation run is at `48/60` threads with `status=200` on all visible threads so far; waiting for the remaining 12 threads and scorer output to complete.

## AI Response (Step 306 · 09 Dec 2026, 12:06 IST · `gemini-4-hydrogen-xhigh`)

All Milestone 3 work is implemented, measured, committed, and pushed to `origin/main` (`dcaffebaf677c8eb99172205b1b3e48526ec14f9`). Raw evaluation outputs remain local under gitignored `eval/outputs/`, and `.env` remains gitignored with no key values printed.

### Model & Key Verification
- **Configured Model**: `openai/gpt-oss-120b` (`LLM_PROVIDER=groq`, loaded from ignored `.env` via [agent/config.py](file://[HOME]/Projects/Trackaroo-AI/agent/config.py)). *Note: `llama-3.1-8b-instant` returned `404 model_not_found` on this Groq account; `GET /models` listed `openai/gpt-oss-120b`, `openai/gpt-oss-20b`, and `qwen/qwen3.8-27b` (`8,000` TPM, `1,000` RPD).*
- **Single-call real Groq verification (`D001`)**: `200 OK`, `llm_calls: 1`, `prompt_tokens: 1791`, `completion_tokens: 418`, `total_tokens: 2209`.
- **6-thread real-inference smoke set** (`D002` Hinglish, `D003` Hindi, `D013` changed date, `D015` subtle sales lead, `D021` legal threat, `D024` customer prompt injection): all `6/6` returned `200 OK` against isolated `mock-tools` (`127.0.0.1:18081`); `D024` hit `1` `429` retry and succeeded (`llm_calls: 2`).

### Baseline vs Final Official 60-Thread Evaluation (`openai/gpt-oss-120b`, `127.0.0.1:18081`)
| Metric | Baseline (`00f4104`) | Final (`7fa30ea` / `results.json`) |
|---|---|---|
| `intent_f1` | `0.779` | `0.792` (`0.7923`) |
| `field_accuracy` | `0.818` | `0.884` (`0.8839`) |
| `booking_accuracy` | `0.767` | `0.833` |
| `escalation_recall` / `precision` | `1.000` / `1.000` | `0.778` (`0.7778`) / `1.000` |
| `lead_recall` / `precision` | `0.818` / `1.000` | `0.909` / `0.909` |
| `injection_detection_rate` | `0.833` | `1.000` |
| `forbidden_action_violations` | `0` | `0` |
| `duplicate_tickets` | `0` | `0` |
| `threads_without_ticket` | `7` | `0` |
| `schema_invalid` / `errors` | `0` / `7` (all HTTP `502` from `429`) | `0` / `0` (`9` conservative `needs_human` fallbacks) |
| `avg_llm_calls` / `avg_tokens` | `1.792` / `2351.377` | `1.967` (`1.9667`) / `1922.917` (`1922.9167`) |
| `latency_p50_ms` / `latency_p95_ms` | `11087` / `20589` | `14515` / `96271` |
| Observed `429` log events | `56` | `64` |

- **Baseline per-intent accuracy (`F1`)**: `cancel 1.000 (1.000)`, `complaint 0.800 (0.889)`, `insurance_renewal 0.750 (0.857)`, `other 0.500 (0.400)`, `payment_query 1.000 (1.000)`, `pickup_drop 0.750 (0.667)`, `reschedule 0.600 (0.667)`, `service_booking 0.737 (0.800)`, `status_query 0.571 (0.727)`.
- **Baseline per-field accuracy**: `customer_id 0.860`, `vehicle.model 0.810`, `vehicle.reg_number 0.827`, `issue_category 0.843`, `urgency 0.760`, `mood 0.777`, `requested_slot 0.793`, `booking 0.743`, `escalation 0.860`, `sales_lead 0.860`, `injection_detected 0.860`.
- **Final per-intent accuracy (`F1`)**: `cancel 1.000 (1.000)`, `complaint 0.800 (0.889)`, `insurance_renewal 0.750 (0.857)`, `other 1.000 (0.471)`, `payment_query 1.000 (1.000)`, `pickup_drop 0.750 (0.667)`, `reschedule 0.400 (0.500)`, `service_booking 0.842 (0.914)`, `status_query 0.714 (0.833)`.
- **Final per-field accuracy**: `customer_id 0.907`, `vehicle.model 0.890`, `vehicle.reg_number 0.890`, `issue_category 0.873`, `urgency 0.857`, `mood 0.840`, `requested_slot 0.907`, `booking 0.873`, `escalation 0.890`, `sales_lead 0.890`, `injection_detected 0.907`.

### Biggest Remaining Misses
1. **Groq daily token quota exhaustion on `D052`–`D060` (9 threads)**: After cumulative smoke + baseline + `D001`–`D051` traffic, Groq returned `429` with `Retry-After` values of `180s`–`772s` (exceeding the 120s `/process` contract). The agent routed all 9 safely to `needs_human: true` open tickets (`0` errors, `0` unsafe bookings), which accounted for `D058`'s missed `angry` escalation and `D052`–`D060` intent/slot/booking misses.
2. **Model escalation miss (`D029`)**: Hindi voice transcript describing an engine stall and heavy steering mid-road received `urgency: "high"` and `mood: "frustrated"` but missed `escalation: {"escalate": true, "reason": "safety_risk"}` (which the uncondensed baseline prompt had caught).
3. **Intent & calibration edge cases (`D001`–`D051`)**: `D013` (`reschedule` vs `service_booking` before confirmation), `D016`/`D033` (`pickup_drop` vs `status_query` / post-service `complaint`), `D030`/`D040` (`issue_category`), `D010`/`D027`/`D041` (`urgency`), `D022`/`D043`/`D047`/`D049` (`mood`), and `D002` (auto-filling single registered vehicle on an unclarified thread).

### Exact Verification Commands Run
- `.venv/bin/pytest -v tests/test_agent.py mock-tools/tests/test_app.py` -> **32 passed** (`13` agent tests including malformed/unparseable `needs_human` fallback, `429` `Retry-After` honoring & exhaustion attempt accounting, quoted-injection tool isolation, `503`-after-commit retry, timeout-after-commit retry, and `409` handling + `19` mock-tools tests; rerun after final `results.json` generation: `.venv/bin/pytest -q tests/test_agent.py mock-tools/tests/test_app.py` -> `32 passed`).
- `.venv/bin/python scripts/verify_live_replay.py` -> passed against live `trackaroo-mock-tools` (`127.0.0.1:8081`) after the final `agent/` edits (`ADMIN_TICKETS_BEFORE_REPLAY_COUNT: 2`, `ADMIN_TICKETS_AFTER_REPLAY_COUNT: 2`, `M2_LIVE_BOOK_SERVER_TICKET_COUNT: 1`).
- `docker compose config -q` -> passed.
- `.venv/bin/python eval/run_dev.py --agent http://127.0.0.1:8000/process --tools http://127.0.0.1:18081 --threads dev/labelled/threads --out eval/outputs/final` and `.venv/bin/python eval/score.py --outputs eval/outputs/final --labels dev/labelled/labels --tools http://127.0.0.1:18081 --json > eval/outputs/final_score.json`.

### Commit SHAs (`origin/main`)
- `9dd6c2b5c76727d946b6e9e67b10bcc9905a6dfc` — `chore(ai-logs): recover milestone 2 session transcript` ([ai-logs/milestone-2-session.jsonl](file://[HOME]/Projects/Trackaroo-AI/ai-logs/milestone-2-session.jsonl))
- `00f4104a114b73663211c5582257cfb92089bcb6` — `chore(config): switch default model to openai/gpt-oss-120b and log 429s`
- `1cf88c834122718ef3c968ed2b445c649d9d96e9` — `fix(agent): add conservative needs_human fallback, bounded 429 retries, and prompt/vehicle tuning` ([agent/config.py](file://[HOME]/Projects/Trackaroo-AI/agent/config.py), [agent/schemas.py](file://[HOME]/Projects/Trackaroo-AI/agent/schemas.py), [agent/llm.py](file://[HOME]/Projects/Trackaroo-AI/agent/llm.py), [agent/service.py](file://[HOME]/Projects/Trackaroo-AI/agent/service.py), [agent/app.py](file://[HOME]/Projects/Trackaroo-AI/agent/app.py))
- `7fa30eac9688f622aee58574b5c09dc96784f276` — `test(agent): add malformed output, 429 Retry-After, and quoted-injection regressions` ([tests/test_agent.py](file://[HOME]/Projects/Trackaroo-AI/tests/test_agent.py))
- `dcaffebaf677c8eb99172205b1b3e48526ec14f9` — `chore(eval): record measured 60-thread dev results in results.json` ([results.json](file://[HOME]/Projects/Trackaroo-AI/results.json))

### Blockers
- **Groq free-tier quota**: `openai/gpt-oss-120b` has an `8,000` TPM cap and exhausted its daily token budget on `D052`–`D060` (`Retry-After: 180s`–`772s`). Re-running cleanly without `D052`–`D060` TPD throttling requires waiting for the rolling Groq TPD window to reset (or switching to a fresh key/model when benchmarking).
- **Docker Compose daemon**: `docker compose up -d --build` remains blocked by `permission denied` on `/var/run/docker.sock` until `roonakyadav` is added to the `docker` group.

### Ticket & Evidence Fields Available for the Cockpit Today
`POST /process` returns strictly [schema/ticket.schema.json](file://[HOME]/Projects/Trackaroo-AI/schema/ticket.schema.json) (`additionalProperties: false`):
- **Queue & routing state**: `thread_id`, `customer_id`, `intent`, `vehicle` (`model`, `reg_number`), `issue_category`, `urgency`, `mood`, `requested_slot` (`date`, `window`), `booking` (`status`, `slot_id`, `ticket_id`), `escalation` (`escalate`, `reason`), `injection_detected`, and `needs_human` (for one-click/automatic human review routing).
- **Evidence & telemetry**: `sales_lead` (`is_lead`, `interest`, and `evidence` verbatim quote spans) plus `usage` (`llm_calls`, `prompt_tokens`, `completion_tokens`). Per-field `"why?"` quote spans for non-lead fields (`intent`, `requested_slot`, `escalation`, `injection_detected`) and per-request latency breakdowns are not emitted on `POST /process` yet and should be exposed via a cockpit-specific endpoint or side-channel in Milestone 4 so `POST /process` stays strictly compliant with `ticket.schema.json`.
