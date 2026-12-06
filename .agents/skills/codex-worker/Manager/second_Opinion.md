# A second opinion from Codex

*Using a worker as a sparring partner instead of an implementer: when the manager is unsure, weighing options (the `think-in-options` skill), or about to make a decision that is costly to undo. Read it before asking Codex what it thinks.*

A second model sees the same matter with other habits. It brings options the manager did not think of, and it rates the manager's options without the manager's attachment to them. The decision stays with the manager (and the user, where the choice is theirs); Codex's view is one input, reported as such.

## When it pays

- The matter is big, unclear or costly to get wrong, and the manager's own options feel thin or too alike.
- Two directions look equally good and the manager cannot tell which is ahead.
- The user asked for alternatives, or for the manager to check its thinking.

Not for a small, obvious or easily undone step: a turn costs several hundred thousand tokens (see [Logs and cost](../Methods/logs_And_Cost.md)).

## The conversation

One worker, read only, in two or three turns:

1. **Write your own options down first**, privately (scratchpad). Otherwise its answer anchors yours.
2. **Turn 1, its options:** start a worker with the matter, the constraints and what must not break, but without your options. Ask for at least three options that differ in kind, each with its cost, and its pick. Tell it to read the `think-in-options` skill and the pages the matter touches, to change nothing, and to put the full answer in the handoff the launcher asks for (its final message then names it).
3. **Turn 2, your options:** `send` yours, plainly numbered, and ask it to rate each (strengths, weaknesses, what it rules out) against its own, and to say whether it changes its pick and why.
4. **Turn 3, only if needed:** challenge the point where you disagree, or ask it to attack your favourite.

While it thinks, other workers can run and you can work on; see "Several workers at once" in SKILL.md.

## Using the answer

- **Merge, do not vote.** Take the strong parts of each side; an option of Codex's that beats yours is taken over and credited.
- **Watch its habits:** it digs deep into rare cases and likes completeness ([Strengths](strengths.md)). Weigh its objections by how likely they are, not by how many there are.
- **Report both views** to the user when the choice is theirs: your recommendation, Codex's, where they differ and why. Its wording is a draft; say it in your own words.

## Brief skeleton

```markdown
# Brief: a second opinion, as a conversation

You are a sparring partner for the manager, not an implementer. Read only: change no file outside your worker folder. Write the full answer in your handoff.

## Read first
- The `think-in-options` skill.
- <the pages or code the matter touches>

## The question
<the matter, what is wanted, the constraints, what must not break>

Give your own options first (at least three that differ in kind), with their cost, and your pick. The manager will then show you theirs.
```
