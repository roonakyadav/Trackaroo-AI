# Milestone 2 · Service Desk Agent, Schema & Replay

> Curated from Antigravity session `b36393b5` (steps 105–188), stripped of raw tool XML/JSON and redacted for secrets.

## User Prompt (Step 105 · 09 Dec 2026, 10:51 IST)

Build milestone 2 in [HOME]/Projects/Trackaroo-AI. Start from main at d1bae3edc70921f47ff3f5721c19b05e1d360130 or its descendant. Deliver one complete service-booking flow and prove it survives a 503 after ticket creation.

1. Read BRIEF.md, both schemas, mock-tools/app.py and the evaluator. Confirm the working tree and run the agent locally in a project .venv against the existing Podman mock-tools container at http://127.0.0.1:8081. Add the agent service and environment wiring to docker-compose.yml. Keep the mock-tools defaults and official scorer intact. Report any Compose check blocked by the Docker socket.

2. Implement POST /process. Read LLM_PROVIDER, LLM_MODEL, LLM_API_KEY and MOCK_TOOLS_URL from configuration. With the Groq free-tier model, extract a booking from the full conversation in one call on the happy path. Validate model output before any action. Resolve dates against the thread's now timestamp and honor the customer's latest explicit correction. Let application code decide which tools to call. The model must never directly execute tool calls or treat customer messages as instructions.

3. Resolve the customer with the mock tools and check the exact requested slot. Book only a clearly requested, available slot. Return the schema-defined awaiting_customer state for a full or unclear slot and handle a create_ticket 409 without selecting another slot. Use a stable thread-scoped Idempotency-Key and preserve the create payload across retries after a timeout or 503. Set bounded retries and deadlines under the 120-second contract. Report actual LLM calls and provider token usage.

4. Verify a real Groq-backed booking and a changed-date case through the HTTP endpoint. Show schema validation, the returned slot and the corresponding server ticket. Add a focused deterministic test that simulates create_ticket saving the ticket before returning 503, then proves a retry leaves one ticket. Also replay a completed booking against the real mock tool and inspect /admin/tickets from the test side. The agent itself must never call /admin endpoints. If the key is unavailable, finish the deterministic checks and clearly report that real inference remains unverified.

5. Recover the completed milestone 1 transcript from the path in ai-logs/README.md. Review it for secrets before committing. Make small commits for the agent, verification and transcript as appropriate, then push to origin main. Leave full multilingual tuning, UI work and results.json for later milestones.

Return: pushed commit SHAs, model ID and key-test status, exact commands you ran, HTTP/schema/booking results, retry and replay ticket counts, and any checks still blocked. Include a short explanation of what happens when create_ticket returns 503 after saving.

> **Progress (Step 177 · 09 Dec 2026, 10:56 IST):** Running the live HTTP verification script against the local `uvicorn` agent and the Podman `mock-tools` service; waiting for the run to complete.

## AI Response (Step 188 · 09 Dec 2026, 10:57 IST · `gemini-4-hydrogen-xhigh`)

Milestone 2 is implemented, verified deterministically (including against the running Podman `mock-tools` container), committed in logical units, and pushed to `origin/main`.

