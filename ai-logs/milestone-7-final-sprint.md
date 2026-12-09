# Milestone 7 · Gemini Primary Takeover, Live Workbench & Final Sprint

**Session ID:** `89294370` (steps `0–475`, `2026-12-09T10:13:18Z–12:36:33Z`, `19` curated records)  
**Machine-readable log:** [`milestone-7-session.jsonl`](./milestone-7-session.jsonl)  
**Release baseline preserved:** [`4ddef62`](../../commit/4ddef62) -> verified UI/docs polish on top of `4ddef62` (`b4c7ffa` onward)

---

## 1. Gemini Primary & Local Live Workbench (`a81cfa9` → `db06d02` → `7741797` → `4ddef62`)

- **Evaluator-standard Gemini configuration:** Configured `Settings.from_env()` so `LLM_PROVIDER=gemini`, `LLM_MODEL=gemini-3.1-flash-lite`, `LLM_API_KEY`, and `MOCK_TOOLS_URL` work directly without provider-specific keys, while preserving `LLM_PROVIDER=groq` + optional Gemini fallback.
- **Simultaneous replay & container logging guards:** Added single-flight locking (`_IN_FLIGHT_THREADS`) in `agent/app.py`, verified schema validity, `503`-after-save retries, escalation preservation on inference failure (`D029`/`D058`), and stdout container logging (`7741797`).
- **Complete 60-thread measured benchmark (`4ddef62` / `results.json`):** Running clean-checkout containers with `--interval-s 8`, `FAILURE_RATE=0.15`, and `1000–3000 ms` delay scored `0.9548` intent F1, `0.9712` field accuracy, `1.0000` escalation recall (`9/9`), `1.0000` escalation precision, `1.3667` avg LLM calls, `1,933.7333` avg tokens, `12,782 ms` p50 latency, `59,751 ms` p95 latency, `60/60` served by `gemini-3.1-flash-lite`, `0` `429`s, `3` `503` retries, `19` timeout retries, `0` duplicates, and `0` forbidden actions.
- **Same-origin Live Thread Workbench (`4ddef62`):** Added `#workbench-dialog` on `/app/` supporting `thread.schema.json` validation, starter templates, file upload, live timer feedback, same-origin `POST /process`, and ticket + token telemetry cards while keeping public GitHub Pages demo routes static and zero-quota.

---

## 2. Final Sprint Verification (`sprint/final-polish` from `4ddef62`)

1. **Grader path check:** Clean `git archive 4ddef62` checkout verified all 20 required files, `eval/run_dev.py --interval-s 8`, `docker compose config -q`, native `/var/run/docker.sock` permission block (`exit 1`), and Podman `LLM_*`-only smoke (`D001` -> `T00001`). Identified missing M7 session logs and curated [`milestone-7-session.jsonl`](./milestone-7-session.jsonl).
2. **Paired latency comparison & 60-thread verification (`Interactions` vs `generateContent`):**
   - On an alternating 10-thread paired sample (`D001, D004, D012, D013, D021, D029, D038, D046, D053, D058`), `generateContent` achieved `10/10` intents and `49,472 ms` p95 vs `Interactions` `9/10` and `85,419 ms` p95 (`D021` fell back after 5 retries).
   - Mandatory complete 60-thread verification (`eval/outputs/generate-content-eval/`) failed to beat `4ddef62`: `generateContent` encountered `113` `503` responses and `15` timeouts (`16/60` `fallback_needs_human` degradations), dropping `intent_f1` (`0.7388` vs `0.9548`), `field_accuracy` (`0.8038` vs `0.9712`), and `escalation_recall` (`0.8889` vs `1.0`), and worsening `p95` (`79,637 ms` vs `59,751 ms`). Reverted `agent/` cleanly back to `4ddef62`.
3. **Holdout & `sales_lead` generalization status:**
   - Manually labelled 12 fixed unseen practice threads (`D061, D063, D065, D068, D073, D077, D081, D084, D085, D086, D088, D094`) in local `eval/outputs/holdout_labels/` prior to running predictions.
   - Blocked by an upstream `gemini-3.1-flash-lite` HTTP `503` high-demand outage starting ~`12:11 UTC` (`D061`–`D068` exhausted retries into `needs_human`; repeated direct probes at `12:30`–`12:44 UTC` returned `503 service_unavailable` / `ReadTimeout`). Kept `4ddef62` backend and `results.json` unchanged without promoting unmeasured prompt edits.
4. **Reviewer UX polish (`b4c7ffa`):**
   - Audited desktop (`1440x900`) and mobile (`390x844`) reviewer flows in headless Chromium.
   - Added scroll-into-view when clicking `Try "Tuesday nahi, Thursday kar do"`, kept `2027-01-21` intact without clipping inside `.workbench-card`, compacted the mobile cockpit header (`182px` → `146px`), added a mobile `Next Step & Handover →` banner shortcut, and kept the mobile `#workbench-dialog` CTA visible with textarea scrolled to the top.
   - Verified with `npm run build`, `pytest -v` (`73 passed`), headless Chromium on FastAPI `/` and static `/Trackaroo-AI/` (`0` console errors, `0` horizontal overflow), and live Podman container `POST /process` (`WB-101` HTTP `200`, UI telemetry rendered).

---

## 3. Redaction & Hygiene Checks

- All home-directory paths (`[HOME]`) and `.env` / API tokens were stripped and checked (`0` matches across [`milestone-7-session.jsonl`](./milestone-7-session.jsonl) and all tracked repository files).
- Official `eval/`, `schema/`, `dev/`, and `mock-tools/` directories remain unmodified relative to `4ddef62`.
