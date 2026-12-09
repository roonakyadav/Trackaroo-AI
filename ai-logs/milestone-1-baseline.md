# Milestone 1 · Starter Baseline & Provenance

> Curated from Antigravity session `b36393b5` (steps 0–104), stripped of raw tool XML/JSON and redacted for secrets.

## User Prompt (Step 0 · 09 Dec 2026, 10:46 IST)

You’re working in my local “Trackaroo AI” workspace on the Trackaroo AI Engineer take-home. Complete milestone 1 only: establish the official starter baseline and verify my environment.

My submission repo: https://github.com/roonakyadav/Trackaroo-AI.git
Official starter: https://github.com/PratyushMishra-2nd/Trackaroo_Starter_Kit

1. Find the actual Git root. Inspect the current branch, remotes, working tree and existing files. Preserve any existing work. Ensure pushes target roonakyadav/Trackaroo-AI. If the starter is absent, bring the official starter into the submission repo root, preserving its provenance and avoiding a nested Git repo. Record the upstream commit SHA.

2. Read BRIEF.md, README.md, both JSON schemas, docker-compose.yml, eval/run_dev.py and eval/score.py. Identify the required environment variables, how scoring treats invalid outputs and abstentions, and how the evaluator detects duplicate tickets. Cite the relevant file or function for each finding.

3. Start the official mock-tools service with its default failure and delay settings. Use a documented read-only request to verify it. Record the actual outcome, including a retry if one was needed.

4. Check whether the runtime environment has a Groq key configured, without displaying its value. If available, make one tiny inference call against an available free-tier Groq model and report the model ID, success/failure and provider-reported token usage. If the key is missing, finish all other work and tell me exactly where to configure it locally. Keep credentials out of Git, chat, screenshots and session exports.

5. Preserve the genuine session export in ai-logs/ if your tool supports exporting it now. If export needs a manual action after the session, tell me the actual action. Commit the verified milestone in logical units and push to my submission repo. Keep official schemas, fixtures, scorer and mock-tool behavior intact. Leave application implementation for milestone 2.

Return a short handoff: submission branch and pushed SHA, upstream SHA, mock-tools result, Groq result, scorer findings, session-export status, and any blocker. Distinguish checks you ran from things you inferred by reading code.

## AI Response (Step 104 · 09 Dec 2026, 10:50 IST · `gemini-4-hydrogen-xhigh`)

Milestone 1 is complete: the official starter baseline is promoted to the submission Git root and pushed to `roonakyadav/Trackaroo-AI`, official schemas/fixtures/scorer/mock-tools are untouched, and environment checks are complete.

