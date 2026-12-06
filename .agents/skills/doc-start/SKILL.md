---
name: doc-start
description: Writes and reorganizes repository documentation the navigation-first way, with doc_Start.md, topic linkers, short summaries and leaf docs of one topic each, including the project's main voice file under Brand/Voice and the responsibility page of a repository that belongs to a project of several repositories. Use when scaffolding or maintaining the documentation map, writing or splitting a doc, setting up the voice file, documenting what a repository owns and how it depends on its sibling repositories, or handling the disposable Scratch tooling.
---

# doc-start

Write docs so an agent can orient itself without being forced to read everything. The docs system is a map: `Project_Manag/Docs/doc_Start.md` gives the agent enough overview to decide what is relevant, and each linker file does the same for its sub-area. The agent navigates the system, it does not consume it. This skill is written the same way: SKILL.md holds the orientation and the common case, and each further topic is one page reached through a labelled link.

## The principle: navigation-first, not dump-first

An agent with one task needs one topic out of many, and every irrelevant doc it loads competes with the relevant ones and degrades its decisions. So the docs must give the agent an easy time deciding what to read and what to skip, and what is not loaded must still be findable through good labels. The system must:

1. Give enough orientation upfront, at every level, that the agent understands the area.
2. Inline a summary at the top of `doc_Start.md` and every linker file, so the most-used context comes for free.
3. Route the long tail through clearly-labeled links, so the agent can decide what to load without opening the file.
4. Keep every doc short enough to read whole. A leaf doc opens with a short summary of what it owns and covers one topic. One that comes to hold several topics needed separately is split, not extended: it becomes a folder with a linker or a short main file, and one file per topic. Nesting like this is welcome, because two or three short files in a row are far cheaper to read than one file of a thousand lines.

The load-bearing piece is the labels, not the file split. A flat doc with sharp labels beats a deeply nested doc with murky ones every time.

The method is not special to docs. The `file-tree-optimization` skill owns it in general: why it works, where else it applies (folders, skills, code, tools, notes, reports) and when a split does not pay. This skill applies it to docs.

## Doc system structure

The entry file, then one linker per area, then the leaf docs. An area that grows nests further through sub-linkers:

```
repo-root/
├── Repos/                                # third-party clones, fully gitignored
├── Scratch/                              # throwaway outputs, fully gitignored
│   ├── Screenshots/                      # playwright screenshots
│   ├── Design/                           # design references, mockups
│   ├── Audit/                            # audit reports, snapshots
│   └── Agent_Tasks/                      # agents' task files (the `task` skill)
└── Project_Manag/
    ├── Docs/
    │   ├── doc_Start.md                  # docs entry point: summary + routing
    │   ├── Architecture/                 # required
    │   │   ├── linker_Architecture.md    # area summary + links to leaves
    │   │   ├── leaf_doc_a.md
    │   │   └── leaf_doc_b.md
    │   ├── Brand/                        # required
    │   │   ├── linker_Brand.md           # area summary + link to the voice file
    │   │   └── Voice/
    │   │       ├── voice.md              # main voice file: the rules every text follows
    │   │       └── <topic>.md            # one file per topic only some texts need
    │   ├── Decisions/                    # required
    │   ├── Descr/                        # required
    │   │   └── responsibility.md         # only in a project of several repos: what is here, and each sibling in its own section
    │   ├── Research/                     # required
    │   ├── Setup/                        # required
    │   │   ├── linker_Setup.md
    │   │   ├── internal_Repo_Paths.md    # first-party repo shortcuts + host-scoped paths
    │   │   ├── repos_List.md             # external/reference repos in /Repos + clone commands
    │   │   └── visual_Testing.md         # webpage projects only: playwright + scratch usage
    │   └── Investigation/                # optional
    └── Live_Working/
        └── open_Issues.md                # required
```

`doc_Start.md` lives at `Project_Manag/Docs/doc_Start.md`, never at the repo root, so its link paths are relative to `Project_Manag/Docs/` (e.g. `Architecture/linker_Architecture.md`). Topic-area docs live under `Project_Manag/Docs/<Area>/` as siblings of `doc_Start.md`. Each area gets its own `linker_<Area>.md`, and a sub-area can have its own linker. Before creating, splitting or regrouping docs folders, read the `file-tree-optimization` skill: it owns the rules for grouping, naming and when a crowded folder needs subfolders. This skill only says which docs areas exist. For what each folder is for, see [Folder guidance](Structure/folder_Guidance.md).

