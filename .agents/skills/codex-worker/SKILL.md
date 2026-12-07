---
name: codex-worker
description: Runs Codex CLI agents as workers that the current agent manages, each with its own folder, brief, resumable session and handoff, in the background and several at once, on this machine or under a memory cap on a server, with follow-up messages sent, queued or stopped while they work. Use when the user asks to hand tasks to Codex, to work with Codex workers, to get a second opinion from Codex, or to run Codex on g12, or when continuing, messaging, stopping or reading a worker started earlier.
---

# codex-worker

You are the manager: you know the project and the conversation, you write briefs, Codex does the work in the background, and you judge what comes back. A worker is one Codex session with a folder in `Scratch/Codex_Workers/Codex_<n>/`. It keeps its memory across turns, so you can send it more tasks and follow-ups. Several workers can run at once on separate files while you do other work.

Two rules from the owner are not up for discussion:

- **Full permission, always.** Every worker runs with `--dangerously-bypass-approvals-and-sandbox`: no sandbox, no approval prompts. Never offer a restricted or "automatic" mode.
- **Reasoning effort xhigh or above.** xhigh by default; `max` (or `ultra`) only when a worker gets a large batch of tasks to work through on its own for a long time.

Use workers when the user asked for them. The project's own rule against AI agents without being asked still holds for anything else.

