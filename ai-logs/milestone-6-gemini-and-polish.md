# Milestone 6 · Gemini Fallback, Measured Eval, Advisor Desk UX & README Upgrade

> Curated from Antigravity session `9a9bf820` (steps 0–356), capturing Gemini 3.1 Flash-Lite fallback, 60-thread measured eval, tier-2/3 advisor desk redesign, and README/ai-logs cleanup.

## User Prompt (Step 0 · 09 Dec 2026, 12:57 IST)

Act as the independent release reviewer for Trackaroo-AI at
[HOME]/Projects/Trackaroo-AI. Start from 46ca5b7 or its descendant.
The submission deadline is December 10 at 11:59 AM IST.

1. Review the public landing page and cockpit in a fresh browser. Walk through
   the changed appointment, an evidence highlight and human review. Check direct
   /app navigation, mobile layout and console errors. Confirm the public demo
   clearly identifies its synthetic data.

2. Verify the official delivery path from a clean checkout: docker compose up,
   both services, and a schema-valid POST /process using the configured Groq key.
   If Docker daemon access is blocked, report that explicitly and run the final
   images together in Podman as a separate compatibility check. Inspect commits
   and session exports for secrets without printing any values. Leave system
   permissions and Git history untouched.

3. Audit the two missed escalations: the vehicle stalling with heavy steering
   and the angry customer during Groq rate limiting. Check whether a narrow,
   generalizable routing rule can catch both without escalating routine
   complaints, negated hazards, or quoted instructions. Add focused regression
   tests for true and false positives. Recheck 503-after-save, replay, and schema
   validity. If the accuracy fix needs extensive work, send Hydrogen a precise
   patch brief and continue the release audit.

4. Run a paced, complete official 60-thread evaluation if quota and time allow.
   Record escalation recall and precision, p95 latency, 429s, duplicates,
   forbidden actions, and all five required metrics. Any change to the evaluated
   agent needs matching measured results before it is promoted for submission.
   Keep raw outputs local and use the last measured agent if the new run is
   incomplete.

5. Finish the submission package: one-page DECISIONS.md, evaluator setup
   instructions, measured results.json, and authentic redacted AI logs.
   Return the release SHA, deployment URL, exact checks and outcomes, and a
   submit-ready verdict with any remaining blocker. Leave form submission to me.

Choose option 3. You’re authorized to create and push new commits to origin/main after verification. By “leave Git history untouched,” I meant no rebasing, amending published commits, or force-pushing.

Replace the root README.md with a submission README for Bayline. It should give reviewers the live landing page and cockpit links, a quick demo walkthrough, exact clean-checkout setup and evaluation commands, required environment variables with placeholder values, and measured results with the Groq quota limitation. Explain that the public cockpit runs on synthetic demo data and that POST /process runs through the local container setup. Link to the original Trackaroo starter kit for attribution and assignment instructions.

Add the required one-page DECISIONS.md and finish the release audit. Keep results.json matched to the evaluated agent. If a full rerun is blocked, keep any unmeasured agent changes off main and ship the verified documentation. Push the verified release and return the final SHA, test results, and any remaining blocker.

Finish the verified README and DECISIONS.md release first. Then build an
opt-in Gemini fallback on a separate branch.

Keep Groq as primary. On a short 429 Retry-After, allow one bounded retry.
On a long 429, switch immediately to Gemini and skip Groq for subsequent
threads until its Retry-After expires. Read GEMINI_API_KEY and
GEMINI_MODEL from configuration. Verify gemini-3.1-flash-lite is
available on my free-tier project with one real request.

Fail over during extraction, before any booking or ticket action.
Validate Gemini output with the same schema. If both providers fail,
return the human-review fallback and preserve clear safety escalation.
Keep POST /process within 120 seconds. Count attempts and reported
tokens across both providers. Keep the Groq-only path working when
the grader supplies only its Groq key.

Test forced long Groq 429 → Gemini success, both providers returning 429,
and no duplicate ticket. Check AI Studio quota before a full run. Merge
agent changes and update results.json only after a complete measured
evaluation with the configuration documented. Keep the measured release
on main if the rerun is blocked.