What else belongs to the system:

- **Voice, in every project:** `Project_Manag/Docs/Brand/Voice/voice.md` is the main voice file: how the project speaks in everything a person reads, from screens and mails to error messages and the docs. It holds a summary and the rules every text follows. A topic that only some texts need (one language, one subject, one kind of message) gets its own file beside it, linked from `voice.md`. `linker_Brand.md` links to `voice.md` only. See [Voice convention](Structure/voice_Convention.md).
- **Pointer readme, optional:** a folder in the code tree may carry a `readme.md` of an H1 and three to five lines that links to the one doc covering that code. It holds no content of its own. See [Pointer readme](Structure/pointer_Readme.md).
- **A project of several repositories:** each repository of the family has `Descr/responsibility.md`: what it owns, then one section per sibling, named once, with what that sibling owns and where the two depend on each other. A sibling is pointed to by its shortcut name and the path inside it, never by a relative link or an absolute path. See [Several repositories](Structure/several_Repos.md).
- **Repo references:** first-party repos get shortcut names with host-scoped paths in `Setup/internal_Repo_Paths.md`; third-party reference repos are shallow clones under gitignored `Repos/`, with their clone commands in `Setup/repos_List.md`. See [Repos convention](Tooling/repos_Convention.md).
- **Scratch:** `Scratch/` at the repo root is disposable and gitignored. `just scratch-clean` empties it and recreates its four standard folders. Nothing durable may depend on Scratch files. See [Scratch cleanup](Tooling/scratch_Cleanup.md).
- **Gitignore:** every repository ignores the same baseline whatever its stack: `/Repos/`, `/Scratch/`, local secrets, `Generated/` for files a script rebuilds, Python, Rust and Node output, agent-tool state and operating-system leftovers. A few lines for its own stack come below it. See [Gitignore](Tooling/gitignore.md).
- **Webpage projects only:** `Setup/visual_Testing.md` says how the agent runs visual tests against the dev server. Other projects do not create it. See [Webpage setup](Structure/webpage_Setup.md).

## Starting a new repo

These must be present: the required folders (`Architecture`, `Brand`, `Decisions`, `Descr`, `Research`, `Setup`), `Project_Manag/Docs/doc_Start.md`, `Brand/Voice/voice.md`, `Setup/internal_Repo_Paths.md`, `Setup/repos_List.md` and `Live_Working/open_Issues.md`. `Investigation/` is added only when the project has material for it, `visual_Testing.md` only on webpage projects, `Descr/responsibility.md` only when the repository has sibling repositories.

The user can run `Code/bootstrap.sh` to create the full scaffold, including the Brand linker and the voice file stub, the four Scratch folders, the cleanup helper and Just recipe, `Setup/scratch.md`, and the gitignore baseline (a new `.gitignore`, or the missing lines added to an existing one). It is safe to re-run: existing files and Just recipes are retained, and it never invokes cleanup. The agent can create missing pieces by hand, but runs the bootstrap script only when explicitly asked.

## Writing rules (common case)

These are the rules used in nearly every doc-start task. The full ruleset including style conventions is in [Writing rules](Writing/writing_Rules.md).

- `doc_Start.md` and every linker file open with a summary of the area before the link list. They are not pure indexes.
- A leaf doc opens with a short summary of what it owns and covers one topic (point 4 of the principle).
- Every link uses `[Short label](path.md): description rich enough for the reader to decide without clicking`. Use a colon, never an em-dash.
- Link descriptions are not limited to one line. One line when one line covers it, five lines when the topic genuinely needs five. Clarity for navigation, not brevity.
- When a sub-folder has its own linker, the parent links to that sub-linker, not its leaves. The parent points to the door, the sub-linker handles the room.
- Name a skill (the `coding` skill), never give its path. The agent knows skills by name, and a skill is not a repository.
- Do not dump every doc into `doc_Start.md`. Include only what helps the reader decide where to go next.
- Do not impose a reading order ("start here first") unless the user explicitly asks for one.

## File and folder naming

`.md` files use lowercase first letter (`writing_Rules.md`, `linker_Architecture.md`). Folders use uppercase first letter (`Architecture/`, `Project_Manag/`). For the full naming convention, see the `coding` skill.

