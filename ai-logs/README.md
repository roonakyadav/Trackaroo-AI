# AI Session Logs

This directory is reserved for genuine exported AI session transcripts required by `BRIEF.md`.

## Baseline Provenance

- **Official starter upstream**: `https://github.com/PratyushMishra-2nd/Trackaroo_Starter_Kit`
- **Upstream commit SHA**: `5b67e57aa45781c2f3fb5f3281ad393e37728fec`

## Exporting the Milestone 1 Antigravity Session

Google Antigravity does not provide an in-session CLI/API command to export a finished transcript mid-turn (`agy conversations` only supports `list`, `clean`, and `compact`). After the Milestone 1 session finishes, copy the completed transcript from Antigravity's local logs and verify no secrets are present before committing:

```bash
cp ~/.gemini/antigravity/brain/b36393b5-74ce-4967-917e-86d4bad767ac/.system_generated/logs/transcript.jsonl \
  ai-logs/milestone-1-session.jsonl
```

(Or use `transcript_full.jsonl` in the same directory if the un-truncated tool outputs are needed.)
