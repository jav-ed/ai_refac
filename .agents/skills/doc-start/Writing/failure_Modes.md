# Failure modes

Ways the navigation-first pattern gets misapplied to repo docs.

## Pure-index linker

A linker file that opens straight into a list of links, with no summary of the area. The reader is forced to open every link to know what is relevant. Every linker (and `doc_Start.md`) opens with a short summary first, so the reader can skip the whole area when it does not apply.

## Leaf enumeration in a parent

When a sub-folder has its own linker, the parent should point to that sub-linker, not list every leaf inside it. Enumerating leaves in the parent rots fast (every new leaf needs an update in two places) and pushes the routing decision back to the parent instead of the area that owns it. The parent points to the door, the sub-linker handles the room.

## Dumping into doc_Start.md

`doc_Start.md` is not a sitemap of every doc in the repo. Including everything makes the entry page longer to scan and gives no signal about what to read first. Include only what the agent needs to decide where to go next; route everything else through linkers.

## Leaf that became a dump

A leaf doc that keeps receiving every new fact about its area until it holds many topics and runs to hundreds of lines. An agent that needs one of those topics must load all of them. The pattern was applied to the linkers and stopped one level too early. Split it: the file becomes a folder with a linker or a short main file, and each topic that is needed by itself gets its own file. Keep together what is always read together, and leave a short doc alone; the `file-tree-optimization` skill says when a split does not pay.

## Vague link descriptions

"See the architecture doc" is not a description, it is an invitation to open the file. The reader needs to know what kinds of tasks or questions belong behind the link before clicking. Bad labels make a well-organized doc tree worse than a flat one, because the cost of routing rises without the benefit of skipping irrelevant material.

## Imposed reading order

"Start here first" or "read these in order" takes agency away from the reader. The agent already knows what task it is on and does not need to be told the order. Only impose a reading order when the user explicitly asks for one.

## Stale linkers

Linkers rot when docs are added, renamed, or moved without updating the linker. Before trusting or editing an existing linker, glob the folder it lives in, verify each entry still points to a real file, and verify each sibling doc is listed. Spot-check that descriptions still match what the linked file actually contains.

## Readme that becomes the doc

A pointer `readme.md` in the code tree that collects steps, commands, measurements or decision history because it sits next to the files. It then competes with the docs tree, no linker routes to it, and it drifts from the doc that owns the topic until the two disagree. A pointer is an H1 and three to five lines of links ([Pointer readme](../Structure/pointer_Readme.md)): move the content into the docs tree, where a linker can route to it, and leave the pointer behind. The twin failure is a pointer whose target has moved. A change that moves or renames a doc fixes the pointers to it in the same change, like a linker.

## Voice rules without a home

Rules about how the project writes (a word it never uses, how it addresses the reader, how a language is spelled) scattered over architecture docs, decisions and code comments, or a second voice doc beside `Brand/Voice/voice.md`. A writer then finds one rule and misses the others. The main voice file owns the rules for every text, a topic file in `Voice/` owns one topic, and everything else links there. See [Voice convention](../Structure/voice_Convention.md).

## The same fact in two repositories

In a project of several repositories, a fact about a shared boundary (an API, a wording, a file format) written out in both, or written in the one that only uses it. The copies drift, and an agent in one repository changes its side without knowing the other exists. The owner named in `Descr/responsibility.md` writes the fact; the other side keeps one sentence and a pointer by shortcut name, and both list the connection. See [Several repositories](../Structure/several_Repos.md).

## Duplicate content

The same explanation copied into two files. Each copy then has to be maintained, and copies drift. One file owns a topic; everywhere else, link to it.
