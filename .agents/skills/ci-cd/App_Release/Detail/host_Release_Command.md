# Host release command

Developer background. Read it when writing a new host release command, changing how a release is installed, checked or rolled back, or debugging an install that failed on the host. Running an existing pipeline, reading its output or triggering a release does not need it: use [App release](../linker_App_Release.md) and the repository's own pipeline doc.

The host side of an [app release](../release_Contract.md) is one root-owned script, installed by hand once (a setup script, never the pipeline), plus a one-line launcher and a sudoers entry. A release archive never updates them.

## Pieces on the host

```text
<runtime-root>/
|-- inbox/                   # the deploy user uploads here
|-- releases/<release-id>/   # unpacked releases, root:<runtime-group>, read-only to the service
|-- current -> releases/<id> # the active release; the service unit starts from here
`-- config/                  # settings and secrets, never part of a release
/usr/local/sbin/<name>-release    # the root-owned script
/usr/local/bin/<name>-release     # launcher: exec sudo -n /usr/local/sbin/<name>-release "$@"
/etc/sudoers.d/<name>-deploy      # <deploy-user> ALL=(root) NOPASSWD: /usr/local/sbin/<name>-release *
```

The deploy user can run that one command as root and nothing else. The script refuses to run when its caller is neither the deploy user nor the named operator.

## Subcommands

`install --archive PATH --checksum PATH --release-id ID --commit SHA`, `status [--expect-release ID]`, `rollback --release-id ID`, `logs`. Anything else prints the usage and exits 2.

## What `install` does, in order

Each refusal is a hard error that names the reason, and nothing has changed before the switch.

1. Takes a lock (`flock`, non-blocking): one release operation at a time.
2. Checks the release id against `^[0-9]{4}-[0-9]{2}-[0-9]{2}T[0-9]{4}Z_(p[0-9]+|manual)_[0-9a-f]{8}$` and the commit against a full 40-character SHA. Refuses an id whose folder exists.
3. Takes the archive and checksum only as absolute paths to regular, non-symlink files whose `realpath` is inside the inbox.
4. Verifies the checksum (one line, 64 hex, names this archive) and the archive members (`tar -t`: every member under `./`, no `..`, only `-` and `d` types).
5. Unpacks into `releases/.staging_<id>` without original owners, sets `root:<runtime-group>` with `u=rwX,g=rX,o=`.
6. Verifies the staged release: the required files exist, `release.json` names this id and commit, and the entry binary or script runs as the runtime user on this host (`--version`). This catches a binary built for a newer glibc than the host has.
7. Moves staging to `releases/<id>`, removes the uploaded files.
8. If the app owns data, takes a consistent backup first (for SQLite `sqlite3 <db> ".backup '<target>'"`, root-only, a few kept). A failed backup stops the install.
9. Points `current` at the new release atomically: `ln -sfn releases/<id> current.next && mv -T current.next current`.
10. Clears a start-limit failure (`systemctl reset-failed`), restarts the service and waits up to a fixed number of seconds for the health route to answer **this release id**.
11. On success it prunes old releases and prints the id and the previous one. Pruning is the last thing it does.
12. On failure it prints the last log lines, points `current` back at the previous release, restarts, and exits non-zero whether or not the old one came back. It does **not** restore data automatically: the failed build may already have written, and restoring would forget it. The backup stays for a person to use.

## `status`, `rollback`, `logs`

- `status` prints the active release (`current`), the running build (the health route's answer), the service state and the releases kept. With `--expect-release` it fails unless the active release and the running build both equal that id, and it fails whenever the service does not answer. This is what `05_Verify` asks.
- `rollback --release-id ID` points `current` at a release that is still on the host, restarts and waits for that id. A person runs it; the pipeline never does.
- `logs` prints the last 100 lines of the service journal.

## Defaults

- Retention: three releases on disk, the active one included. The previous release is the rollback target.
- Health wait: 30 seconds.
- Health route: answers the build id without a key and without user data (`GET /health`), so a deploy can tell which process answers.
- The service unit gives the app time to finish the work it is handing over before a stop (`TimeoutStopSec`); only a kill after that leaves work half done.
