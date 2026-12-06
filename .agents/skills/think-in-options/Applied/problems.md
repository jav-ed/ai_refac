# Problems

The loop of [SKILL.md](../SKILL.md) applied to something broken or something to decide: a bug, an approach that keeps failing, a technical or structural choice. This page offers ways to carry out each step there. They are suggestions, not a checklist: take what fits the problem. The common trap is to fix the first cause that looks plausible and to call three versions of that fix "options".

## Understand

What counts is the result: you can say in two or three sentences what is wrong and why. How you get there is yours to choose and depends on the problem. Do as much as the problem needs and no more: a small one may need a single look, and nothing here has to be repeated once it has told you what you needed.

Things that can help, to pick from:

- **See it yourself.** You could read the exact error, or reproduce the problem once where that is cheap. A description of a problem is sometimes not the problem.
- **Cause before symptom.** You could ask why it happens until the answer is something you can change. A fix at the symptom tends to bring the problem back in another place.
- **Its edges.** Where else does the same thing occur? When did it start? What still works?
- **What was already tried,** and why it did not hold. An earlier attempt that failed says something about the cause.
- **What must not break:** the contracts, the data, the people who depend on the current behaviour.

## Where a different kind of solution comes from

Each of these is a different kind, so they make real options. Not all apply every time; go through them and keep the ones that do.

| Kind | The idea |
| --- | --- |
| At the cause | Change the thing that produces the problem |
| At the boundary | Leave the cause, and stop the problem where it enters or leaves: a check, a guard, a clear error |
| Remove the need | Delete or simplify the part, so the problem cannot arise |
| Change the shape | Restructure, so the problem has no place in the new design |
| Use what exists | A tool, a setting, or a solution the project already has elsewhere |
| Change nothing | Accept it, and write down why and what to watch |

## Compare them the same way

Measure every option by the same yardsticks, in words and not in scores. Which yardsticks is your choice; these often fit:

- Does it remove the cause or only the symptom?
- How much else does it touch, and what could it break?
- How easily is it undone?
- How much work is it now, and how much does it leave for later?
- Can it be checked, and how?

## When the chosen fix fails

Do not move to the next option on the list. Go back to "Understand": the failure is new evidence, and usually the cause was not what you thought. Two failed fixes in a row mean the understanding is wrong, not that a third fix is needed.

## A short example

A page loads slowly. Understanding: one request takes four seconds, it started with last week's release, other pages are fine. Options: make the slow query faster (at the cause), cache its result (at the boundary), load that part of the page later (change the shape), drop the rarely used list that needs the query (remove the need). Direction: drop the list from the first load and make the query faster, because the cache would hide a query that stays slow for the first visitor.
