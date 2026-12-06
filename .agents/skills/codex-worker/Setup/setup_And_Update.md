# Setup and update

*How the Codex CLI and its daemon are installed on the owner's machines, and how to update both: javPc (bun) and g12 (standalone install). Both update paths were run on 2026-12-06 (javPc 0.173.0 to 0.174.0, g12 0.172.0 to 0.174.0), with a worker turn after each. Read it when `codex` is missing, when a new Codex version is wanted, or when the CLI and the daemon report different versions.*

Codex comes in two separately installed copies:

| Copy | Installed by | Where | Updates |
| --- | --- | --- | --- |
| The CLI (`codex`) | bun, global package `@openai/codex` | `~/.bun/bin/codex`, a link into `~/.bun/install/global/node_modules/@openai/codex` (the native binary is in `@openai/codex-linux-x64`) | by hand, with bun |
| The daemon's own copy | the daemon itself, on its first start | `~/.codex/packages/app-server-daemon/current` (a link to `releases/<version>`; older releases are kept) | on its own, on a schedule (`daemon-updater`), or with `codex app-server daemon update` |

## Install

```bash
bun install -g @openai/codex
codex login                      # the owner signs in; the agent never enters credentials
codex --version
codex app-server daemon start    # downloads the daemon's copy the first time
```

Settings are in `~/.codex/config.toml` (model, `model_reasoning_effort`, `approvals_reviewer`). The worker overrides effort and permission per run, so the config needs no change for workers.

## Update on javPc (bun)

1. **Make sure no worker is running a turn.** Updating the daemon "may interrupt running work" (its own help text). Check each worker:
   ```bash
   for d in Scratch/Codex_Workers/Codex_*; do .agents/skills/codex-worker/Code/codex_worker.sh status "$d"; done
   ```
2. **Compare with the newest release:**
   ```bash
   codex --version
   npm view @openai/codex version
   ```
3. **Update the CLI with bun:**
   ```bash
   bun install -g @openai/codex@latest
   codex --version
   ```
   Not `codex update`: it picks the package manager by its install path containing `.bun/install/global`, and here `~/.bun` is a link to `/data/bun`, so the real path does not contain it. Tested: it falls back to `npm install -g @openai/codex`, which fails (the npm global folder under mise is not writable) and leaves no second install, but updates nothing. bun replaces the package in place: one copy in `~/.bun/install/global/node_modules/@openai/` afterwards.
4. **Bring the daemon to the same version and restart it:**
   ```bash
   codex app-server daemon update
   codex app-server daemon restart
   codex app-server daemon version   # cliVersion and appServerVersion must match
   ```
   `daemon update` prints `noUpdate` when the daemon's copy is already the newest: it updates itself on a schedule, so it is often ahead of the CLI. `restart` stops every turn in the daemon, which is why step 1 comes first; sessions survive it (below). If the versions still differ, stop here and read `~/.codex/app-server-daemon/daemon-updater.stderr.log` and `daemon.stderr.log`.
5. **Check a worker:** `send` a one-line follow-up to an existing worker; it must answer with its earlier context.

## Old releases

The daemon keeps the previous release beside the current one after an update, and a standalone install (g12) does the same: about 500 MB each. Remove one only when nothing runs from it:

```bash
readlink ~/.codex/packages/app-server-daemon/current            # the one in use (standalone: packages/standalone/current)
ls -l /proc/[0-9]*/exe 2>/dev/null | grep -c 'releases/<old version>'   # must print 0
rm -rf ~/.codex/packages/app-server-daemon/releases/<old version>
```

## What survives

Sessions are files in `~/.codex/sessions/`, not daemon memory. Tested: after `codex app-server daemon restart` (a new process), a worker resumed with `exec resume --remote` still knew what it was told before. Messages waiting in `~/.codex/queue_1.sqlite` are files too; that they run after a restart was not tested.

## g12 (standalone install)

On g12 Codex is a standalone install: `~/.local/bin/codex` links to `~/.codex/packages/standalone/current`, a link to `releases/<version>`. `codex` is not on the PATH of a non-interactive ssh command, so call it by its full path. Its `app-server` is not a `codex app-server daemon`: the Codex desktop app starts it over ssh each time it connects (`nohup codex ... app-server --listen unix://`), so `daemon update` answers `unsupported` and `daemon restart` refuses. Workers on g12 do not use it (exec only), so a new CLI takes effect for them at once.

1. **No worker turn running** on g12 (`codex_host.sh ... status` for each), and no turn of the desktop app: the last `task_started`/`task_complete` record of each recent session log in `~/.codex/sessions/` (the logs and the record types are in [Logs and cost](../Methods/logs_And_Cost.md)).
2. **Update the CLI:** `ssh g12 '~/.local/bin/codex update < /dev/null'`. It runs the official `install.sh`, installs the new release beside the old one and moves `current`.
3. **Restart the app-server:** `kill -TERM` its pid (`pgrep -f 'app-server --listen unix://'`). Tested: it ended in 2 s, and the desktop app reconnected within seconds and started the new version. When the desktop app is closed, it starts the new one on its next connect.
4. **Check:** `~/.local/bin/codex app-server daemon version` shows `cliVersion` and `appServerVersion` equal; a follow-up to an existing worker still has its context.
5. **Remove the old release** as "Old releases" above shows, with `packages/standalone/releases/` (about 500 MB).
