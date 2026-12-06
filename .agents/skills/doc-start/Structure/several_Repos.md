# A project of several repositories

Some projects are not one repository but a family: an application, a public website, an assets repo, a hosting repo, side by side in one parent folder. Each has its own docs. This page says how the docs of each repository make clear what it owns, what its siblings own, and where they depend on each other, so an agent working in one of them knows when the task reaches into another.

A single repository with several packages inside needs none of this: it has one docs tree.

## What every repository of the family has

| File | What it answers |
| --- | --- |
| `Descr/responsibility.md` | What this repository is responsible for, and for each sibling: what it is, what it owns instead, and what crosses the boundary |
| `Setup/internal_Repo_Paths.md` | Where each sibling is checked out on this machine, by shortcut name ([Repos convention](../Tooling/repos_Convention.md)) |
| `doc_Start.md` | Its summary names the project and the siblings in one sentence, and Responsibility is its first link |

The responsibility page is short: a reader should finish it in a minute and know whether the task belongs here.

## The responsibility page

The page is organized by repository. Each repository is named once, as a heading, and everything about it stands under that heading. No table repeats a name row after row.

1. **One sentence:** what this repository is.
2. **This repository:** a short list of the jobs it owns, each with the linker or doc where it is written.
3. **One section per sibling**, with the sibling's shortcut name as the heading:
   - what the sibling is, in a line or two, and the doc to start at inside it;
   - what it owns that a reader could expect to find here, with where it is written there;
   - each place where the two depend on each other, as one list item: what crosses the boundary (an API, a file format, a shared wording, a deployment, a build setting that reads a sibling folder), which side owns it, and what to check on the other side before changing it.
4. **A closing line** on where a fact that touches two repositories is written.

A sibling this repository only reads and must never change is called read-only in its section. A plain folder of the family that this repository depends on gets a section too, and says that it is not a repository. A connection is described in both repositories, each from its own side.

Only direct connections are listed. What two siblings do among themselves is in their own pages.

The page states the split as it is today. Why it is drawn that way (the options weighed, what moved where) is a decision and goes to `Decisions/`; the responsibility page links it.

## Rules across repositories

- **One fact, one repository.** A fact that touches two repositories is written in the one the responsibility page names as owner. The other writes one sentence and a pointer.
- **Point by shortcut name and inner path:** `` Web_Site (`Project_Manag/Docs/Architecture/forms.md`) ``. Never a relative link out of the repository and never an absolute path in prose: both break on another machine or in another checkout. The shortcut resolves in `internal_Repo_Paths.md`.
- **Our side of their topic.** When this repository has its own part in something a sibling owns (the app's side of the downloads, the website's side of the sign-up), that part gets a doc or linker here that opens by saying who owns the rest.
- **A change to a connection is made on both sides.** Change the owner first, then the sibling's use and the entry in both responsibility pages in the same piece of work. If the other repository cannot be changed now, say so in the report; do not leave the two pages disagreeing in silence.
- **A sibling has its own rules.** Before working in a sibling, read its `Project_Manag/Docs/doc_Start.md` and its agent instruction file. Its rules apply there, not this repository's.
- **A boundary that keeps being crossed gets a standing rule.** When facts of one kind are written in the wrong repository more than once, add one line to the project's own part of the agent instruction file (`AGENTS.md`): which repository owns that kind of fact, and "write it there and link it from here, never copy it".
- **A plain folder beside the repositories is named too.** A folder of the family that is not a git repository (working copies, data, backups) gets a row in `internal_Repo_Paths.md` that says it is not a repository, and a short README inside it that says what it holds.
- **Skills are not repositories.** A skill is named (the `inshallah` skill) and never listed in `internal_Repo_Paths.md`.

## The map of the whole project

Each responsibility page shows one repository's view. When the family is large (more than about four repositories or folders), or holds folders that are not repositories, one of them also carries the map of the whole: `Descr/project_Repos.md`, in the repository the others depend on most. It lists every repository and folder of the project with its role in one line and whether it is a git repository, and each sibling's responsibility page names it as the place for the full picture. A small family does not need it: its responsibility pages already cover everything.

## Creating it

`bootstrap.sh` does not write these files, because it cannot tell whether a repository has siblings. Create the responsibility page by hand when a second repository joins the project, and add the same page to the sibling in the same piece of work. Read the code and the existing docs of both sides before writing a connection: one that is guessed is worse than one that is missing.

## Templates

`Descr/responsibility.md`:

```markdown
# Descr: What this repo is responsible for

One sentence: what this repository is and what it is for.

## This repository

- A job this repository owns: [Linker or doc](../Area/linker_Area.md).

## Shortcut_Name

What this sibling is, in a line or two. Start at its `Project_Manag/Docs/doc_Start.md`.

What it owns that a reader could look for here, and where it is written there.

Where the two depend on each other:

- **A short name for the connection.** What crosses the boundary. Which side owns it. What to read or run on the other side before changing it.

## Writing a fact that touches two repositories

Write it in the repository that owns it according to this page, and leave one sentence and a pointer by the shortcut name in the other. The names resolve in [internal repo paths](../Setup/internal_Repo_Paths.md).
```

`Descr/project_Repos.md`, only in the repository that carries the map:

```markdown
# Descr: The repos of this project

One or two sentences: what the project is and which repository is its centre.

| Shortcut | Kind | Role |
| --- | --- | --- |
| Shortcut_Name | git repo | Its job in one line |
| Folder_Name | plain folder | What it holds and why it is not a repository |

Paths are in [internal repo paths](../Setup/internal_Repo_Paths.md). What each repository owns in detail is in its own `Descr/responsibility.md`.
```