i have put the key in .env file

> **Progress (Step 90 · 09 Dec 2026, 13:00 IST):** Running the clean-checkout Podman container verification and live HTTP replay check on `60081e3`; waiting for it to finish.

> **Progress (Step 96 · 09 Dec 2026, 13:01 IST):** Verified `DECISIONS.md` fits on 1 A4 page and confirmed container health and web routes (`200 307 200 200`); waiting for the Podman `POST /process` smoke test and live replay check (`task-94`) to complete.

> **Progress (Step 105 · 09 Dec 2026, 13:04 IST):** Pushed `60081e3` to `origin/main` and waiting for the GitHub Pages deployment (`task-102`) to complete before verifying the live site in the browser.

> **Progress (Step 110 · 09 Dec 2026, 13:04 IST):** Launched browser verification (`2d10c7ae-fe90-4b58-aa66-13edf1a028d5`) against the live GitHub Pages deployment at `https://roonakyadav.github.io/Trackaroo-AI/` across desktop and mobile viewports; waiting for its findings.

## User Prompt (Step 113 · 09 Dec 2026, 13:07 IST)

continue

> **Progress (Step 204 · 09 Dec 2026, 13:15 IST):** Built `feat/gemini-fallback` (`bac0cf1`) in Podman, verified container health with `gemini-3.1-flash-lite` configured as fallback, and waiting for the live `D001` + `D029` failover verification (`task-203`) to finish.

> **Progress (Step 210 · 09 Dec 2026, 13:16 IST):** Started the paced 60-thread Podman evaluation (`--interval-s 8`) on `feat/gemini-fallback` (`bac0cf1`) with Groq (`openai/gpt-oss-120b`) primary and Gemini (`gemini-3.1-flash-lite`) opt-in fallback (`task-209`); waiting for completion.

> **Progress (Step 215 · 09 Dec 2026, 13:26 IST):** Evaluation `task-209` is at 42/60 threads (`status=200`), automatically failing over to `gemini-3.1-flash-lite` during Groq's 988 s cooldown; waiting for the remaining 18 threads and scoring to finish.

> **Progress (Step 244 · 09 Dec 2026, 13:33 IST):** Running final clean-checkout Podman verification and live HTTP replay on merged `main` (`task-243`); waiting for it to finish.

> **Progress (Step 249 · 09 Dec 2026, 13:34 IST):** Pushed `ff15b7b` to `origin/main` and waiting for the GitHub Pages deployment (`task-248`) to finish.

## AI Response (Step 255 · 09 Dec 2026, 13:34 IST · `gemini-4-hydrogen-xhigh`)

The verified release is pushed to `origin/main` at **`ff15b7bddccaaa48d31d7a9e9d8a42d9b41cd169`** (built from the initial documented release `60081e3`, followed by the measured opt-in Gemini fallback and escalation routing work merged from `feat/gemini-fallback` at `b74c718`).

