# App release

A running application (a Rust service, a Bun or Node server) is built on the runner, packed into one archive and installed on the host by a reviewed, root-owned release command. Nothing is rsynced into a served folder and nothing is built on the host. The stack decides only the middle of the pipeline (what is checked, how it is built, what goes into the archive). Everything around it is the same for every stack, so it is written once here.

Use this path when the thing that ships is a process the host must restart. A static site (Astro, Caddy serves a folder) is the root path of this skill, and one executable copied to a host is [Rust binary tool](../Application/Integration/rust_Binary_Tool.md).

## The pipeline

Woodpecker runs the step scripts in order, `skip_clone: true`, local backend. Each step is one script in `Code/CI_CD/Steps/`, and the `justfile` calls the same scripts by hand.

| Step | Same for every stack? | What it does |
|------|-----------------------|--------------|
| `00_Preflight` | the shape, not the tool list | Checks that every tool the later steps use is already installed and every configured path exists. Never installs anything. |
| `01_Quality` | stack | Format, lints, advisories, tests that need no database. A failure stops the run before anything is built. |
| `02_Build` | stack | Builds the release output and writes the build record (release id and trigger commit). |
| `03_Package` | mechanics yes, content stack | Stages exactly the runtime inputs, writes `release.json`, builds one `.tar.gz` and its `.sha256`, writes the release record. |
| `04_Deploy` | yes | Uploads archive and checksum to the host's inbox, then runs `<release-command> install`. |
| `05_Verify` | yes | Asks the host, independently of the install, which release is active and healthy: `<release-command> status --expect-release <id>`. |

A stack may add a step between build and package (a Bun app precompresses its client assets) and renumbers the rest. Keeping `04_Deploy` and `05_Verify` identical across stacks is what makes the pipelines easy to compare.

## Which page

- [Release contract](release_Contract.md): the part every stack shares. The archive and `release.json`, the release id, the runner-to-host handoff and its variables, the `CI_AUTO_DEPLOY_ENABLED` switch, and the working-directory policy. Read it before writing or changing `03_Package`, `04_Deploy` or `05_Verify`.
- [Host release command](Detail/host_Release_Command.md): developer background for the root-owned script on the host: the checks before an install, the atomic `current` switch, the health wait, the automatic return to the previous release, retention, and `status`, `rollback` and `logs`. Read it only when writing a new host command, changing how a release is installed or rolled back, or debugging an install that failed on the host; operating an existing pipeline does not need it.
- [Matching the host](match_The_Host.md): suggestions for keeping the build and the host in step and the result fast and tidy. The host facts worth reading once (architecture, glibc, CPU level) and the commands for them, Rust choices (baseline or `x86-64-v3`, glibc or musl, release profile), a Go starting point, why the Bun path is already lean, and what a symlink does and does not save (it is a switch, not deduplication) with cleanup ideas. Read it when starting a pipeline, when a binary will not start on the host, or when releases or build times grow.
- [Rust service](rust_Service.md): the Rust middle. A pinned toolchain called through `rustup run` with explicit homes, `cargo fmt`, `clippy -D warnings`, `cargo audit`, `cargo deny`, a release binary that carries its release id, the glibc check against the host, and what goes into the archive.
- [Bun app](bun_App.md): the Bun middle. Locked install, the production build of the client and server bundles, precompressed client assets, group-readable output, and what goes into the archive (the built bundles and the lockfile, never `node_modules`).

A service with both a Rust backend and a Bun-built page (a binary that serves its own overview page) uses the Rust page and takes the page's build commands from the Bun page.

## Start a new pipeline

1. Copy `Template/App_Release/` into the repository root (steps below), and read the [Release contract](release_Contract.md) once.
2. Fill the three stack steps (`00_Preflight`, `01_Quality`, `02_Build`) and the staging block of `03_Package` from the Rust or Bun page. Each carries a placeholder that stops the run until it is replaced.
3. Set `CI_REPO_PATH` in `.woodpecker.yml` and every value in `Code/CI_CD/Config/env.env`.
4. Write the host command and its sudoers entry from the contract, install them by hand once (the pipeline never installs them), and only then enable deployment.
5. Run the scripts locally in the order above, then check the trigger with [Trigger checks](../Application/Trigger/repo_Trigger_Checks.md).

```bash
TEMPLATE="<path-to-ci-cd-skill>/Template/App_Release"
cp "$TEMPLATE/.woodpecker.yml" "$TEMPLATE/justfile" .
mkdir -p Code && cp -r "$TEMPLATE/Code/CI_CD" Code/
chmod +x Code/CI_CD/Steps/*.sh
```

An existing repository may keep its pipeline folder under another name (for example `Code/Operations/<Name>_Deploy_Pipe/`) with the same `Config/`, `Lib/` and `Steps/` inside. That is the same shape: do not rename it for the skill's sake. A check or command in this skill that names `Code/CI_CD/` means that folder.
