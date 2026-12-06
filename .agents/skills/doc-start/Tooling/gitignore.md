# Gitignore

What a repository's `.gitignore` holds: a baseline that is the same in every repository whatever its stack, the few lines only one stack or one project needs, where generated files go, how the machine-wide ignore file fits in, and how to check that nothing generated is tracked. Open it when bootstrapping a repo, when `git status` shows a folder a tool or a build left behind, or when a generated or cache file turns up in a commit.

## The baseline: every repository, any stack

The exact lines, one comment per group, are in the [baseline template](../Templates/gitignore_Baseline.txt). `Code/bootstrap.sh` writes it into a new `.gitignore` and adds the lines an existing one is missing. A repository that did not bootstrap copies the template by hand.

| Group | Why it is in every repository |
|---|---|
| `/Repos/`, `/Scratch/` | Third-party clones ([Repos convention](repos_Convention.md)) and disposable agent output ([Scratch cleanup](scratch_Cleanup.md)). |
| `.env`, `.env.*`, `!.env.example` | Local secrets. The example file that documents the variables stays tracked. |
| `Generated/` | Files a script rebuilds (see "Generated files" below). |
| Python, Rust, Node output | Caches, virtual environments, package metadata, `target/`, `node_modules/`. |
| Agent tools | Per-machine working folders (`.impeccable/`, `.playwright*`, `.hyperframes/`) and the program the impeccable skill downloads (about 20 MB). |
| Operating system and editors | `.DS_Store`, `Thumbs.db`, swap and backup files. |

The language lines are in the baseline even for a repository without that language, and this is deliberate. A repository that never runs Python never produces `__pycache__/`, so the line costs nothing. A web project that later gains one Python helper is covered before the helper's first run, instead of after its caches were committed.

A line without a leading slash matches at any depth: `__pycache__/` catches the cache in every folder, however deep. That is how the baseline writes caches, build output and tool folders, which can appear anywhere. A leading slash anchors a line to the repository root. The baseline anchors only `/Repos/` and `/Scratch/`, which exist at the root alone: unanchored, they would also hide a nested folder of the same name that holds tracked code.

## Lines for one stack or one project

A name that is build output in one stack can be real source in another, so it stays out of the baseline. Add it in its own section below the baseline when the repository has that stack, together with the folders only this project uses:

| Stack or need | Lines |
|---|---|
| JS or TS site or app | `dist/`, and the framework's own folder (`.astro/`, `.next/`, `.svelte-kit/`) |
| Flutter or Android | `.dart_tool/`, `build/`, `.gradle/`, `local.properties` |
| A project with heavy downloads | the one folder the project names for them (`Cache/`) |

No blanket rules for a tool's sake (`*.json`, `*.bin`, `bin/`, `assets/`): they hide tracked files in repositories that need them.

## Generated files

A file that a script rebuilds from tracked sources is not committed. It changes with every run, its diff repeats the diff of its sources, and every old copy stays in history for every clone. Put it in a folder named `Generated/` beside the sources it is built from. The name tells a reader it is built, never edited and not meant to be read whole, and the baseline ignores it.

Document the command that rebuilds it next to its sources. A reader in another repository or a CI job runs or requires that command, and fails with a clear error when the file is missing.

Two kinds of generated file are committed on purpose:

- A lockfile (`uv.lock`, `Cargo.lock`, `bun.lock`), because it pins what gets installed.
- A frozen result kept as a record (a study's final numbers), written once and never rebuilt.

## The machine-wide ignore file

Git also reads one ignore file for every repository on the machine: the file `git config --global core.excludesFile` prints, or git's default `~/.config/git/ignore` when that prints nothing. Copying the baseline's language, tool and operating-system lines there keeps a brand-new repository clean before it has its own `.gitignore`.

It is a safety net, never a replacement. A clone on another machine, a CI runner or another person sees only the repository's own lines, so the baseline stays in every repository. Leftovers of a tool only this machine uses may live in the machine-wide file alone.

## Where the lines go

- The baseline sits together near the top, and stack lines come in their own section below it. Do not scatter the lines, and do not paste them after a "keep last" block or a safety net, where they sit outside the sections a reader checks.
- Git uses the last matching rule, so a re-include (`!pattern`) goes below the rule it overrides.
- On an existing file, bootstrap appends the missing lines as one marked block at the end. Move that block into the baseline section afterwards. It matches lines exactly, so a line the repository spells differently (`Scratch/` instead of `/Scratch/`) gets a second copy. Keep the one you mean and delete the other, and check with `git ls-files -ci --exclude-standard` that nothing tracked became ignored.

## Checking and untracking

- `git ls-files -ci --exclude-standard` lists the tracked files that the current rules would ignore. Each one was committed before its line existed.
- `git check-ignore -v <path>` names the file and line of the rule that matches a path.

An ignore line does not untrack a file that is already committed: it stays tracked and keeps showing changes. Stop tracking it with `git rm --cached <path>` (the file stays on disk), then commit. A file that is already in history needs more than an ignore line: the history has to be rewritten, which is the owner's decision, so report it instead of doing it.

After the first run of any tool that downloads a program or writes a new dot-folder, look at `git status` once and ignore what it left.
