# Daemon only

*What was tried with the Codex daemon beyond the hybrid, and what failed (2026-12-06). Read it before trying the daemon for a new kind of use, so the same dead end is not tried again.*

## Starting a session in the daemon: fails for workers

`codex exec --remote unix://` starts a new session inside the daemon. With the worker's flags it is refused:

```text
Error: --remote supports prompt, resume by UUID, model, reasoning effort, and output options; configure other agent settings on the server
```

Without them it runs, but the session gets the daemon's settings, not the project's. Asked for its folder and permissions, it answered: folder `~/.codex/app-server-daemon`, sandbox read-only with restricted network, approval on request (and `exec` rejected the approval requests). A worker cannot do its job there.

**Untested idea:** restart the daemon with `codex app-server daemon restart -c sandbox_mode="danger-full-access" -c approval_policy="never"`. That would fix the permission, but not the folder: every command would have to change folder first. Not worth it while the hybrid works.

## Queue only, reading the session log

Sending every message with `codex queue --thread <id> --message ... --resume` works: it returns at once and the daemon runs the turn. Nothing tells the manager when the turn ends, so the session log must be watched instead:

```bash
log=$(find ~/.codex/sessions -name "rollout-*-<id>.jsonl")
# a turn is done when task_complete count catches up with task_started
jq -c 'select(.type=="event_msg" and .payload.type=="task_complete") | .payload.last_agent_message' "$log" | tail -1
```

Tested: a queued question was answered ("APRICOT") within seconds, read from the log. The hybrid's `send` is better for a manager: it blocks until the turn ends, so a background run gives a notice, and the reply lands in a file. Queue only is useful when the manager wants to post several messages and come back later.
