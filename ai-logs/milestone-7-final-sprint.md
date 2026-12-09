# Milestone 7 · Gemini Primary Takeover, Live Workbench & Final Sprint

**Session ID:** `89294370` (steps `0–568`, `2026-12-09T10:13:18Z–13:07:32Z`, `23` curated records)  
**Machine-readable log:** [`milestone-7-session.jsonl`](./milestone-7-session.jsonl)  
**Verified release baseline preserved (`results.json` & `agent/`):** [`4ddef62`](../../commit/4ddef62) (+ verified UI/docs commits on `main`; experimental Step 3 backend prompt kept unpromoted on branch `sprint/step3-sales-lead` `708f956`)

---

## 1. Gemini Primary & Local Live Workbench (`a81cfa9` → `db06d02` → `7741797` → `4ddef62`)

- **Evaluator-standard Gemini configuration:** Configured `Settings.from_env()` so `LLM_PROVIDER=gemini`, `LLM_MODEL=gemini-3.1-flash-lite`, `LLM_API_KEY`, and `MOCK_TOOLS_URL` work directly without provider-specific keys, while preserving `LLM_PROVIDER=groq` + optional Gemini fallback.
- **Simultaneous replay & container logging guards:** Added single-flight locking (`_IN_FLIGHT_THREADS`) in `agent/app.py`, verified schema validity, `503`-after-save retries, escalation preservation on inference failure (`D029`/`D058`), and stdout container logging (`7741797`).
- **Complete 60-thread measured benchmark (`4ddef62` / `results.json`):** Running clean-checkout containers with `--interval-s 8`, `FAILURE_RATE=0.15`, and `1000–3000 ms` delay scored `0.9548` intent F1, `0.9712` field accuracy, `1.0000` escalation recall (`9/9`), `1.0000` escalation precision, `1.3667` avg LLM calls, `1,933.7333` avg tokens, `12,782 ms` p50 latency, `59,751 ms` p95 latency, `60/60` served by `gemini-3.1-flash-lite`, `0` `429`s, `3` `503` retries, `19` timeout retries, `0` duplicates, and `0` forbidden actions.
- **Same-origin Live Thread Workbench (`4ddef62`):** Added `#workbench-dialog` on `/app/` supporting `thread.schema.json` validation, starter templates, file upload, live timer feedback, same-origin `POST /process`, and ticket + token telemetry cards while keeping public GitHub Pages demo routes static and zero-quota.

---

## 2. Final Sprint Verification (`sprint/final-polish` & `sprint/step3-sales-lead` from `4ddef62`)

1. **Grader path check:** Clean `git archive 4ddef62` checkout verified all 20 required files, `eval/run_dev.py --interval-s 8`, `docker compose config -q`, native `/var/run/docker.sock` permission block (`exit 1`), and Podman `LLM_*`-only smoke (`D001` -> `T00001`). Identified missing M7 session logs and curated [`milestone-7-session.jsonl`](./milestone-7-session.jsonl).
2. **Paired latency comparison & 60-thread verification (`Interactions` vs `generateContent`):**
   - On an alternating 10-thread paired sample (`D001, D004, D012, D013, D021, D029, D038, D046, D053, D058`), `generateContent` achieved `10/10` intents and `49,472 ms` p95 vs `Interactions` `9/10` and `85,419 ms` p95 (`D021` fell back after 5 retries).
   - Mandatory complete 60-thread verification (`eval/outputs/generate-content-eval/`) failed to beat `4ddef62`: `generateContent` encountered `113` `503` responses and `15` timeouts (`16/60` `fallback_needs_human` degradations), dropping `intent_f1` (`0.7388` vs `0.9548`), `field_accuracy` (`0.8038` vs `0.9712`), and `escalation_recall` (`0.8889` vs `1.0`), and worsening `p95` (`79,637 ms` vs `59,751 ms`). Reverted `agent/` cleanly back to `4ddef62`.
