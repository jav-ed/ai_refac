# Folder Guidance

The doc system lives under `Project_Manag/`, split into two top-level folders:

- `Project_Manag/Docs/`: reference material (Architecture, Decisions, etc.)
- `Project_Manag/Live_Working/`: active work and ongoing planning

Two more folders sit at the repo root: `/Repos/` for shallow clones of third-party repos, and `/Scratch/` for throwaway agent-generated outputs. Both are fully gitignored. See "Outside Docs/" below.

## Docs/ subfolders

| Folder | Required? | Use for |
|---|---|---|
| `Architecture` | required | Structure, systems, technical layout, integration boundaries |
| `Brand` | required | How the project speaks and looks. `Brand/Voice/voice.md`, the main voice file, exists in every project; topic files sit beside it in `Voice/`. Logo, fonts, colours and other visual identity are added beside `Voice/` when they exist. See [Voice convention](voice_Convention.md) |
| `Decisions` | required | Important decisions, tradeoffs, ADR-like notes. Also the home of the override maps of skills that need project customization: `Decisions/<Skill_Name>/linker_<Skill_Name>.md`, which links to the documents that own each rule |
| `Descr` | required | What the repo or product does, domain model, conceptual descriptions. In a project of several repositories also `responsibility.md`: what is here, and one section per sibling with what it owns and the connections ([Several repositories](several_Repos.md)) |
| `Research` | required | Quick lookups, online finds, lightweight external content gathered for context |
| `Setup` | required | Local setup, environment bootstrap, install steps. Also home to `internal_Repo_Paths.md` for first-party repo shortcuts and `repos_List.md` for external clones in gitignored `/Repos/` |
| `Investigation` | optional | In-depth study of a tool, system, or topic. Sustained work that can grow its own subfolder structure |

The six required folders exist on every repo from bootstrap. The optional folder is added only when the project has material in that category.

`Research` vs `Investigation`: `Research` is for quick, lightweight external lookups (a few links or excerpts gathered for context). `Investigation` is for sustained, in-depth study of a single subject and can grow its own internal subfolder structure as the work develops. Read the `file-tree-optimization` skill before adding the first subfolder.

## Live_Working/ contents

| File | Required? | Use for |
|---|---|---|
| `open_Issues.md` | required | Active items, in-progress work, things to track |

Add other files in `Live_Working/` as the project's active-work needs grow (task pools, sprint plans, etc.).

## Outside Docs/

- **First-party repo paths:** `Project_Manag/Docs/Setup/internal_Repo_Paths.md` maps shortcut names to host-scoped checkout paths. Docs use the shortcut name in prose and link to this file when an absolute path matters.
- **`/Repos/` at the repo root:** shallow clones of external or third-party repos used as reference. Nothing in it is tracked; the tracked list of what belongs there is `Project_Manag/Docs/Setup/repos_List.md`. First-party repos do not belong in it.
- **`/Scratch/` at the repo root:** disposable, agent-generated output, emptied by `just scratch-clean`. Nothing durable may depend on it.

The rules for the first two are in [Repos convention](../Tooling/repos_Convention.md), the cleanup command and its contract in [Scratch cleanup](../Tooling/scratch_Cleanup.md).

The four standard Scratch subfolders, recreated empty by the cleanup:

| Subfolder | Use for |
|---|---|
| `Scratch/Agent_Tasks/` | Agents' task files: the to-do lists the `task` skill keeps |
| `Scratch/Screenshots/` | Playwright (or other) screenshots of the running app |
| `Scratch/Design/` | Design references and mockups pulled in for visual comparison |
| `Scratch/Audit/` | Audit reports and snapshots (accessibility, performance, etc.) |
