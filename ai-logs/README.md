# AI session exports

The four milestone files are excerpts of the original Antigravity session used to build the submission. The step indices and timestamps identify each record in the source transcript. The service desk starter kit came from [the official repository](https://github.com/PratyushMishra-2nd/Trackaroo_Starter_Kit) at `5b67e57aa45781c2f3fb5f3281ad393e37728fec`.

| File | Coverage | Export |
| --- | --- | --- |
| `milestone-1-session.jsonl` | Steps 0–104, setup and provenance | 105 source records |
| `milestone-2-session.jsonl` | Steps 105–188, agent and replay verification | 84 source records |
| `milestone-3-session.jsonl` | Steps 189–306, model choice and evaluation | 118 source records with credentials redacted in three records |
| `milestone-4-session.jsonl` | Steps 307–445, cockpit and deployment | Nine user and assistant messages containing prose. Tool traces and private reasoning were omitted, and the local home path was masked. |

The release review matched each Antigravity record to the original step, timestamp, source and type. Secret scanning covered the exported files and reachable Git history.

`release-review.jsonl` contains the reviewer request and public progress messages through the decision to retain the measured agent. It was exported from the local Codex chat with the home path masked.
