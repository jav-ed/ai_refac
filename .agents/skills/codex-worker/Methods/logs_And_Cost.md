# Logs and cost

*Where Codex records a worker's turns, how to read its state by hand, the efforts it accepts, and what it costs. Shared by every method. Read it when `status` or `replies` is not enough, or when judging whether a task is worth a worker.*

## Logs

- **`run_k.jsonl`** (from `--json`): `thread.started` (the session ID), `turn.started`, `item.started` and `item.completed` (`agent_message`, and `command_execution` with the command and its exit code), `turn.completed` with `usage`. The usage counts the whole session so far, not the turn. File edits show only as shell commands: `git diff` is the record of what changed.
- **The session log**, `~/.codex/sessions/yyyy/mm/dd/rollout-<time>-<id>.jsonl`: every turn of the session, local or in the daemon. `event_msg` records with `payload.type`:
  - `task_started`, `task_complete` (with `last_agent_message`, the turn's final reply), `turn_aborted` (an interrupted turn): running means the last of these is `task_started`.
  - A turn killed outside the daemon leaves no end record; `stop_turn.sh` writes its ID to `stopped_Turns.txt` in the worker folder, and `status` reads it.
  - `token_count`, with `total_token_usage` and `last_token_usage`.
- **Waiting messages:** rows in `~/.codex/queue_1.sqlite`, table `queued_items`, column `thread_id`. A row disappears when its turn starts.

## Efforts

The models accept low, medium, high, xhigh, max and ultra (from `~/.codex/models_cache.json`). Workers use xhigh, max or ultra only. Without `-m`, the model is the one in `~/.codex/config.toml`.

## Cost

Codex reads the project's AGENTS.md and the skills a brief names, every turn:

| Turn | Input tokens (cached) |
| --- | --- |
| One-line task, no skills | 80k to 120k (most cached) |
| Link check of 43 docs, skills read | 640k (590k) |
| One-line follow-up in that session | 50k to 250k more |
| Real feature batch at max effort (five Astro features, tests, docs, 50-item sweep; refac, 2026-12-07) | 13.8M (13.6M), about 100k output |
| Research with hands-on benchmarks, then building the trial into the code (refac tsrs, two turns) | 12M after turn 1, 35M after turn 2 |
| Dependency audit, two follow-ups, then eight update stages with all real-server suites (three turns) | 10M, 19M, 70M (99% cached) |
| Public docs refresh of 22 pages with screenshots in light and dark (docs repo) | 9.5M (9.3M) |

Big batches are mostly cached reads, but a third turn in a long session can cost several times the first. When a worker's session is past about 15M and the next task needs little of its context, a fresh worker with a brief that points to the earlier handoff is cheaper.

Every turn resends the session, so long sessions grow expensive. One worker per line of work; an unrelated task gets a new worker.
