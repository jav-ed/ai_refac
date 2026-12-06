# Workers on another machine

*Running workers on a server over ssh, with `Code/codex_host.sh` (built and tested 2026-12-06 on the owner's server g12). Read it before handing a task to a worker on another machine; first find the repository there, or have it created, as [Find or create the repository](find_Repository.md) says.*

A server with spare CPU can take light work: reviews, docs, searches, images, small code changes. The worker works in a clone of the repository on the server, and its changes come back as a patch. A live server has little spare memory, so every turn runs inside a hard memory cap.

## How it works

- **A clone on the server**, at the path that mirrors this checkout's. `sync` brings it to this checkout's HEAD: a normal clone with an `origin` (Forgejo, the usual case) pulls from it, so push there first; a push-only clone made with `init` (`receive.denyCurrentBranch updateInstead`, no forge) gets a push over ssh. Both paths tested. Workers see commits only, never uncommitted changes here.
- **Each turn is a systemd user service** (`systemd-run --user --wait`) with `MemoryMax=3G` and `MemorySwapMax=0`. A process that goes over is killed by the OOM killer; tested with a 200 MB cap and a 400 MB allocation. The service keeps running when ssh drops (tested: ssh cut after 4 s, the 10 s job still finished); its output is in `Scratch/Codex_Workers/.runs/<unit>.out` in the clone. A worker of a small review used about 220 MB.
- **No daemon there, exec only.** A turn in the server's daemon would run outside the cap, so `codex_worker.sh` runs with `CODEX_WORKER_METHOD=exec`: every turn a local `codex exec`, and `queue` is refused. See [Exec only](../Methods/exec_Only.md).
- **The worker is told its limit:** with `CODEX_WORKER_MEMORY_MAX` set, its first instruction says it works on a live server under the cap and leaves heavy work to the manager.
- **The script travels with each call:** `codex_host.sh` copies `codex_worker.sh` into `Scratch/Codex_Workers/.tool/` on the server, so the server always runs the manager's version, committed or not.

## Commands

TARGET is `HOST:PATH`, with PATH relative to the remote home. The project records its own target where it keeps machine paths.

```bash
h=.agents/skills/codex-worker/Code/codex_host.sh
$h g12:Desk/Code/02_Online_Presence/my-project init      # only without Forgejo: an empty clone that accepts pushes
$h g12:Desk/Code/02_Online_Presence/my-project sync      # after each commit (and push to Forgejo) here
$h g12:Desk/Code/02_Online_Presence/my-project start brief.md                 # in the background
$h g12:Desk/Code/02_Online_Presence/my-project send Scratch/Codex_Workers/Codex_1 "message"
$h g12:Desk/Code/02_Online_Presence/my-project status Scratch/Codex_Workers/Codex_1
$h g12:Desk/Code/02_Online_Presence/my-project replies Scratch/Codex_Workers/Codex_1 2
$h g12:Desk/Code/02_Online_Presence/my-project stop Scratch/Codex_Workers/Codex_1   # stop its running turn
$h g12:Desk/Code/02_Online_Presence/my-project pull      # the changes come here
```

`start` and `send` take `--effort` (xhigh, max, ultra) and `--memory` (default 3G, the owner's cap for g12). Worker folders, briefs and handoffs stay on the server; read a handoff with `ssh HOST cat PATH/Scratch/Codex_Workers/Codex_<n>/handoff_1.md`.

## Stopping a turn

`stop` finds the worker's running unit (by the folder `start` prints first, or the arguments a `send` was given) and runs `systemctl --user stop` on it: the whole cgroup goes, codex and every command it started. Tested with `sleep 300`: nothing was left, and the worker answered the next `send` with its context. On the manager's side, the waiting `start` or `send` then exits 1 with "the turn ended without a reply: it was stopped" (systemd itself counts a stop as a clean exit).

## Bringing the changes back

`pull` stages everything the workers changed on the server (Scratch is ignored), applies it here as a patch, keeps the patch in `Scratch/Codex_Workers/pull_<host>_<time>.patch`, then resets the clone there so the next `sync` lands. It stops without changing anything when this checkout is not at the server's commit, when a worker still runs a turn in that clone, or when the patch does not apply. Review with `git diff` and commit here as usual, then `sync`.

## What stays local

Heavy work stays on the development machine: large builds, model inference, anything near the cap. A server worker that needs it says so in its handoff, as its first instruction asks.

## Machine notes

- On g12, `codex` (a standalone install, `~/.local/bin/codex`) is not on the PATH of an ssh command; the script adds `~/.local/bin`. Updating it there: [Setup and update](../Setup/setup_And_Update.md), section g12.
- The g12 Codex config already sets full permission; the worker passes `--dangerously-bypass-approvals-and-sandbox` anyway, and xhigh, as everywhere.
- `ssh` here forwards a sound port that fails on g12 with a warning; the script passes `ClearAllForwardings=yes`.
