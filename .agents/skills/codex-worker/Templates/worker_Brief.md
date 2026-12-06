# Brief: <one line naming the task>

*Copy this file, fill it in, delete what does not apply, and pass it to `codex_worker.sh start`. Write it as you would to a capable colleague who has not seen the conversation: the goal and why, what you already know, and when it is done.*

## Read first

- The `doc-start` skill, then the project's `Project_Manag/Docs/doc_Start.md` and only the docs this task needs.
- The `file-tree-optimization` skill, before you create, move or split a file or folder.
- <Add the skills this task needs, by name. See the list in the codex-worker skill: `coding`, `search`, `think-in-options`, `playwright-cli`, `codex-images`, the project's voice file, and others.>

## Task

<What to do and why it matters. The files or area it touches. What must not change.>

## Already known

<What the manager found or decided, and what was tried and failed, so the worker does not repeat it.>

## Done when

<A check anyone can run: a command that passes, a file that exists, a page that looks a stated way. One or a few lines.>

## Limits

- Touch only <files or folders>. Other workers may be editing the rest at the same time.
- Do not commit, push, publish or delete anything outside your worker folder. The manager reviews the diff and commits.
- No soft fallbacks: a missing or wrong input is a hard error with a message that names the value and the fix.
- Fix gaps that break this task or are likely to happen. List rarer gaps in the handoff instead of fixing them.
- You may decide on your own where the brief is silent. Write each decision and its reason in the handoff.

## Handoff

Write `handoff_<n>.md` in your worker folder (the path is in your first instruction). In it:

- what you did, and the files you changed
- the decisions you made, each with its reason
- what you checked, and how (the command and its result)
- screenshots you took, saved in `Screenshots/` in your worker folder and linked
- the gaps you found but did not fix, each with how likely it is to happen
- what is open, and questions for the manager

Your final message is a short summary and the handoff's path.