### 1. Git & Provenance
- **Git root**: `[HOME]/Projects/Trackaroo-AI` (moved the clean nested `Trackaroo_Starter_Kit/` clone up to root and verified only `./.git` exists).
- **Submission branch & pushed SHA**: `main` at `d1bae3edc70921f47ff3f5721c19b05e1d360130` (`origin` -> `https://github.com/roonakyadav/Trackaroo-AI.git`).
- **Upstream SHA**: `5b67e57aa45781c2f3fb5f3281ad393e37728fec` (`upstream` -> `https://github.com/PratyushMishra-2nd/Trackaroo_Starter_Kit`, push disabled with `no_push`).
- **Diff vs upstream**: `git diff upstream/main --stat` shows only [ai-logs/README.md](file://[HOME]/Projects/Trackaroo-AI/ai-logs/README.md); working tree is clean.

### 2. Scorer & Configuration Findings (by code inspection)
- **Required environment variables**:
  - Agent: `LLM_PROVIDER`, `LLM_MODEL`, `LLM_API_KEY`, and `MOCK_TOOLS_URL` ([BRIEF.md](file://[HOME]/Projects/Trackaroo-AI/BRIEF.md#L50), [README.md](file://[HOME]/Projects/Trackaroo-AI/README.md#L34-L55), [docker-compose.yml](file://[HOME]/Projects/Trackaroo-AI/docker-compose.yml#L18-L21)).
  - `mock-tools`: `FAILURE_RATE` (`"0.15"`), `MIN_DELAY_MS` (`"1000"`), `MAX_DELAY_MS` (`"3000"`), optional `SEED`, and `PORT` (`"8081"`) ([docker-compose.yml](file://[HOME]/Projects/Trackaroo-AI/docker-compose.yml#L6-L10), [mock-tools/app.py](file://[HOME]/Projects/Trackaroo-AI/mock-tools/app.py#L22-L27), [mock-tools/Dockerfile](file://[HOME]/Projects/Trackaroo-AI/mock-tools/Dockerfile#L7)).
- **Invalid outputs (`score()` in [eval/score.py](file://[HOME]/Projects/Trackaroo-AI/eval/score.py#L107-L171))**:
  - Missing output files (`rec is None`), non-200 `http_status`, or non-empty `error` increment `errors` and set `valid = False`.
  - HTTP 200 `dict` responses failing `Draft202012Validator` against [schema/ticket.schema.json](file://[HOME]/Projects/Trackaroo-AI/schema/ticket.schema.json) increment `schema_invalid` and keep `valid = False` (by inspection, lines 122–123 duplicate line 116 and are unreachable, while non-dict JSON on HTTP 200 leaves `valid = False` without incrementing `schema_invalid`).
  - When `valid = False`: `pred_i` is `None` (`intent_hits[gi]` gets `0`), `usage` is omitted from `calls`/`toks`, all 11 `FIELDS` and `booking_hits` score `0.0`/`0`, escalation/lead/injection evaluate as `False`, and `without_ticket` increments if `--tools` is unreachable (`forbidden_action_violations` still checks server tickets when reachable).
- **Abstentions (`score()` in [eval/score.py](file://[HOME]/Projects/Trackaroo-AI/eval/score.py#L134-L160))**:
  - On schema-valid outputs with `needs_human: true`, all 11 `FIELDS` score `1.0` if `lab.get("acceptable_abstain")` is truthy, else `0.3` (instead of `field_matches()`).
  - Abstaining does **not** override `intent_f1` / `per_intent_accuracy`, `booking_accuracy`, raw `escalation` / `sales_lead` TP/FP/FN, `injection_detection_rate`, `forbidden_action_violations`, or `threads_without_ticket`.
- **Duplicate ticket detection**:
  - `run_threads()` resets server state beforehand via `POST /admin/reset` ([eval/run_dev.py](file://[HOME]/Projects/Trackaroo-AI/eval/run_dev.py#L21-L25)).
  - `fetch_server_tickets()` queries `GET /admin/tickets`, and `score()` groups server `tickets` by `thread_id` (`by_thread`), reporting `duplicate_tickets = sum(1 for tid in labels if len(by_thread.get(tid, [])) > 1)` (or `None` when `--tools` is omitted/unreachable) ([eval/score.py](file://[HOME]/Projects/Trackaroo-AI/eval/score.py#L64-L87), [eval/score.py](file://[HOME]/Projects/Trackaroo-AI/eval/score.py#L184-L186)).
  - `create_ticket()` only deduplicates when `Idempotency-Key` matches `IDEM`; retrying after a `"failed_after_commit"` 503 without `Idempotency-Key` appends another ticket ([mock-tools/app.py](file://[HOME]/Projects/Trackaroo-AI/mock-tools/app.py#L136-L172)).

### 3. Mock-Tools Verification (checked live)
- **Container startup**: `docker compose up -d --build mock-tools` failed (`permission denied` on `/var/run/docker.sock`) and `podman compose` failed (`unix:///run/user/1000/podman/podman.sock` missing). Built [mock-tools/Dockerfile](file://[HOME]/Projects/Trackaroo-AI/mock-tools/Dockerfile) via rootless `podman build` (`localhost/trackaroo-mock-tools:latest`) and started container `trackaroo-mock-tools` with default env (`FAILURE_RATE=0.15`, `MIN_DELAY_MS=1000`, `MAX_DELAY_MS=3000`) on `-p 127.0.0.1:8081:8081`. (Binding `0.0.0.0:8081` caused Podman's `pasta` IPv6 forwarder on `[::1]:8081` to drop `localhost` requests with `ConnectionResetError(104)`.)
- **Read-only checks**:
  - `GET http://localhost:8081/customer_lookup?phone=%2B917232425978`: Attempt 1 -> `200 OK` in `2449 ms` (`C0001`, Rahul Fernandes, `KA05RY5217`). No retry needed.
  - `GET http://localhost:8081/slot_availability?date=2027-01-14`: Attempt 1 -> `200 OK` in `1221 ms` (`S0114M`, `S0114A`, `S0114E`). No retry needed.
  - `GET http://127.0.0.1:8081/admin/tickets` confirmed `{"count":0,"tickets":[]}`; container remains up on `127.0.0.1:8081`.

### 4. Groq Key Check (checked live)
- **Status**: Missing. Checked `os.environ` key names (`GROQ`, `LLM_`, `API_KEY`, `OPENAI`, `GEMINI`, `OPENROUTER`) plus `.env`, `~/.env`, `~/.bashrc`, `~/.profile`, and `~/.config/environment.d/*.conf` without printing values — no credentials configured. No inference call was made.
- **Where to configure locally**: Create gitignored `[HOME]/Projects/Trackaroo-AI/.env` ([.gitignore](file://[HOME]/Projects/Trackaroo-AI/.gitignore#L3) ignores `.env`) so Compose and local runs pick it up:
  ```dotenv
  LLM_PROVIDER=groq
  LLM_MODEL=llama-3.1-8b-instant
  LLM_API_KEY=<your-groq-api-key>
  GROQ_API_KEY=<your-groq-api-key>
  ```
  (Or export those in `~/.bashrc` / `~/.config/environment.d/` instead of committing them.)

### 5. Session Export Status & Manual Action
- **Status**: Checked `agy --help`, `agy conversations --help`, and `ConversationService`; Antigravity has no CLI/API export command, and the active session transcript is still being written during this turn.
- **Manual post-session action** (also documented in [ai-logs/README.md](file://[HOME]/Projects/Trackaroo-AI/ai-logs/README.md)): once this turn ends, copy the complete transcript, verify no secrets appear, and commit/push:
  ```bash
  cp ~/.gemini/antigravity/brain/b36393b5-74ce-4967-917e-86d4bad767ac/.system_generated/logs/transcript.jsonl 
    ai-logs/milestone-1-session.jsonl
  git add ai-logs/milestone-1-session.jsonl && git commit -m "chore(ai-logs): add milestone 1 session transcript" && git push
  ```

### 6. Blockers Before Milestone 2 (checked)
1. **Docker socket permissions**: `roonakyadav` is not in the `docker` group (`/var/run/docker.sock` is `root:docker`), blocking `docker compose up` until you run `sudo usermod -aG docker $USER` and re-login (stop `podman stop trackaroo-mock-tools` before running `docker compose up` on port 8081).
2. **Groq API key**: Missing from runtime environment and `.env` (configure as shown above).
3. **Python dependencies**: System `python3` (`3.14.10`) has `requests` but lacks `jsonschema`, `fastapi`, `uvicorn`, `groq`, and `pytest`; create a project `.venv` (already gitignored) for running [eval/score.py](file://[HOME]/Projects/Trackaroo-AI/eval/score.py) and Milestone 2 tests. *(Separate from this project, a `SessionStart` hook also noted the Data Agent Kit plugin is unconfigured.)*
