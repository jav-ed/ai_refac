# Navigation-first: a short overview that links to the detail

A reader, often an agent, arrives with one task and needs one topic out of many. Navigation-first means that at every level the reader first meets a short overview: it says what is here and names each part with a label good enough to decide without opening it. The reader then opens only the part the task needs. The usual name for this elsewhere is progressive disclosure.

This page owns the method: why it works, its parts, where it applies beyond folders, and when a split does not pay. Folder trees are one use of it; docs, skills, code and tools are others.

## Why it works

Take twenty topics of fifty lines each, of which the task needs one.

| Structure | What the reader loads | Lines |
| --- | --- | --- |
| One file with everything | all twenty topics | about 1000 |
| An overview that links to twenty files | the overview and one topic | about 80 |
| An overview, a sub-overview, then the topic | two overviews and one topic | about 110 |

The nested path costs one more read and is still nine times cheaper than the single file. For an agent the gain is larger than the numbers show: text that is loaded and not needed is not neutral, it competes with the text that is needed and makes decisions worse.

Each step down costs one read. A step is worth it when it lets the reader skip more than it costs.

## The parts

1. **An overview at every level.** It is short, says what the area is and what its parts have in common, and lets a reader who needs nothing here leave at once.
2. **Labels carry the decision.** A folder name, a file name, a link description, a heading: each says what kind of task or question belongs behind it. A label the reader must open to understand has failed. Labels matter more than the split itself: a flat file with sharp headings beats a deep tree with vague names.
3. **The common case is inline.** What most readers need sits in the overview itself. Only the rest is one link away.
4. **One home per fact.** A fact lives in one place and everything else links to it, so the reader never has to compare two copies.
5. **Nesting is fine.** Depth is cheap when every level is short and tells the reader where to go next. It is expensive only when the reader must open things to find out what they are.
6. **The same shape at every level.** A part that comes to hold several topics becomes an overview with parts of its own.

## Where it applies

The structure differs, the method is the same: find what plays the overview and make its labels carry the decision.

| Structure | The overview | The labels |
| --- | --- | --- |
| A folder tree | the parent folder: its name says what the children share | folder and file names ([Grouping and names](grouping.md), [Ownership and boundaries](ownership.md)) |
| A project's docs | the docs entry file, then one linker per area | link descriptions (the `doc-start` skill) |
| A skill | `SKILL.md`: orientation, the common case, links | the frontmatter description and link descriptions (the `skill-writer` skill) |
| One long document | its opening summary | headings; a section that is needed alone becomes its own file |
| A feature's code | the entry file: reading it explains the work, its imports hold the detail | file, function and export names |
| A code folder far from the docs | a pointer `readme.md` of a few lines | its one link to the doc that owns the topic |
| A tool with many commands | `--help` or `just --list` | command names and their one-line descriptions |
| An agent's instruction file | a few standing rules | the skills and docs it names, each with when to read it |
| Notes, memory or a task list | an index with one line per entry | the index line; the entry itself is its own file |
| A report or an answer to a person | the result in the first lines | headings and the names of attached files |
| A menu or a settings screen | the menu | the words on each entry |

## When a split does not pay

- **Read together, kept together.** Two parts that every reader opens together belong in one file. Splitting them adds a read and saves nothing.
- **Small stays flat.** Thirty lines need no overview and no subfolder.
- **No atoms.** Ten files of one paragraph each force ten decisions. Group what travels together.
- **No split without labels.** A tree with vague names is worse than the flat file it replaced, because the reader pays for every step and still cannot skip.
- **A count is a signal, not a rule.** More than nine direct files in a folder, or a document of several hundred lines that holds topics needed separately, is a reason to look. What is found decides.

## The check

Give the overview alone to a reader with one task. Can they name the single thing to open next? Can a reader who needs nothing here tell so and leave? If both answers are yes at every level, the structure is navigation-first.

## Related guidance

- [Grouping and names](grouping.md): the method applied to folders: repeated prefixes, crowded and single-file folders, names that carry the decision.
- [Ownership and boundaries](ownership.md): where a responsibility belongs, so that each fact has one home.
- The `doc-start` skill: the method applied to a project's docs (entry file, linkers, leaf docs).
- The `skill-writer` skill: the method applied to a skill (`SKILL.md` and its pages).
