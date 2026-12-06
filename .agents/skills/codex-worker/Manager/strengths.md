# What Codex is good at, and how to manage it

*How the owner rates Codex as a worker (2026-12-06), and what the manager does with each strength and weakness. Read it before choosing what to hand off and before acting on a worker's handoff.*

The manager is the agent with the most knowledge of the project and the conversation. Codex brings depth and patience; the manager brings judgement about what matters now. A handoff is a report, not proof: the manager reads the diff, checks what the worker claims, and decides.

## The five abilities

| Ability | Rating | Hand off | The manager's part |
| --- | --- | --- | --- |
| Images | Very good | Freely, with room to be creative | Name the `codex-images` skill in the brief; give the purpose and the content rules, not every detail |
| Code | Very good | Whole features, refactors, tests, debugging | Review the diff; check that it follows the project's rules (the `coding` skill) |
| Finding gaps | Very good, sometimes too deep | Reviews, audits, "what could break here" | Sort each gap: fix now, note for later, or skip (below) |
| Design (web pages, layouts, screens) | Okay, not the best | A first draft or variants to choose from | Judge by eye, keep the strong parts, refine it yourself |
| Wording (human-like text) | Weak | Raw input at most: facts, a structure, a draft | Rewrite it into the project's voice yourself |

## Gaps: practical over complete

Codex finds real gaps, and also gaps that almost never happen. For each gap in a handoff, ask:

- **Does it break the task at hand, or happen in normal use?** Fix it now.
- **Is it real but rare, or costly to fix?** Note it where the project keeps open issues, and move on.
- **Is it theoretical** (an input nobody sends, a state the code cannot reach)? Skip it, and say so in one line if the owner should know.

Tell the worker the same in the brief (the template's Limits do): fix what is likely, list the rest. A worker that fixes every rare case makes the change bigger and harder to review.

## Design and wording

For a design, ask for two or three variants that differ in kind (the `think-in-options` skill) and screenshots of each (the `playwright-cli` skill for web pages). The manager chooses and polishes.

For wording, use what the worker gives as material. A text a person reads (a page, a message, a help text) is rewritten by the manager against the project's voice file before it ships.

## Decisions

The worker may decide where the brief is silent, but writes each decision and its reason in the handoff. The manager reads the reasons, keeps the decisions that hold, and reverses those that conflict with what the owner wants. A decision the owner should know about is passed on to the owner, not buried in the worker folder.

When the manager is the one unsure, Codex can also give a second opinion on the decision instead of doing the work: [Second opinion](second_Opinion.md).
