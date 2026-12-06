# Methods

*Every way to run a Codex worker that was tested (Codex CLI 0.174.0, 2026-12-06), which one the skill uses, and why. Normal use needs none of these pages: `Code/codex_worker.sh` runs the preferred method. Read one when the script fails, when changing the script, when the daemon is not available, or when a new situation needs another way.*

A worker needs three things: it works in the project folder with full permission, it keeps its memory across turns, and the manager can read its answers and send it more while doing other work. The methods differ in where a turn runs: in a `codex exec` process the manager starts, or in the Codex daemon, a background server that keeps sessions loaded.

| Method | Works | Gives | Lacks |
| --- | --- | --- | --- |
| Hybrid: turn 1 local, later turns through the daemon | Yes, **preferred** | Folder and full permission, a notice when a turn ends, messages queued while it works | Needs the daemon running |
| Exec only: every turn a local `codex exec` | Yes | No daemon at all, the simplest | No messages while it works |
| Daemon only: sessions started in the daemon | No, for workers | | The session lands in the daemon's folder, read-only, with approval prompts |

The hybrid is the clear winner: it has everything exec-only has, plus queued messages, at the cost of one background process.

- [Hybrid](hybrid.md): the preferred method and what the script does underneath: why turn 1 must run locally, the raw `codex exec`, `exec resume --remote` and `codex queue` commands, the "active writer" conflict between a local run and the daemon, what happens to a message queued during turn 1 or during a daemon turn, and how a turn is stopped (the daemon's `turn/interrupt` over its WebSocket, and the commands that outlive it). Read it when the script fails, when a stop leaves something running, or when changing the script.
- [Exec only](exec_Only.md): every turn as a local `codex exec` and `codex exec resume`, without the daemon: the commands, the rule to resume from the same folder, and why a session must not be mixed with the daemon afterwards. Read it when the daemon cannot run (another machine, a broken daemon) or for a one-off worker; the script switches to it with `CODEX_WORKER_METHOD=exec`.
- [Daemon only](daemon_Only.md): what was tried and failed: starting a session inside the daemon with `codex exec --remote`, which flags the daemon refuses, and what a session started there ends up with; plus reading turns from session logs instead of waiting on a process, and an untested idea for making it work. Read it before trying the daemon for anything beyond the hybrid.
- [Logs and cost](logs_And_Cost.md): where Codex records each turn (the `--json` output, the session log in `~/.codex/sessions/`, the queue database), how to tell running from idle, the reasoning efforts the models accept, and what a worker costs in tokens. Read it when reading a worker's state by hand or when judging whether a task is worth a worker.

Workers on another machine are not a method of their own: they use exec only, each turn under a memory cap, as [Workers on another machine](../Remote/workers.md) describes.
