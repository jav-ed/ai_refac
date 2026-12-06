# Exec only: every turn a local codex exec

*Works, tested 2026-12-06. The simplest method: no daemon, each turn one `codex exec` process. Use it when the daemon cannot run, for example on another machine, or for a one-off worker. The script runs it with `CODEX_WORKER_METHOD=exec` set (every command the same, `queue` refused); below are the commands it runs.*

```bash
# turn 1
codex exec -c model_reasoning_effort="xhigh" --dangerously-bypass-approvals-and-sandbox \
  -C "$PWD" --json -o reply_1.md "<prompt>" < /dev/null > run_1.jsonl 2> run_1.err
jq -r 'select(.type=="thread.started").thread_id' run_1.jsonl > session_Id.txt

# turn k: from the same folder (resume has no -C)
codex exec resume -c model_reasoning_effort="xhigh" --dangerously-bypass-approvals-and-sandbox \
  --json -o reply_k.md "$(cat session_Id.txt)" "<message>" < /dev/null > run_k.jsonl 2> run_k.err
```

Run each command in the background; the harness reports when it exits. Tested: a read-only first turn took 15 s, its resume 6 s, and the resumed turn remembered the first.

## Limits

- **No messages while it works.** A second `exec resume` on a running session fails (active writer). Wait for the turn to end.
- **Do not mix with the daemon.** After one `codex queue --resume` or `exec resume --remote`, the daemon holds the session and a local `exec resume` fails until the daemon is restarted. Choose one method per worker.
- **Same folder.** `exec resume` takes the folder it is run from; run it from the project root.
- **Approvals.** Without `--dangerously-bypass-approvals-and-sandbox`, an `approvals_reviewer="user"` setting in `~/.codex/config.toml` makes `exec` reject every approval request ("This thread is configured to ask a human for approval"). Workers always run with the bypass.