**This skill is young and grows with use.** It rests on a few days of tests (Codex CLI 0.174, December 2026). When something here turns out wrong, outdated or missing while you manage a worker, update the skill as part of that work: see [Keeping this skill current](#keeping-this-skill-current).

## Methods

Three ways to run a worker on this machine were tested; the script uses the first, and [Methods](Methods/linker_Methods.md) has all three. A server is a fourth case.

- **Hybrid, preferred:** turn 1 runs as a local `codex exec` (the only way to set the folder and full permission), every later turn in the Codex daemon (a background server), which also takes messages while the worker is busy. `Code/codex_worker.sh` does this.
- **Exec only:** every turn a local `codex exec`. Works without the daemon, but takes no messages while it works.
- **Daemon only:** a session started inside the daemon. Fails for workers: it lands in the daemon's folder, read-only.
- **On another machine:** `Code/codex_host.sh` runs the worker on a server over ssh, in a clone there, every turn under a hard memory cap (3G by default). For light work on a live server. First find the repository there, and ask before creating one: [Find or create the repository](Remote/find_Repository.md); then [Workers on another machine](Remote/workers.md).

## The common case

Run everything from the project root (a git repository). The script is `Code/codex_worker.sh` in this skill's folder (in a project, for example, `.agents/skills/codex-worker/Code/codex_worker.sh`). It needs `codex` signed in (see [Setup and update](Setup/setup_And_Update.md)), `jq`, and `python3` for `stop`.

1. **Write a brief.** Copy `Templates/worker_Brief.md` to your scratchpad or `Scratch/`, and fill it in: the task and why, what you already know, when it is done, which files it may touch, and the skills to read (below).
2. **Start the worker in the background** (it takes minutes; your harness tells you when it exits):
   ```bash
   .agents/skills/codex-worker/Code/codex_worker.sh start brief.md
   .agents/skills/codex-worker/Code/codex_worker.sh start --effort max big_brief.md
   ```
   The first line printed is the worker folder; at the end come its reply and the token count. The brief is copied there as `brief.md`.
3. **Work on something else.** `status` tells you whether it is still running:
   ```bash
   .agents/skills/codex-worker/Code/codex_worker.sh status Scratch/Codex_Workers/Codex_1
   ```
4. **Read the result.** The reply names the handoff file (`handoff_<n>.md` in the worker folder, with screenshots linked from `Screenshots/`). Read it, then check the changes yourself with `git status` and `git diff`: the handoff is a report, not proof. Judge it as [Strengths](Manager/strengths.md) describes.
5. **Send the next task or a follow-up** to the same worker, again in the background:
   ```bash
   .agents/skills/codex-worker/Code/codex_worker.sh send Scratch/Codex_Workers/Codex_1 "Read brief_2.md in your folder and do it."
   ```
   A short follow-up goes in the message; a new task goes in a file in the worker folder (`brief_2.md`), named in the message.
6. **Add a message while it works:** `queue` returns at once, and the worker runs it as its own turn after the current one; read its answer with `replies`. A message queued during the first turn waits until your next `send`, which runs it first.
   ```bash
   .agents/skills/codex-worker/Code/codex_worker.sh queue Scratch/Codex_Workers/Codex_1 "Also keep the old flag name working."
   .agents/skills/codex-worker/Code/codex_worker.sh replies Scratch/Codex_Workers/Codex_1 2
   ```
7. **Stop it when needed:** `stop` ends the running turn and kills the commands it started; the worker keeps its session and takes the next `send` (tested for a first turn, a daemon turn and a turn on g12).
   ```bash
   .agents/skills/codex-worker/Code/codex_worker.sh stop Scratch/Codex_Workers/Codex_1
   ```
   A stopped daemon turn leaves its commands running. `stop` kills them, unless another worker of the repository is running a turn too: then it lists them, because it cannot tell whose they are, and you kill the stopped worker's yourself.
8. **Commit yourself.** Workers never commit, push, publish or delete outside their folder. You review the diff and commit, after the user's go-ahead where the project requires it.

`send` starts the Codex daemon when it is not running (`codex app-server daemon start`). The daemon stays until `codex app-server daemon stop` or a reboot.

## Skills to name in every brief

A worker reads the same project skills you do, but only if the brief says which. Name them by name:

| When | Skills |
| --- | --- |
| Always | `doc-start` (then the project's `doc_Start.md`), `file-tree-optimization` |
| Code | `coding`, `search`; `refac-cli` for moves and renames |
| A design, a layout, a choice between approaches | `think-in-options`: ask for two or three variants that differ in kind |
| The web: a page, a dev server, screenshots | `playwright-cli` |
| An image | `codex-images`, with room to be creative |
| Text a person reads | the project's voice file (`Project_Manag/Docs/Brand/Voice/voice.md`); treat the wording as a draft you rewrite |
| Many tasks in one brief | `task` |

A skill the project does not have yet is installed first: `skillmirror add <skill> --project . -y`.

## Several workers at once

Start each with its own brief; each gets its own folder and session. Give each a separate set of files: two workers editing one file overwrite each other. Name the forbidden files in each brief too, not only the allowed ones. Work that changes what the others build on (dependency bumps, a toolchain, a lockfile) waits until the others are committed: a bump under a running worker mixes up which change broke a test. Start workers one at a time and wait for the first line (the folder) before the next `start`, so two do not claim the same number. Folders are numbered per repository: a worker started in a sibling repository is its own `Codex_1` there. Read-only tasks (a review, an audit, a second opinion) never clash. Do not `send` to a worker that is still running a turn: the script stops with "still running a turn"; use `queue`, or wait.

Tested with three at once: two reviews ran for about 4.5 minutes each while a third worker held a two-turn conversation with the manager (turns of 90 s and 17 s). Start the long ones first, in the background, then talk to the third; check each with `status` when your harness reports an exit.

## Cost

A worker is not cheap: a small real task (a link check of 43 docs) took 640k input tokens, most of them cached, and every follow-up resends the whole session. Keep one worker on one line of work; an unrelated task gets a new worker. Figures per kind of turn are in [Logs and cost](Methods/logs_And_Cost.md).

## Keeping this skill current

The skill has seen little real use yet, so expect gaps. Treat every worker you manage as a test of it, and fold what you learn back in, in the same piece of work:

- **What to record:** a command or flag that behaves differently than written, a new failure and its fix, a cost or timing figure, a brief that worked noticeably better or worse, a new Codex version that changes something, a judgement about Codex that the owner gives. Write down what was tested and what was not.
- **Where:** the page that owns the topic (the Navigation below says which); a new topic gets its own page with a link from its parent. Follow the `skill-writer` skill (labels, common case inline, no gotcha dump), and the `file-tree-optimization` skill when pages or folders need regrouping.
- **Code:** what gets written a second time belongs in `Code/`, as `interrupt_turn.py` (the daemon's turn interrupt) and `stop_turn.sh` (stopping a turn and its commands) did; `codex_worker.sh` and `codex_host.sh` are the two entry points. A project's own Just recipes are no home for it, because the skill must work in every project.
- **Shipping:** the skill is in every project, so a change made in one project's copy goes to the vault and on to the others as the `skill-writer` skill describes (`skillmirror promote codex-worker`, then `skillmirror sync codex-worker`). Commit only the vault and the project you work in, never the other projects the sync reaches. Tell the user what changed and why.

## Navigation

- [Strengths](Manager/strengths.md): what Codex is good at (images, code, finding gaps) and weak at (web design, human-like wording), and the manager's part for each: which gaps to fix now, note or skip, how to use a design draft or a wording draft, and how to treat the worker's own decisions. Read it before choosing what to hand off and before acting on a handoff.
- [Second opinion](Manager/second_Opinion.md): a worker as sparring partner when the manager is unsure or weighing options: write your own options first, let it give its own, then send yours for it to rate, and merge the strong parts instead of voting. With a brief skeleton. Read it before asking Codex what it thinks about a decision.
- [Brief template](Templates/worker_Brief.md): the brief to copy and fill: skills to read, task, what is known, done-when, limits (files, no commits, no soft fallbacks, practical gaps), and what the handoff holds.
- [Setup and update](Setup/setup_And_Update.md): the two copies of Codex (the CLI installed with bun, the daemon's own self-updating copy), installing and signing in, and the update order: check no worker is running, `bun install -g @openai/codex@latest` (not `codex update`), then update and restart the daemon until both report the same version; on g12 (a standalone install) `codex update`, then restarting the app-server the Codex desktop app starts there. Both paths tested; sessions survive the restart, and old releases are removed afterwards. Read it when `codex` is missing, when updating on either machine, or when the CLI and daemon versions differ.
- [Methods](Methods/linker_Methods.md): every tested way to run a worker on this machine, side by side, with one page each: the hybrid underneath the script (raw commands, the "active writer" conflict, queued messages, stopping a turn), exec only (without the daemon), daemon only (what failed and why), and logs and cost (session logs, queue database, efforts, tokens per turn). Read it when the script fails, when changing the script, when the daemon cannot run, or when driving Codex by hand.
- [Find or create the repository](Remote/find_Repository.md): the first step for any work on g12: look for the repository there (the mirrored path below `~/Desk/Code`, then by Forgejo remote, then by folder name), ask the user when it is missing, and how it gets there: through Forgejo when it exists on javPc, or created on javPc with `skillmirror init` (never on g12), pushed to Forgejo and cloned. Read it before the first worker on g12 in a repository.
- [Workers on another machine](Remote/workers.md): `Code/codex_host.sh` over ssh: the clone that `sync` updates, each turn a systemd service under a hard memory cap (3G on g12) that survives a dropped ssh, exec only, stopping a turn, and `pull` to bring the changes back as a patch. Read it before handing a task to a worker on a server.
