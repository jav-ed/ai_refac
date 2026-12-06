#!/usr/bin/env bash
# Bootstrap a new repo with the canonical doc-start structure.
# Safe to re-run: existing docs and folders are retained; a missing Just recipe is appended.
#
# Usage:
#   bootstrap.sh            # run in current directory
#   bootstrap.sh <path>     # run in given directory

set -euo pipefail

BOOTSTRAP_SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd -P)"
ROOT="${1:-.}"
cd "$ROOT"

create_dir() {
  local dir="$1"
  if [[ -d "$dir" ]]; then
    echo "  exists:  $dir/"
  else
    mkdir -p "$dir"
    echo "  created: $dir/"
  fi
}

create_file() {
  local path="$1"
  local content="$2"
  if [[ -f "$path" ]]; then
    echo "  exists:  $path"
  else
    printf '%s' "$content" > "$path"
    echo "  created: $path"
  fi
}

# The lines every repository ignores live in one place, Templates/gitignore_Baseline.txt (see Tooling/gitignore.md).
# A new .gitignore gets the template with its comments (its opening note, up to the first blank line, stays behind).
# An existing one gets the lines it lacks (exact-line match) as one marked block at the end, to be moved into place.
ensure_gitignore_baseline() {
  local template="$BOOTSTRAP_SCRIPT_DIR/../Templates/gitignore_Baseline.txt"
  if [[ ! -f "$template" ]]; then
    echo "bootstrap: the gitignore baseline is missing at $template; the doc-start skill folder is incomplete." >&2
    exit 1
  fi
  if [[ ! -f .gitignore ]]; then
    awk 'started; /^$/ { started = 1 }' "$template" > .gitignore
    echo "  created: .gitignore from the baseline template"
    return
  fi
  local line missing=()
  while IFS= read -r line; do
    [[ -z "$line" || "$line" == \#* ]] && continue
    grep -Fxq -- "$line" .gitignore || missing+=("$line")
  done < "$template"
  if (( ${#missing[@]} == 0 )); then
    echo "  exists:  .gitignore holds every baseline line"
    return
  fi
  # A file without a final newline would glue the first added line onto its last one.
  [[ -s .gitignore && -n "$(tail -c 1 .gitignore)" ]] && printf '\n' >> .gitignore
  {
    printf '\n# Added by the doc-start bootstrap from Templates/gitignore_Baseline.txt: move into the baseline section.\n'
    printf '%s\n' "${missing[@]}"
  } >> .gitignore
  echo "  added:   ${#missing[@]} baseline line(s) to .gitignore: ${missing[*]}"
}

echo "doc-start bootstrap in $(pwd)"

# Required folders under Project_Manag/Docs/
for area in Architecture Brand Decisions Descr Research Setup; do
  create_dir "Project_Manag/Docs/$area"
done

# Every project has a main voice file; its topic files sit beside it (see Structure/voice_Convention.md).
create_dir "Project_Manag/Docs/Brand/Voice"

# Live_Working folder
create_dir "Project_Manag/Live_Working"

# doc_Start.md under Project_Manag/Docs/
create_file "Project_Manag/Docs/doc_Start.md" "$(cat <<'EOF'
# doc_Start

*This `doc_Start.md` is the docs entry point, structured so an agent can quickly decide what to read and what to skip. It opens with a short summary of the repo and key entry-point files, then routes to each topic area through labeled links. Open a linker only when the task calls for it; the labels are written to make that decision possible without clicking.*

A short summary of the repo: what it is, what it does, and the broad shape (kind of system, primary stack, what is in scope and what is out of scope). Replace this paragraph with the actual summary.

Entry point(s): the key files an agent would need to know to orient in the code without reading anything (e.g. `src/main.js`). One line per file.

## Docs

- [Architecture](Architecture/linker_Architecture.md): structure, systems, technical layout, integration boundaries
- [Brand](Brand/linker_Brand.md): how the project speaks and looks: the main voice file with the rules every text follows, and visual identity once it exists
- [Decisions](Decisions/linker_Decisions.md): important decisions, tradeoffs, ADR-like notes
- [Descr](Descr/linker_Descr.md): what the repo or product does, domain model, conceptual descriptions
- [Research](Research/linker_Research.md): research, comparisons, external analysis
- [Setup](Setup/linker_Setup.md): local setup, environment bootstrap, install steps, internal repo path shortcuts, and external reference clone manifests

## Repo References

- [Internal repo paths](Setup/internal_Repo_Paths.md): first-party repo shortcut names and host-scoped checkout paths. Use this for repos the project owns or operates across machines.
- [External reference repos](Setup/repos_List.md): third-party or external shallow clones that belong under the gitignored `/Repos/` folder. Use this for upstream source/docs clones used as references.
EOF
)"

# Linker stubs in each required area (Brand and Setup get specialised stubs below)
for area in Architecture Decisions Descr Research; do
  linker_path="Project_Manag/Docs/$area/linker_$area.md"
  create_file "$linker_path" "$(cat <<EOF
# linker_$area

A short summary of this area: what it covers, what kinds of tasks or questions belong here, and how it fits with adjacent areas. Replace this paragraph with the actual summary.

## Docs

- [Short label that explains why to click](path/to/doc.md): description that gives the reader enough to navigate
EOF
)"
done

# Specialised linker_Brand.md: links to the voice file only; voice.md links its own topic files.
create_file "Project_Manag/Docs/Brand/linker_Brand.md" "$(cat <<'EOF'
# linker_Brand

How this project speaks and looks. The voice comes first and exists in every project; logo, fonts, colours and other visual identity are added beside it when they exist. Replace this paragraph with the actual summary.

## Docs

- [Voice](Voice/voice.md): the main voice file: who reads our texts, how we sound, the rules every text follows and the words we choose. It links the topic files in `Voice/` (one language, one subject, one kind of message). Read it before writing or changing any text a person reads.
EOF
)"

# Main voice file stub. Keep it in step with the template in Structure/voice_Convention.md.
create_file "Project_Manag/Docs/Brand/Voice/voice.md" "$(cat <<'EOF'
# Brand: Voice

*This is the main voice file: how this project speaks in everything a person reads (screens, pages, mails, notices, error messages, docs). It holds the rules every text follows. A topic that only some texts need has its own file in this folder and is linked at the end, so open it only when the task calls for it.*

Who reads our texts and how we want to sound to them. Replace this paragraph with two or three sentences.

## Rules for every text

- Replace with the first rule: one line, its reason, and a short example where that helps.

## Words we choose

| We say | Never | Why |
| --- | --- | --- |
| the word we use | the word we avoid | the reason, in a few words |

## Topics with their own file

- (None yet. Add `[Short label](topic.md): when to read it` once a topic only some texts need gets its own file.)
EOF
)"

# Specialised linker_Setup.md — already references internal_Repo_Paths.md and repos_List.md as siblings
create_file "Project_Manag/Docs/Setup/linker_Setup.md" "$(cat <<'EOF'
# linker_Setup

Local setup, environment bootstrap, install steps, first-party repo shortcuts, and the manifest of external repos that get cloned into `/Repos/` for source-code or documentation reference. Anything an engineer (or agent) needs to bring this project up on a fresh machine belongs here.

## Docs

- [Internal repo paths](internal_Repo_Paths.md): maps first-party repo shortcut names to host-scoped checkout paths. Docs should use the shortcut name in prose and link here when the absolute path matters.
- [External reference repos](repos_List.md): manifest of third-party or external repos cloned into `/Repos/` (gitignored at repo root). Lists what should be present and gives the `git clone --depth 1` command for each, so the folder can be repopulated on a fresh machine.
- [Scratch cleanup](scratch.md): manual full reset of disposable files and the four empty folders it recreates.
EOF
)"