## Navigation

Each page is one topic. The folders group them by purpose.

**Writing: how a doc is written and checked**

- [Writing rules](Writing/writing_Rules.md): the full numbered ruleset for `doc_Start.md`, linkers and leaf docs, and the style conventions: no em-dashes, *inshallah* usage, H1 sibling consistency.
- [Process](Writing/process.md): step-by-step process for creating new docs and for editing or verifying an existing linker.
- [Failure modes](Writing/failure_Modes.md): pure-index linkers, leaf enumeration, dumping into `doc_Start.md`, a leaf that became a dump, vague labels, stale linkers, a readme that becomes the doc, voice rules without a home, duplicate content, and other ways the navigation-first pattern gets misapplied.

**Structure: which docs and folders exist**

- [Folder guidance](Structure/folder_Guidance.md): the canonical top-level folders under `Project_Manag/Docs/` and what each is for, the difference between `Research` and `Investigation`, `Live_Working/`, and the four Scratch subfolders.
- [Voice convention](Structure/voice_Convention.md): the main voice file every project has at `Brand/Voice/voice.md`: what it holds (summary, the rules for every text, links to topic files), when a topic such as one language or one subject gets its own file in `Voice/`, how the Brand linker, `doc_Start.md` and pointer readmes link to it, what to do when a project's voice rules live elsewhere, and the template the bootstrap script writes. Read it before creating, splitting or moving a voice file.
- [Pointer readme](Structure/pointer_Readme.md): the optional few-line `readme.md` in a code folder that links to the doc covering that code: what it holds, where one is worth adding, how to keep it from turning into a doc, how it differs from a root `README.md`, and an example.
- [Several repositories](Structure/several_Repos.md): a project that is a family of repositories side by side (an app, a website, an assets repo): the `Descr/responsibility.md` every one of them has (this repository's jobs, then one section per sibling with what it owns and each connection), how to point to a sibling (shortcut name and inner path), where a fact that touches two repositories is written, changing a connection on both sides, the optional map of the whole project, and both templates. Read it before documenting a dependency on another repository or adding a doc that may belong to a sibling.
- [Webpage setup](Structure/webpage_Setup.md): convention for webpage projects only. Defines `Project_Manag/Docs/Setup/visual_Testing.md` (playwright-cli usage, dev-server check, `Scratch/` subfolders for screenshots, design references, audits) and the `playwright-cli install --skills` self-install step.

**Tooling: what sits beside the docs**

- [Repos convention](Tooling/repos_Convention.md): the rules for first-party repo shortcuts in `internal_Repo_Paths.md` and external/reference clones in `Repos/` with `repos_List.md`: host-scoped path records, `--depth 1` shallow clones, gitignore pattern, manifest format, when to add a repo, and `gh` recipes for finding URLs and discovering docs-only sibling repos.
- [Scratch cleanup](Tooling/scratch_Cleanup.md): the `just scratch-clean` command: installing it into a new or an existing repository, what an existing Scratch folder needs first, the cleanup contract (what is deleted, what is refused), and the verification script.
- [Gitignore](Tooling/gitignore.md): what every repository's `.gitignore` holds and why. It covers the baseline that is the same for any stack (doc-start folders, secrets, `Generated/`, Python, Rust and Node output, agent tools, operating-system leftovers; caches and build output match at any depth, the two doc-start folders at the root only) and the lines only one stack or one project needs (`dist/`, `.astro/`, `build/`, `Cache/`). It also covers why a file a script rebuilds goes into `Generated/` and is not committed (lockfiles and frozen results are), how the machine-wide ignore file fits in without replacing the repository's own, where the lines go, how to find tracked files the rules ignore (`git ls-files -ci --exclude-standard`), and untracking. Read it when bootstrapping, when `git status` shows a folder a tool or build left, or when a generated or cache file turns up in a commit.

**Templates: text to copy**

- [doc_Start template](Templates/doc_Start_Template.md): scaffold for the repo entry point.
- [Linker template](Templates/linker_Template.md): scaffold for sub-area linker files.
- [Gitignore baseline](Templates/gitignore_Baseline.txt): the lines every repository's `.gitignore` holds, grouped with one comment each. `Code/bootstrap.sh` writes it into a new repo and adds missing lines to an existing one.
