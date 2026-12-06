# Release contract

The part of an app release that every stack shares: what the archive holds, how a release is named, how the runner hands it to the host, and the rules the pipeline follows. The stack pages ([Rust service](rust_Service.md), [Bun app](bun_App.md)) only add what their middle steps do. How the host installs a release is in [Host release command](Detail/host_Release_Command.md), which is developer material: operating an existing pipeline does not need it.

A repository may change any default on this page and says so in its own pipeline doc (see Repository overrides in the skill's `SKILL.md`). The rules marked **contract** are the owner's policy and change only on the owner's explicit instruction.

## The archive

One archive per release, `<name>_<release-id>.tar.gz`, with a sibling `<name>_<release-id>.tar.gz.sha256` holding one line (`<hex>  <archive file name>`).

- Plain files and folders only, rooted at `./`. No symlinks, hard links, devices or `..`. Pack with `tar --hard-dereference`, because a compressor cache may hand out hard links.
- `release.json` at the root: `{"releaseId": "...", "commit": "..."}`, plus whatever the stack needs. `commit` is the commit of the webhook that triggered the run (below).
- Runtime inputs only. Never a secret, a database, user data, a lead file or an upload. Settings and secrets live on the host and are never part of a release.
- Readable by the runtime group, writable by nobody on the host. The installer sets owners; the packager sets modes (`chmod -R u=rwX,go=rX`).
- The package step stages into a temporary folder, validates it (required files exist, no unsupported entry), packs, writes the checksum and removes the stage.

## The release id

`<UTC YYYY-MM-DDTHHMMZ>_<pNN or manual>_<8 hex of the trigger commit>`, for example `2026-11-18T0312Z_p3_8b26bfd0`. `p3` is the Woodpecker pipeline number; a run by hand says `manual`.

`02_Build` creates it once, writes it into a build record (`CI_BUILD_RELEASE_ID`, `CI_BUILD_COMMIT`) and stamps it into the build itself, so the running app can answer it at a health route. `03_Package` reads the record, `04_Deploy` and `05_Verify` read the release record the package step writes. A later step that finds a record from another trigger stops and says to run the earlier step again.

## Runner to host

The runner uploads as an unprivileged deploy user over an SSH key and may run exactly one privileged command, through sudo.

| Variable (`Config/env.env`) | Meaning |
|-----------------------------|---------|
| `CI_DEPLOY_HOST`, `CI_DEPLOY_USER`, `CI_DEPLOY_KEY` | Where and as whom the runner connects, and the key file it uses. |
| `CI_REMOTE_INBOX` | The folder the deploy user may write archives into. |
| `CI_REMOTE_RELEASE_COMMAND` | The launcher that runs the root-owned release command through sudo. |
| `CI_AUTO_DEPLOY_ENABLED` | `true` or `false`, nothing else. `false` makes a `main` push check, build and package only; `04_Deploy` and `05_Verify` print that deployment is off and succeed. A run by hand still deploys. |

- Use `ssh -o BatchMode=yes -o IdentitiesOnly=yes -o ClearAllForwardings=yes -i "$CI_DEPLOY_KEY"` and the same options for `scp`: no prompts, no agent keys, no forwarding.
- Every value that goes into a remote command line is checked first for plain characters (`^[A-Za-z0-9._/@:-]+$`) and for a leftover `__SET_*__` placeholder.
- `04_Deploy` runs `<release-command> install --archive <inbox>/<file> --checksum <inbox>/<file>.sha256 --release-id <id> --commit <sha>`. `05_Verify` runs `<release-command> status --expect-release <id>` and may add one request to the app's public health route.

## Working-directory policy (contract)

CI runs the existing working directory (`skip_clone: true`, `CI_REPO_PATH` in `.woodpecker.yml`) and builds the files that are on disk. It never clones, fetches, pulls, checks out, resets, cleans or stashes, never creates a worktree and never requires a clean tree or a `HEAD` equal to the webhook. A developer keeps working in that folder and the run accepts edits made before or during it.

`CI_COMMIT_SHA` therefore names the trigger, not a snapshot: the archive checksum identifies the bytes. A run by hand reads `git rev-parse HEAD` read-only for the label.

It uses the tools already on the runner and never installs, upgrades or selects a tool. A missing tool stops `00_Preflight` with the command that installs it outside the pipeline. The one thing a pipeline may install is the application's own locked packages.

## How many old versions stay (default)

Small numbers on purpose. A release is a full copy, so the count is the whole cleanup policy.

| Where | Default | Why |
|-------|---------|-----|
| Releases on the host | 3: the active one and two older. 2 is a fine floor; 1 means no quick rollback, because the previous release is the rollback target. | An older release often cannot run against a newer database, so a third backup rarely helps. |
| Archives on the runner | 1: the package step deletes the older `<name>_*.tar.gz` and its checksum before writing the new one. | The host keeps the history; the runner only needs the file it is about to upload. A step that never deletes grows without end. |
| Uploaded files in the host inbox | 0: the installer removes the archive and checksum after a successful unpack. | They are a copy of what is in `releases/`. |
| Data backups taken before an install | A few (5), root-only. | They may hold personal data. |
| Runner caches (`target/`, the compressor cache) | Check now and then. | They grow with every dependency and asset change; remove them when they are large. |

Pruning on the host runs last, after the new release answers its health check, and never removes the active release.

## Check before the first push

- `00_Preflight` through `03_Package` pass by hand with an empty environment (`env -i HOME=<empty folder> PATH=/usr/bin:/bin <script>`): the local backend has no interactive shell state.
- The archive unpacks into a throwaway folder and the app starts from it with the host's runtime, not the runner's.
- `04_Deploy` and `05_Verify` are tried by hand against the host before `CI_AUTO_DEPLOY_ENABLED` is set to `true`.