create_file "Project_Manag/Docs/Setup/scratch.md" "$(cat <<'EOF'
# Scratch

`Scratch/` holds disposable task notes, screenshots, design previews, logs, generated fixtures, and copied source trees. Reusable code, deployment artifacts, persistent data, and durable documentation belong outside it.

Run `just scratch-clean` when work using these files has finished. It deletes every entry, including hidden files and all Markdown, then recreates empty `Agent_Tasks/`, `Audit/`, `Design/`, and `Screenshots/` folders. There are no age filters or file-type exceptions.

The command targets this repository's Scratch directory. It refuses a symlinked root and removes nested links without following their targets. It is never run automatically during setup, builds, or ordinary development. Preserve lasting findings in their owning docs before cleanup.
EOF
)"

# First-party repo path manifest under Project_Manag/Docs/Setup/
create_file "Project_Manag/Docs/Setup/internal_Repo_Paths.md" "$(cat <<'EOF'
# Setup: Internal Repo Paths

This file records first-party repo shortcut names and host-scoped full checkout paths. Use shortcut names in docs first, then resolve them here only when an absolute path matters.

Full paths can differ between hosts and clones. Before relying on a full path, verify which host you are on. If this repo has a host-detection skill such as `remote-helper`, use that convention first.

External or third-party reference clones do not belong here. Track those in `repos_List.md`.

## Repo Shortcuts

| Shortcut | Full path on `<hostname>` | Use |
|---|---|---|
| `repo_Shortcut` | `/absolute/path/to/repo` | One-line reason this first-party repo is part of this working set. |
EOF
)"

# open_Issues.md in Live_Working
create_file "Project_Manag/Live_Working/open_Issues.md" "$(cat <<'EOF'
# Open issues

Active items, in-progress work, and things to track.
EOF
)"

# Repos folder at repo root (fully gitignored) + manifest under Project_Manag/Docs/Setup/
create_dir "Repos"
create_file "Project_Manag/Docs/Setup/repos_List.md" "$(cat <<'EOF'
# Setup: External Reference Repos

Third-party or external repos cloned locally for source-code or documentation reference. The clones live in `/Repos/` at the repo root, which is fully gitignored. This file lives under `Project_Manag/Docs/Setup/` so it stays under git, and is the source of truth for what should be present in `/Repos/`. To repopulate on a fresh machine, run the clone commands below.

First-party repos do not belong here. Track those in [Internal repo paths](internal_Repo_Paths.md).

Convention: every clone uses `git clone --depth 1` and lands inside `/Repos/`. The full rules are in the `doc-start` skill (Repos convention).

## Repos

- (No repos cloned yet. Add entries in the format below as repos are added.)

<!--
- **<repo-name>**: one-line reason this is here (source code reference / documentation / both).
  - URL: https://github.com/<owner>/<repo>
  - Clone: `git clone --depth 1 https://github.com/<owner>/<repo> Repos/<repo-name>`
-->
EOF
)"

# Scratch folder at repo root (fully gitignored) + four standard subfolders.
# Created unconditionally; if a project does not use them, the empty folders
# cost nothing.
create_dir "Scratch"
create_dir "Scratch/Agent_Tasks"
create_dir "Scratch/Screenshots"
create_dir "Scratch/Design"
create_dir "Scratch/Audit"

# The baseline covers Repos/ and Scratch/ above, secrets, Generated/, language and agent-tool output.
ensure_gitignore_baseline

bash "$BOOTSTRAP_SCRIPT_DIR/install_Scratch.sh" "$PWD"

echo "done."
