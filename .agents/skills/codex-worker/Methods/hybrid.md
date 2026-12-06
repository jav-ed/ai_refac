# Hybrid: turn 1 local, later turns through the daemon

*The preferred method, and what `Code/codex_worker.sh` does underneath. Developer background: read it when the script fails or when changing it. For normal use, the commands in SKILL.md are enough.*

The first turn runs as a local `codex exec`, because only a local run can set the folder (`-C`) and full permission. Every later turn runs in the Codex daemon. The session keeps its folder and permission there: asked in a daemon turn, the worker reported `danger-full-access` and approval `never`, in the project folder.

## Commands

```bash
# turn 1, local; stdin must be /dev/null or exec waits for input
codex exec -c model_reasoning_effort="xhigh" --dangerously-bypass-approvals-and-sandbox \
  -C "$PWD" --json -o reply_1.md "<prompt>" < /dev/null > run_1.jsonl 2> run_1.err
jq -r 'select(.type=="thread.started").thread_id' run_1.jsonl   # the session ID

# the daemon: start does nothing when it already runs; version prints {"status":"running",...}
codex app-server daemon start
codex app-server daemon version

# a later turn: blocks until the turn ends, the reply goes to -o
codex exec resume --remote unix:// -c model_reasoning_effort="xhigh" --json -o reply_2.md "<id>" "<message>" < /dev/null

# a message for after the current turn: returns in about 1 s
codex queue --thread "<id>" --message "<message>" --resume
```

`exec resume --remote` takes only the prompt, the session ID, the model, the reasoning effort and output options. Folder and permission come from the session.

## One writer per session

A session has one writer at a time: a local `exec` or the daemon. While a local `exec` runs it, the daemon cannot take it. Once the daemon holds it, a local `exec resume` fails:

```text
thread-store conflict: thread <id> already has an active writer
```

So after turn 1, every turn goes through `--remote unix://`, never local again. Two `send`s to one worker at the same time fail the same way; the script turns that into "still running a turn, use queue".

## Queued messages

- **During a daemon turn:** they run in the order sent, each as its own turn, after the current one. Tested: FIRST, then SECOND, while the first turn slept 15 s; "queued ok" as a third turn after a `send`. `-o` holds only the `send`'s own reply; queued replies are in the session log (`replies` in the script).
- **During the local turn 1:** `codex queue` stores the message but warns that it could not resume the thread (active writer). It waits until the next `exec resume --remote`, which runs it first, then the new message. Tested: QUEUED appeared before the next message's answer.

## Stopping a turn

The CLI has no command to stop one turn; `codex app-server daemon stop` or `restart` stops every turn in the daemon at once. The daemon's protocol has `turn/interrupt` (thread ID and turn ID). Its control socket speaks WebSocket with JSON-RPC inside, so `codex app-server proxy` with plain JSON lines gets no answer; `Code/interrupt_turn.py` does the handshake (`initialize`, `initialized`, then `turn/interrupt`) with the standard library only.

An interrupt ends the turn (`turn_aborted`, reason `interrupted`, in the session log) and `exec resume --remote` returns at once, but the commands the turn started keep running: Codex keeps its terminal sessions alive. Tested: a `sleep 90` outlived the interrupt as a direct child of the daemon. `Code/stop_turn.sh` therefore also kills the daemon's children that started after the turn began, skipping the daemon's helpers (`node_repl`, `codex-code-mode-host`); when another worker of the repository is running, it lists them instead, because they cannot be told apart. A turn 1 that still runs as a local `codex exec` is killed with its process tree; that leaves no record in the log, so the script notes the turn in `stopped_Turns.txt` for `status`. Either way the session stays usable: the next `send` continued with the context.

## The daemon

The daemon (`~/.codex/app-server-daemon/`, socket `~/.codex/app-server-control/app-server-control.sock`) is not the Codex desktop app, which runs its own `app-server`. It stays until `codex app-server daemon stop` or a reboot. Its old log is `daemon.stderr.log` in its folder.
