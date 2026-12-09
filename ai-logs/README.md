# AI Collaboration & Session Logs

Authentic, human-readable logs of every prompt, clarification Q&A, progress update, and engineering decision behind the **Bayline** submission (replaces earlier raw JSONL machine/tool dumps with curated Markdown transcripts and clean conversational JSONL exports across all seven build stages).

The service desk starter kit originated from [PratyushMishra-2nd/Trackaroo_Starter_Kit](https://github.com/PratyushMishra-2nd/Trackaroo_Starter_Kit) at `5b67e57aa45781c2f3fb5f3281ad393e37728fec`.

## Session Index (Dec 9, 2026)

| Stage | Readable Log | Clean JSONL Export | Source Range & Window (IST) | Focus & Outcome |
| --- | --- | --- | --- | --- |
| **M1 · Baseline** | [`milestone-1-baseline.md`](./milestone-1-baseline.md) | [`milestone-1-session.jsonl`](./milestone-1-session.jsonl) | `b36393b5` steps `0–104` (`10:46–10:50`, `2` records) | Repo provenance, schema & scorer review, Podman `mock-tools` verification |
| **M2 · Agent Core** | [`milestone-2-agent.md`](./milestone-2-agent.md) | [`milestone-2-session.jsonl`](./milestone-2-session.jsonl) | `b36393b5` steps `105–188` (`10:51–10:57`, `3` records) | FastAPI `POST /process`, `docker-compose.yml`, idempotent `503`-after-save & replay tests |
| **M3 · Eval & 429** | [`milestone-3-eval.md`](./milestone-3-eval.md) | [`milestone-3-session.jsonl`](./milestone-3-session.jsonl) | `b36393b5` steps `189–306` (`10:59–12:06`, `8` records) | Groq `openai/gpt-oss-120b` selection, `needs_human` fallback, bounded `429` retry, initial 60-thread run |
| **M4 · UI & Pages** | [`milestone-4-ui-deploy.md`](./milestone-4-ui-deploy.md) | [`milestone-4-session.jsonl`](./milestone-4-session.jsonl) | `b36393b5` steps `307–445` (`12:07–12:27`, `9` records) | Bayline landing page (`/`), 3-panel cockpit (`/app/`), evidence highlights, GitHub Pages deploy & browser QA |
| **M5 · Review** | [`milestone-5-release-review.md`](./milestone-5-release-review.md) | [`release-review.jsonl`](./release-review.jsonl) | Codex turns `0–4` (`12:29–12:39`, `5` records) | Independent release audit, safety/escalation gap diagnosis, Podman compatibility check |
| **M6 · Gemini & UX** | [`milestone-6-gemini-and-polish.md`](./milestone-6-gemini-and-polish.md) | [`milestone-6-session.jsonl`](./milestone-6-session.jsonl) | `9a9bf820` steps `0–356` (`12:57–14:22`, `23` records) | `DECISIONS.md`, opt-in Gemini `gemini-3.1-flash-lite` fallback & `agent/routing.py` guard, complete 60-thread eval (`0.9548` F1 / `1.0000` recall), tier-2/3 Advisor Desk UX overhaul, screenshots & `README.md`/`STARTER_KIT.md` split |
| **M7 · Sprint & Polish** | [`milestone-7-final-sprint.md`](./milestone-7-final-sprint.md) | [`milestone-7-session.jsonl`](./milestone-7-session.jsonl) | `89294370` steps `0–568` (`10:13–13:07 UTC`, `23` records) | Gemini primary `LLM_*` (`4ddef62`), Live Thread Workbench, `Interactions` vs `generateContent` 60-thread verification, fixed holdout vs `708f956` (`1.0` lead F1; blocked from `main` promotion by `500 RPD` cap), desktop/mobile UI polish |

> **Total curated records:** `73` authentic prompt/Q&A/progress/response turns spanning `10:46 IST` (`05:16 UTC`) through `18:37 IST` (`13:07 UTC`) on December 9, 2026 across `M1–M7`.

## How Human Direction Shaped the Build

1. **Architecture & Resilience**: Prompts kept Groq (`openai/gpt-oss-120b`) as the default single-call extractor while enforcing strict schema validation before any booking/ticket action, thread-scoped `Idempotency-Key` preservation across `503`-after-commit retries, and non-technical human-review fallbacks.
2. **Design Clarifications (`M6` steps `307–308`)**: Interactive Q&A confirmed the failover behavior (one bounded retry on short Groq `429 Retry-After`, immediate failover + temporary Groq cooldown skip to `gemini-3.1-flash-lite` on long `429`s, keeping Groq-only grading working without a Gemini key).
3. **Advisor UX & Documentation**: User feedback refocused `/app/` onto plain-language guidance for non-technical dealership advisors in tier-2/3 cities and separated starter-kit instructions (`../STARTER_KIT.md`) from the Bayline submission `../README.md`.

## Format & Redaction Guarantees

- **Clean JSONL schema**: Each `.jsonl` line is a self-contained JSON object (`step_index`, `timestamp`, `role`, `milestone`, optional `model`, and `content`). Raw internal tool XML, shell stdout, file listings, and private model `thinking` blocks were stripped for readability while preserving exact user prompts, Q&A answers, progress milestones, and final responses.
- **Zero fabricated entries**: Every Markdown file and JSONL line maps directly to its `step_index` and UTC `timestamp` in the local Antigravity (`b36393b5`, `9a9bf820`) or Codex (`release-review`) transcript.
- **Secret & path hygiene**: API keys pasted during setup (`gsk_*`, `AIza*`) were redacted to `[REDACTED_LLM_API_KEY]` / `[REDACTED_GROQ_API_KEY]`, local filesystem home paths were masked as `[HOME]`, and all files plus Git blobs are secret-scanned before pushing.