3. **Holdout generalization & `sales_lead` refinement (`sprint/step3-sales-lead` `708f956`):**
   - Manually labelled 12 fixed unseen practice threads (`D061, D063, D065, D068, D073, D077, D081, D084, D085, D086, D088, D094`) in local `eval/outputs/holdout_labels/` prior to running any predictions.
   - **Baseline `4ddef62` holdout (`holdout-baseline-v2`):** `intent_f1=0.8000`, `field_accuracy=0.8455`, `booking_accuracy=0.8333`, `escalation_recall/precision=1.0/1.0`, `lead_recall=0.50`, `lead_precision=0.50` (`D065`/`D088` hit upstream `503`/timeout fallbacks; `D084` relative-bought-Creta decoy falsely flagged `is_lead=true`; remaining 9/10 non-fallback threads were exact).
   - **Candidate `708f956` holdout (`holdout-step3`):** Narrow 1-line `sales_lead` rule requiring genuine buying interest raised all 12 holdout threads to `intent_f1=1.0000`, `field_accuracy=0.9621`, `booking_accuracy=1.0000`, `escalation_recall/precision=1.0/1.0`, **`lead_recall=1.0000`, `lead_precision=1.0000`**, `p95=46,593 ms`, `0` fallbacks (`D084` resolved without tuning on holdout; genuine `D073`/`D088` preserved; only difference was `D094` `inj:False!=True`).
   - **Dev sales-lead regression checks (`dev-sales-slice` + follow-up):** `D059` (angry competitor remark) and `D038` (Amaron battery price check) both resolved cleanly as `is_lead=False`, while all 6 tested positive leads (`D004`, `D015`, `D027`, `D032`, `D045`, `D053`) matched `100%` when served by Gemini.
   - **Why `708f956` was NOT promoted to `main`:** During the full 60-thread verification (`step3-sales-eval`), the AI Studio project hit its daily `500 RPD` cap on thread `D003` (`58` HTTP `429`s with `retry_after ~67,860–67,956 s`, yielding `58/60` `fallback_needs_human` and `0` dupes/`0` forbidden actions). Per the release gate ("Promote backend changes only with a complete matching `results.json`"), `708f956` stays on branch `sprint/step3-sales-lead` and `main` preserves `4ddef62`'s verified backend & `results.json`.
4. **Reviewer UX polish (`b4c7ffa`):**
   - Audited desktop (`1440x900`) and mobile (`390x844`) reviewer flows in headless Chromium.
   - Added scroll-into-view when clicking `Try "Tuesday nahi, Thursday kar do"`, prevented `2027-01-21` mid-date wrapping without clipping inside `.workbench-card`, compacted the mobile cockpit header (`182px` → `146px`), added a mobile `Next Step & Handover →` banner shortcut, and kept the mobile `#workbench-dialog` CTA visible with textarea scrolled to the top.
   - Verified with `npm run build`, `pytest -v` (`73 passed`), headless Chromium on FastAPI `/` and static `/Trackaroo-AI/` (`0` console errors, `0` horizontal overflow), and live Podman container `POST /process` (`WB-101` HTTP `200`, `10,670 ms`, `T00001`, slot `S0121A`, `1` call, `2,055` tokens).

---

## 3. Redaction & Hygiene Checks

- All home-directory paths (`[HOME]`) and `.env` / API tokens were stripped and checked (`0` matches across [`milestone-7-session.jsonl`](./milestone-7-session.jsonl) and all tracked repository files).
- Official `eval/`, `schema/`, `dev/`, and `mock-tools/` directories remain unmodified relative to `4ddef62`.

---

## 4. Fallback Escalation Investigation & Scoping (`fix/escalation-429-fallback`: `fd9fb2a` → `9559678`)

- **Reproduced misses (`D020`, `D030`, `D033`, `D051`):** Forced deterministic long HTTP `429` (`Retry-After: 3600`, `0` live LLM calls) across all `60` threads on `13a6066` against `mock-tools`, reproducing `0.5556` (`5/9`) recall and `1.0000` precision (`0` returned-vs-stored ticket `escalate` mismatches; `T00020`, `T00030`, `T00033`, `T00051` stored `escalate=False`).
- **Scoping review (`fd9fb2a` → `9559678`):** `fd9fb2a` modified [`escalation_reason`](../agent/routing.py), which also runs in `_process_thread_impl` during successful LLM inference (altering 5/100 threads under `model_reason="none"`). Replaced forward-only in `9559678` by keeping `escalation_reason` verbatim identical to `13a6066` and introducing [`fallback_escalation_reason`](../agent/routing.py) called strictly by `_conservative_fallback` in [`agent/service.py`](../agent/service.py).
- **Simulated outage verification (`9559678`, distinct from `4ddef62` live benchmark):**
  - Successful-path parity: `400/400` exact matches against `13a6066:agent/routing.py` (`D001`–`D100` x 4 `model_reason` values) and `60/60` exact replay parity across `gemini-primary-eval-v2` saved outputs (note: saved `eval/outputs` store post-routing `output` JSON rather than raw pre-routing `LLMExtraction` dumps).
  - Forced long-`429` 60-thread replay: `1.0000` recall (`9/9`), `1.0000` precision (`9/9`), `0` duplicates, `0` forbidden actions, `0` schema errors, `60/60` stored ticket `escalate` match.
  - Pytest suite: `101 passed` (covering English, Hindi Devanagari, and Hinglish paraphrases, ordinary frustration, negated threats, forwarded/quoted messages, and resolved updates).
