---
name: task
description: "Keeps big or several tasks in one short file in Scratch/Agent_Tasks/, with the tasks as an outline and, where useful, the requirements they must meet beside them. The agent writes them down instead of holding them in mind and works through them one at a time, each with the time it needs. Use when the user gives several tasks at once, sends another task while one is in progress, asks for a task file, or the work grows too big to hold in mind."
---

# task

Big work does not fit in your head, and a list held in mind gets rushed: every task waits, so each one gets less than it needs. This skill gives you an efficient place to store tasks instead. Write them down, then work on one task after the other. You can focus fully on the current task, because the rest is safe in the file, and each task inshallah gets its own time.

A new message while you work is usually a new task rather than a new direction. A good habit: write it into the file, say in one line that it is noted, and go back to what you were doing. You work through the list instead of reacting message by message.

Everything below is a suggestion for how the file can look and be used. Shape it the way the work needs.

## A file that works well

```markdown
# Header flag and skills

## Requirements

- R1 Name skills only, never their path.
- R2 Motion follows DESIGN.md.

## Tasks

### 1 Skills (first)

- 1.1 Rename the old skill in the vault (R1)
  - 1.1.1 Update every skill that mentions it
  - 1.1.2 Swap the mandatory list
- 1.2 Explain how a task file is written

### 2 Header

- 2.1 Fix the header flag on small screens (R2)

## Noticed

- The mobile menu flickers on open.
```

- **Tasks:** an outline, like a document's chapters and sections. Categories when there are several big tasks, in the order you will take them; the big tasks inside them (`1.1`); their parts below (`1.1.1`) as the work shows them.
- **Requirements, when they help:** what the user asked for that you might otherwise lose, such as a decision, a limit or an exact wording. Often a requirement is clear already and needs no line, or a link to where it lives (DESIGN.md, a doc) says it best. A number (R1) lets several tasks point to one requirement instead of repeating it.
- **Noticed:** what you find yourself, such as a bug seen in passing or a follow-up. These usually wait for the user's yes before they become tasks.

## From a long message to the file

When the user tells a long story, the file is where you sort it. A path that often works:

1. Draw out the requirements: what has to hold for the work, whatever the task.
2. Draw out the big tasks.
3. Group them into categories when there are several, and give the categories an order: which one to start with.
4. Inside the category you are working on, go as deep as it helps: subcategories, sections, subtasks, smaller steps.

The deeper levels go into the file now when they matter enough that you might lose them. Most of them you find while working, so the file grows with the work: it is iterative, not a plan made up front.

## Writing it

- Bullets that come to the point: what is to be done, not how it came up.
- The big task and its direction are usually enough at first. Files, steps and their order rarely need writing down. A task that grows to twenty lines has often turned into a plan.
- What goes in is your judgment. One way to check: could you pick the work up again from the file alone?
- Keeping numbers stable (no renumbering) keeps `(R2)` and `1.1.2` pointing at the same thing.
- The file is a to-do list. Results fit better in your reply, lasting facts in the docs.

## Creating the file

A good moment is when the user asks for one, gives several tasks at once, or sends a second task while you work.

- **Path:** `Scratch/Agent_Tasks/<topic>_<id>.md`, from the repository root. A short topic in the repository's file naming (`header_Flag`) and four random hex characters (`openssl rand -hex 2`) keep two agents on the same topic apart.
- **Whose file:** other agents keep their files in the same folder. Leave theirs alone unless the user asks, and keep using your own when you resume your work.

## Working through it

- One task at a time: finish it, or reach a safe point, before the next.
- A finished task can leave the file with its parts, and a requirement once no open task needs it.
- Looking at the file when you finish a task and before you end your turn catches tasks that arrived meanwhile.
- Order: the user's order first; otherwise quick or blocking tasks often go first.
- When a message contradicts the current work or changes its order, reach a safe point, say in one line what changed, update the file and follow the newest instruction. If two instructions clash and it is unclear which wins, ask.
- When the tasks are done, tell the user what is still under "Noticed". The file can go once nothing is left.