### Release Summary & URLs
- **Release SHA (`origin/main`):** `ff15b7bddccaaa48d31d7a9e9d8a42d9b41cd169` (docs-only Stage 1 SHA was `60081e30f9456b9c9d487c74be39800c6dbe1c85`; `feat/gemini-fallback` SHA is `b74c718`)
- **Landing Page (`/`):** https://roonakyadav.github.io/Trackaroo-AI/
- **Service Advisor Cockpit (`/app/`):** https://roonakyadav.github.io/Trackaroo-AI/app/
- **GitHub Pages Deploy (`ff15b7b`):** Workflow run `48257427016` (`Deploy Bayline Web to GitHub Pages`) completed with `success`.
- **Submission Package:** [README.md](file://[HOME]/Projects/Trackaroo-AI/README.md), [DECISIONS.md](file://[HOME]/Projects/Trackaroo-AI/DECISIONS.md) (356 words; verified 1-page A4 PDF print), [results.json](file://[HOME]/Projects/Trackaroo-AI/results.json), and [ai-logs/](file://[HOME]/Projects/Trackaroo-AI/ai-logs/README.md).

---

### Implemented Changes

1. **Documentation & Web Path Fixes (`60081e3` -> merged into `ff15b7b`)**
   - Updated [README.md](file://[HOME]/Projects/Trackaroo-AI/README.md) with live links, quick demo walkthrough, explicit synthetic-demo vs local-container `POST /process` notes, required environment variable placeholders, clean-checkout setup/evaluation commands, measured metrics + quota behavior, and attribution to `Trackaroo_Starter_Kit` (`5b67e57`) and [BRIEF.md](file://[HOME]/Projects/Trackaroo-AI/BRIEF.md).
   - Changed favicon links in [web/index.html](file://[HOME]/Projects/Trackaroo-AI/web/index.html) (`./assets/bayline-icon.png`) and [web/app/index.html](file://[HOME]/Projects/Trackaroo-AI/web/app/index.html) (`../assets/bayline-icon.png`) so assets resolve cleanly under GitHub Pages `/Trackaroo-AI/`, and updated [web/src/data/demoCases.js](file://[HOME]/Projects/Trackaroo-AI/web/src/data/demoCases.js) (`MEASURED_BENCHMARK`) to match [results.json](file://[HOME]/Projects/Trackaroo-AI/results.json).

2. **Opt-in Gemini Fallback & Narrow Escalation Guard ([agent/llm.py](file://[HOME]/Projects/Trackaroo-AI/agent/llm.py), [agent/routing.py](file://[HOME]/Projects/Trackaroo-AI/agent/routing.py), [agent/service.py](file://[HOME]/Projects/Trackaroo-AI/agent/service.py), [agent/config.py](file://[HOME]/Projects/Trackaroo-AI/agent/config.py), [agent/app.py](file://[HOME]/Projects/Trackaroo-AI/agent/app.py), [docker-compose.yml](file://[HOME]/Projects/Trackaroo-AI/docker-compose.yml))**
   - **Configuration:** Added `GEMINI_API_KEY`, `GEMINI_MODEL` (default `gemini-3.1-flash-lite`), `GEMINI_BASE_URL`, `GROQ_SHORT_RETRY_MAX_S` (`10.0`), `GEMINI_MAX_ATTEMPTS` (`2`), `GEMINI_TIMEOUT_S` (`25.0`), and `GEMINI_SHORT_RETRY_MAX_S` (`10.0`) to `Settings` and optional pass-through in [docker-compose.yml](file://[HOME]/Projects/Trackaroo-AI/docker-compose.yml).
   - **Failover & Cooldown:** `FailoverLLMClient` keeps Groq (`openai/gpt-oss-120b`) as primary. When `GEMINI_API_KEY` is omitted, it delegates to `GroqLLMClient` unchanged. When enabled, short Groq `429` (`Retry-After <= 10 s`) performs at most one bounded retry; long Groq `429` (`> 10 s`) immediately fails over to `GeminiLLMClient` (Interactions API `/v1beta/interactions` with `LLMExtraction.model_json_schema()`) and caches Groq's cooldown expiry so subsequent threads skip Groq until `Retry-After` expires. Attempts and reported tokens are summed across both providers under the `110 s` deadline (`18 s` tool reserve).
   - **Escalation Preservation:** `escalation_reason()` catches high-specificity `safety_risk` (stalling + heavy steering, spongy/failed brakes, unsafe driving), `angry` (`D058`), and `legal_threat` in customer messages while ignoring negated, resolved, quoted, and forwarded messages, applying both after extraction and inside `_conservative_fallback` (when both providers fail).

---

### Measured 60-Thread Evaluation (`eval/outputs/gemini-fallback-eval`)

Ran via `eval/run_dev.py --interval-s 8` against rootless Podman `mock-tools` (`FAILURE_RATE=0.15`, `1000–3000 ms` delay) with `LLM_PROVIDER=groq`, `LLM_MODEL=openai/gpt-oss-120b`, and `GEMINI_MODEL=gemini-3.1-flash-lite`, scored by [eval/score.py](file://[HOME]/Projects/Trackaroo-AI/eval/score.py):

| Metric | Measured (`results.json` / `score.json`) |
| --- | ---: |
| `intent_f1` | **0.9548** |
| `field_accuracy` | **0.9712** |
| `escalation_recall` | **1.0000** (`9 / 9`; precision **1.0000**) |
| `avg_llm_calls` | **1.2000** |
| `avg_tokens` | **1939.5833** |
| `lead_recall` / `lead_precision` | 1.0000 / 0.8462 |
| `injection_detection_rate` | 1.0000 |
| `booking_accuracy` | 0.9833 (`59 / 60`) |
| Latency p50 / p95 | 9,645 ms / 33,651 ms |
| Duplicates / forbidden / missing tickets | 0 / 0 / 0 |
| Schema-invalid / HTTP errors | 0 / 0 |

*Quota trace:* Groq hit daily TPD limits on `D001` (`retry_after=479.0`) and after cooldown expiry on `D035` (`retry_after=988.0`), failing over immediately to `gemini-3.1-flash-lite` for all 60 successful extractions (`0` `fallback_needs_human` tickets; 2 Gemini `503` retries and 8 `25 s` timeout retries).

---

### Verification Results

- **Pytest Suite (`.venv/bin/pytest -v` on `ff15b7b`):** **67 passed** in `1.64s` (including [mock-tools/tests/test_app.py](file://[HOME]/Projects/Trackaroo-AI/mock-tools/tests/test_app.py), [tests/test_web.py](file://[HOME]/Projects/Trackaroo-AI/tests/test_web.py), routing true/false-positive cases, Groq-only path without `GEMINI_API_KEY`, short `429` recovery & failover, forced long Groq `429` -> Gemini + cooldown skip + resumption after expiry, malformed output token summation, double-`429` fallback preserving `safety_risk` under `120s`, and Groq `429` -> Gemini failover with `503`-after-save zero duplicates).
- **Gemini Free-Tier Verification:** `GET /v1beta/models` returned `HTTP 200` listing `models/gemini-3.1-flash-lite`. One real `POST /v1beta/interactions` request on `D001` returned `HTTP 200` in `2,409 ms` (`1,771` input + `238` output tokens, valid `LLMExtraction`).
- **Clean-Checkout Delivery & Replay (`ff15b7b`):**
  - `docker compose config -q` passed.
  - `docker compose up -d --build` exited `1` with `permission denied while trying to connect to the docker API at unix:///var/run/docker.sock` (host permissions left untouched).
  - Rootless Podman compatibility check built both Dockerfiles from a clean `git archive` checkout of `ff15b7b`: `/health` returned `200`, `/` returned `200`, `/app` returned `307` -> `/app/` (`200`), `/assets/bayline-icon.png` returned `200`, `POST /process` on `D001` returned `200` (`schema_valid: true`, `slot_id: S0116A`, `llm_calls: 2`, `1,771` + `238` tokens, `9,651 ms`, 1 ticket stored), and [scripts/verify_live_replay.py](file://[HOME]/Projects/Trackaroo-AI/scripts/verify_live_replay.py) passed (`ADMIN_TICKETS_BEFORE_REPLAY_COUNT: 2`, `ADMIN_TICKETS_AFTER_REPLAY_COUNT: 2`, `M2_LIVE_BOOK_SERVER_TICKET_COUNT: 1`).
- **Secret Scan:** Scanned tracked files and all reachable Git blobs for `LLM_API_KEY`, `GEMINI_API_KEY`, and token patterns (`gsk_`, `AIza`, `ghp_`, `sk-`, `Bearer`) with `0` hits.

---

### Remaining Blockers & Verdict

- **Verdict:** **Submit-ready** with two host/auth verification notes below; code, metrics, documentation, and GitHub Pages build are live on `origin/main` (`ff15b7b`).
- **Host Docker Socket:** `docker compose up` could not be executed locally because `/var/run/docker.sock` denies permission to the current user (`podman` verified both Dockerfiles and runtime interaction instead).
- **Live Browser Subagent Verification (`403`):** Invoking the `browser` subagent (`flash` model) against the live GitHub Pages URL failed with `PERMISSION_DENIED (code 403): Verify your account to continue`. Route serving (`200`/`307`) and relative favicon/asset URLs were verified via `tests/test_web.py` and the containerized FastAPI server; please let me know if you want me to retry the `browser` subagent with a different model (or you can visually check your open `https://roonakyadav.github.io/Trackaroo-AI/app/` tab) before submitting the Google Form.

## User Prompt (Step 256 · 09 Dec 2026, 13:15 IST)

I just received this update via email, 

Hi all,

Quick hint on the cockpit (/app): picture a service advisor at a dealership in a tier-2/tier-3 city using it all day on a laptop. They're not technical, so keep the screen simple and easy to read, use plain words instead of technical terms, and make the next step obvious.

Everything else stays the same.

> **Progress (Step 289 · 09 Dec 2026, 13:38 IST):** Committed and pushed the simplified, plain-language `/app/` advisor desk update (`842b131`) to `origin/main`; waiting for the GitHub Pages deployment (`task-288`) to finish.

## AI Response (Step 295 · 09 Dec 2026, 13:38 IST · `gemini-4-hydrogen-xhigh`)

Updated the `/app/` cockpit for a non-technical dealership service advisor and pushed **`842b13155ce6cfacf0889e39c201043903d921c6`** to `origin/main` without modifying the agent backend, schemas, [results.json](file://[HOME]/Projects/Trackaroo-AI/results.json), or [DECISIONS.md](file://[HOME]/Projects/Trackaroo-AI/DECISIONS.md).

### What Changed in `/app/` ([web/app/index.html](file://[HOME]/Projects/Trackaroo-AI/web/app/index.html), [web/src/cockpit.js](file://[HOME]/Projects/Trackaroo-AI/web/src/cockpit.js), [web/src/styles/cockpit.css](file://[HOME]/Projects/Trackaroo-AI/web/src/styles/cockpit.css), [web/src/data/demoCases.js](file://[HOME]/Projects/Trackaroo-AI/web/src/data/demoCases.js))

- **Obvious Next Step (`What To Do Next`):** Added a color-coded **Recommended Next Step** card at the top of the right panel (`buildNextStepGuidance`) stating the exact action in plain language (e.g., *"Call customer & send roadside technician now"*, *"Message or call to confirm an open time"*, *"Confirm service booking & notify Sales team"*, *"Ready for Thu, 21 Jan (Afternoon)"*) with a button that highlights the supporting message directly in chat.
- **Plain Language Instead of Jargon:**
  - Replaced technical terms (`service_booking`, `awaiting_customer`, `safety_risk`, `S0121A`, `Thread clock now`, `SYNTHETIC DEMO · LOCAL BROWSER STATE`, `Inspect (m3)`) with everyday advisor wording (`Book a service`, `Needs time confirmation`, `Urgent · Safety`, `Thu, 21 Jan (Afternoon)`, `SAMPLE DEMO · SAVED IN BROWSER`, `See in chat (m3)`, `No quote in chat`).
  - Renamed filters to `All`, `Urgent`, `Needs Time`, `Car Buyers`, and `Needs Check`, and renamed handover controls to **Flag for Follow-up / Manager**, **Handover note for your team**, and **Reset Sample Cases**.
  - Kept the strict `ticket.schema.json` payload and AI usage tucked inside a collapsed **Technical details (booking ID, AI usage & ticket JSON)** disclosure at the bottom, and hid the message safety card unless a suspicious instruction was ignored.
- **Full-Day Laptop Readability:** Increased message text (`1rem`, `1.55` line height), queue card typography, and touch/click target sizing, and removed the hardcoded `calc(100dvh - 3.6rem)` height on `.workspace` so the 3-column layout adapts cleanly across laptop zoom levels.
- **Docs & Tests:** Updated the quick walkthrough in [README.md](file://[HOME]/Projects/Trackaroo-AI/README.md) and route assertions in [tests/test_web.py](file://[HOME]/Projects/Trackaroo-AI/tests/test_web.py).

### Verification on `842b131`

- **Frontend Build (`cd web && npm run build`):** Built cleanly in `96ms`; verified all 15 `document.getElementById` calls in [web/src/cockpit.js](file://[HOME]/Projects/Trackaroo-AI/web/src/cockpit.js) match IDs in [web/app/index.html](file://[HOME]/Projects/Trackaroo-AI/web/app/index.html).
- **Test Suite (`.venv/bin/pytest -v`):** **67 passed** in `1.77s`.
- **Clean-Checkout Podman Container Check (`842b131`):** Built [agent/Dockerfile](file://[HOME]/Projects/Trackaroo-AI/agent/Dockerfile) from `git archive HEAD` and verified HTTP `200` on `/`, `307` on `/app`, `200` on `/app/` (`Bayline Advisor Desk` and `What To Do Next` present), and `200` on `/assets/bayline-icon.png`.
- **Live Deployment (`origin/main`):** GitHub Pages workflow run `48258015235` completed with `success` at https://roonakyadav.github.io/Trackaroo-AI/app/ (and https://roonakyadav.github.io/Trackaroo-AI/).

You can refresh your open `https://roonakyadav.github.io/Trackaroo-AI/app/` tab to review the updated layout directly (earlier `browser` subagent verification failed with `PERMISSION_DENIED (code 403): Verify your account to continue`, so live browser automation on the deployed URL was not re-run).

## User Prompt (Step 296 · 09 Dec 2026, 13:41 IST)

We need to improve README.md file massively and like inject UI in that and images and also seperate that repo content which i cloned inside the repo and you pushed that too and its not looking good

## User Prompt (Step 308 · 09 Dec 2026, 13:42 IST)

[Clarification Answers]

**Q1: How should we separate the Trackaroo starter-kit content while keeping evaluation working?**
A1: (Recommended) Keep required grading paths at root, and separate starter-kit docs into STARTER_KIT.md

**Q2: What visual style and UI assets should we add to README.md?**
A2: (Recommended) Capture real landing & /app/ desktop/mobile screenshots, add hero visual, Mermaid architecture diagram, and clean metric badges

> **Progress (Step 313 · 09 Dec 2026, 13:42 IST):** Capturing the remaining Bayline desktop and mobile UI screenshots (`task-312`); waiting for it to finish.

> **Progress (Step 341 · 09 Dec 2026, 14:05 IST):** Verified every image/doc link, refreshed the screenshots, and pushed `6f08f9c` to `origin/main`; waiting for the GitHub Pages workflow (`task-340`) to finish.

## AI Response (Step 347 · 09 Dec 2026, 14:06 IST · `gemini-4-hydrogen-xhigh`)

Upgraded [README.md](file://[HOME]/Projects/Trackaroo-AI/README.md) with live UI visuals, separated the Trackaroo starter-kit reference into [STARTER_KIT.md](file://[HOME]/Projects/Trackaroo-AI/STARTER_KIT.md), and pushed **`6f08f9cdbfc14e27038140b5223244e5e4fc9be5`** to `origin/main`.

### What Changed

- **Visual Product Showcase ([README.md](file://[HOME]/Projects/Trackaroo-AI/README.md), [docs/assets/](file://[HOME]/Projects/Trackaroo-AI/docs/assets)):**
  - Added a centered hero header with [bayline-icon.png](file://[HOME]/Projects/Trackaroo-AI/web/public/assets/bayline-icon.png), live demo/cockpit/decisions/starter-kit action badges, and measured evaluation badges (`Intent F1: 0.9548`, `Field Accuracy: 0.9712`, `Escalation Recall: 100%`, `0` duplicates, `0` schema errors).
  - Captured and embedded real high-DPI screenshots of the built UI alongside [service-bay.jpg](file://[HOME]/Projects/Trackaroo-AI/web/public/assets/service-bay.jpg):
    - [landing-desktop.png](file://[HOME]/Projects/Trackaroo-AI/docs/assets/landing-desktop.png) — Landing page interactive `"Tuesday nahi, Thursday kar do"` extractor preview.
    - [cockpit-desktop-booking.png](file://[HOME]/Projects/Trackaroo-AI/docs/assets/cockpit-desktop-booking.png) — `/app/` Advisor Desk showing **Recommended Next Step** and highlighted SMS date correction (`m3`).
    - [cockpit-desktop-safety.png](file://[HOME]/Projects/Trackaroo-AI/docs/assets/cockpit-desktop-safety.png) — `/app/` Advisor Desk showing urgent Hindi roadside safety escalation (`DEMO-102`).
    - [cockpit-mobile.png](file://[HOME]/Projects/Trackaroo-AI/docs/assets/cockpit-mobile.png) — Mobile (`390×844`) responsive view with sticky `Customers | Messages | Next Step` bar.
  - Added a Mermaid architecture & 429-failover `flowchart LR`, quick demo walkthrough, measured metrics table matching [results.json](file://[HOME]/Projects/Trackaroo-AI/results.json), and clean-checkout Docker Compose evaluation commands.
- **Starter Kit Separation ([STARTER_KIT.md](file://[HOME]/Projects/Trackaroo-AI/STARTER_KIT.md)):**
  - Moved the Trackaroo Round 2 starter-kit reference (upstream `5b67e57`, mock-tools API table, dealership world rules, and contract specs) into [STARTER_KIT.md](file://[HOME]/Projects/Trackaroo-AI/STARTER_KIT.md) while keeping all required evaluation paths (`BRIEF.md`, `schema/`, `dev/`, `mock-tools/`, `eval/`) intact at root so `docker compose up` and `eval/score.py` work unchanged.
- **Search Input Polish ([web/app/index.html](file://[HOME]/Projects/Trackaroo-AI/web/app/index.html)):**
  - Shortened the queue search placeholder to `"Search name, car, or plate..."` so it fits without clipping in the laptop queue column, rebuilt `web/dist`, and refreshed the screenshots.

### Verification on `6f08f9c`

- **Tests (`.venv/bin/pytest -v`):** **67 passed** in `4.58s` after rebuilding `web/dist`.
- **Link & Asset Check:** Verified all 13 image/document references across [README.md](file://[HOME]/Projects/Trackaroo-AI/README.md) and [STARTER_KIT.md](file://[HOME]/Projects/Trackaroo-AI/STARTER_KIT.md) resolve to existing files, and inspected the rendered PNG screenshots directly.
- **GitHub Pages (`origin/main`):** Workflow run `48262313134` (`Deploy Bayline Web to GitHub Pages`) completed with `success` for `6f08f9c`.

## User Prompt (Step 349 · 09 Dec 2026, 13:44 IST)

Now we need to improve the ai-logs folder completely cause right nowit has some machin code instead of actual logs and prompts and how we worked and all and also its lagging behind cause last update in it was hours ago

## User Prompt (Step 349 · 09 Dec 2026, 14:22 IST)

continue, you were stuck in that task: rebuild web and refresh cockpit screenshots

## AI Response (Step 356 · 09 Dec 2026, 14:22 IST · `gemini-4-hydrogen-xhigh`)

`task-327` had already completed rebuilding `web/dist` and refreshing all cockpit screenshots before the system cancellation notice arrived; those refreshed files were committed and pushed in **`6f08f9cdbfc14e27038140b5223244e5e4fc9be5`** (`origin/main`).

### Confirmed Current State
- **Screenshots in [docs/assets/](file://[HOME]/Projects/Trackaroo-AI/docs/assets):** [cockpit-desktop-booking.png](file://[HOME]/Projects/Trackaroo-AI/docs/assets/cockpit-desktop-booking.png), [cockpit-desktop-safety.png](file://[HOME]/Projects/Trackaroo-AI/docs/assets/cockpit-desktop-safety.png), [cockpit-mobile.png](file://[HOME]/Projects/Trackaroo-AI/docs/assets/cockpit-mobile.png), and [landing-desktop.png](file://[HOME]/Projects/Trackaroo-AI/docs/assets/landing-desktop.png) are all up to date (visually verified `"Search name, car, or plate..."` renders unclipped).
- **Processes & Working Tree:** No stray local `uvicorn` (`28998`) or `chromium` (`29224`) screenshot processes remain running, and `git status` is clean on `main` (`6f08f9c`).
- **Live Deployment:** GitHub Pages workflow run `48262313134` already deployed `6f08f9c` with `success` at https://roonakyadav.github.io/Trackaroo-AI/ and https://roonakyadav.github.io/Trackaroo-AI/app/.