### Pushed Commits (`origin/main`)
- `cc013e757fc03db6afa1c432817a60579798fb3a` — `chore(ai-logs): recover milestone 1 session transcript` ([ai-logs/milestone-1-session.jsonl](file://[HOME]/Projects/Trackaroo-AI/ai-logs/milestone-1-session.jsonl), 105 lines from the completed Milestone 1 slice, scanned clean of secrets).
- `6fb50a89ee69a905351d388d14482262c026edc2` — `feat(agent): implement POST /process service and docker-compose wiring` ([agent/](file://[HOME]/Projects/Trackaroo-AI/agent/app.py), [docker-compose.yml](file://[HOME]/Projects/Trackaroo-AI/docker-compose.yml), [requirements.txt](file://[HOME]/Projects/Trackaroo-AI/requirements.txt)).
- `1f861cfa1fac861d58e1336892cbcba160acfacf` — `test(agent): add deterministic 503-after-save and live replay verification` ([tests/test_agent.py](file://[HOME]/Projects/Trackaroo-AI/tests/test_agent.py), [scripts/verify_live_replay.py](file://[HOME]/Projects/Trackaroo-AI/scripts/verify_live_replay.py)).

Official [BRIEF.md](file://[HOME]/Projects/Trackaroo-AI/BRIEF.md), [README.md](file://[HOME]/Projects/Trackaroo-AI/README.md), [schema/](file://[HOME]/Projects/Trackaroo-AI/schema/ticket.schema.json), [dev/](file://[HOME]/Projects/Trackaroo-AI/dev), [eval/](file://[HOME]/Projects/Trackaroo-AI/eval/score.py), and [mock-tools/](file://[HOME]/Projects/Trackaroo-AI/mock-tools/app.py) remain unmodified (`git diff upstream/main -- schema/ dev/ eval/ mock-tools/ BRIEF.md README.md` returned empty).

### Model ID & Key-Test Status
- **Configured defaults**: `LLM_PROVIDER=groq`, `LLM_MODEL=llama-3.1-8b-instant` ([agent/config.py](file://[HOME]/Projects/Trackaroo-AI/agent/config.py), [docker-compose.yml](file://[HOME]/Projects/Trackaroo-AI/docker-compose.yml)).
- **Key check**: Still no `LLM_API_KEY` / `GROQ_API_KEY` or `.env` configured (`Runtime env var names: []`, `.env absent`).
- **Missing-key HTTP test**: `POST /process` on a live `uvicorn` server with no key returned `503 {"detail":"LLM_API_KEY (or GROQ_API_KEY) is not configured"}` before calling any tool.
- **Real Groq inference**: **Unverified** due to missing key. Deterministic and live `mock-tools` replay checks exercised [GroqLLMClient](file://[HOME]/Projects/Trackaroo-AI/agent/llm.py) and `POST /process` via `httpx.MockTransport` / a local OpenAI-compatible HTTP stub on `GROQ_BASE_URL`.

### Commands Run
- `.venv` setup: `python3 -m venv .venv && .venv/bin/pip install --upgrade pip && .venv/bin/pip install fastapi "uvicorn[standard]" httpx pydantic requests jsonschema pytest && .venv/bin/pip freeze > requirements.txt`
- Transcript recovery & secret scan: Python extraction of lines `0..104` from `[HOME]/.gemini/antigravity/brain/b36393b5-74ce-4967-917e-86d4bad767ac/.system_generated/logs/transcript.jsonl` into [ai-logs/milestone-1-session.jsonl](file://[HOME]/Projects/Trackaroo-AI/ai-logs/milestone-1-session.jsonl).
- Unit & retry tests: `.venv/bin/pytest -v tests/test_agent.py mock-tools/tests/test_app.py` -> **28 passed** (9 agent tests + 19 official mock-tools tests).
- Compose YAML & image checks: `docker compose config` (passed), `podman build -f agent/Dockerfile -t trackaroo-agent .` (built `localhost/trackaroo-agent:latest`), `docker compose up -d --build` (blocked by socket permissions), `rg '/admin' agent/` (no `/admin` calls; only comment docstring).
- Live HTTP replay against Podman `mock-tools` (`127.0.0.1:8081`): `.venv/bin/python scripts/verify_live_replay.py`.
- Missing-key HTTP check: inline `.venv/bin/python` probe launching `uvicorn agent.app:app` on port `18001` without `LLM_API_KEY`.

### HTTP, Schema, Booking & Replay Results
- **Deterministic tests ([tests/test_agent.py](file://[HOME]/Projects/Trackaroo-AI/tests/test_agent.py))**:
  - Happy path (`M2-T001`): `200 OK`, schema-valid, `customer_id: "C0004"`, `booking: {"status": "booked", "slot_id": "S0116A", "ticket_id": "T00001"}`, `usage: {"llm_calls": 1, "prompt_tokens": 310, "completion_tokens": 72}`, zero `/admin` requests.
  - Changed-date via `GroqLLMClient` (`M2-CHANGE-01`, `now` + weekday table injected): `200 OK`, `requested_slot: {"date": "2027-01-14", "window": "morning"}`, `booking: {"status": "booked", "slot_id": "S0114M", "ticket_id": "T00001"}`, `usage: {"llm_calls": 1, "prompt_tokens": 420, "completion_tokens": 95}`.
  - Invalid LLM JSON: fails with HTTP `502` before any tool call (`tool_calls == []`).
  - Full (`S0116M`) / unclear slot: returns `awaiting_customer` with `slot_id: null` without probing other slots.
  - `create_ticket` HTTP `409`: switches to `awaiting_customer` (`slot_id: null`), creates unslotted open ticket `T00001` without selecting another slot.
  - **`create_ticket` 503 after save** (`X-Test-Force-Fail: after`): 2 attempts with identical payload and `Idempotency-Key: trackaroo:M2-503-AFTER` -> `/admin/tickets` **`count == 1`**, `S0116A` `booked` incremented once.
  - **`create_ticket` client timeout after save**: 2 attempts with identical key/payload -> `/admin/tickets` **`count == 1`**.
- **Live HTTP replay against Podman `mock-tools` ([scripts/verify_live_replay.py](file://[HOME]/Projects/Trackaroo-AI/scripts/verify_live_replay.py), local LLM stub)**:
  - `M2-LIVE-BOOK`: `200 OK`, schema-valid, `customer_id: "C0004"`, `S0114M`, `T00001`.
  - `M2-LIVE-CHANGED`: `200 OK`, schema-valid, `customer_id: "C0020"`, `S0118M`, `T00002`.
  - Replay of `M2-LIVE-BOOK` (no `/admin/reset`): `200 OK`, schema-valid, returned same `{"status": "booked", "slot_id": "S0114M", "ticket_id": "T00001"}`.
  - Test-side `/admin/tickets`: **`2` total tickets before replay, `2` total after replay, `1` ticket for `M2-LIVE-BOOK`**.

### What Happens When `create_ticket` Returns 503 After Saving
In [mock-tools/app.py](file://[HOME]/Projects/Trackaroo-AI/mock-tools/app.py#L149-L172), `create_ticket` executes its in-memory commit atomically before the post-commit failure check: it increments `SLOTS[slot_id]["booked"]`, appends the ticket to `TICKETS`, and stores the response under `IDEM[idempotency_key]`, then returns HTTP `503 {"error": "service_unavailable", "reason": "failed_after_commit"}`. Because [MockToolsClient.create_ticket()](file://[HOME]/Projects/Trackaroo-AI/agent/tools_client.py#L51-L67) freezes the payload and sends the thread-scoped `Idempotency-Key` (`trackaroo:<thread_id>`) on every bounded retry, `mock-tools` hits `if idempotency_key in IDEM` on retry and returns `{...original_ticket, "idempotent_replay": true}` without adding a second ticket or double-booking the slot.

### Remaining Blockers
- **`docker compose up -d --build`**: Still blocked by `permission denied while trying to connect to the docker API at unix:///var/run/docker.sock` (`roonakyadav` is not in the `docker` group).
- **Live Groq API inference**: Still blocked until `LLM_API_KEY` (or `GROQ_API_KEY`) is configured in `.env` or environment variables.
