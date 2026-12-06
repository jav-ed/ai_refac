# Bun app release

The Bun middle of an [app release](linker_App_Release.md): what the install, build, precompress and staging steps do for an application that Bun builds (Vite, TanStack Start or similar) and runs. The rest (release id, archive, deploy, verify, host command) is in the [Release contract](release_Contract.md).

The runner builds the production bundles; the host runs them with its own Bun. Nothing native is copied across: the host installs production dependencies for its own operating system before the release is activated, so a package with native code (an image library, for example) is never taken from the runner.

## Values (`Config/env.env`)

Only what the stack adds. The runner's `bun`, `node` and the compressor binary are found on `PATH` or by a configured absolute path; none is installed by the pipeline.

```bash
CI_COMPRESSOR_BIN="__SET_ABSOLUTE_COMPRESSOR_BIN__"          # see the web-comp-tools skill
CI_COMPRESSOR_CACHE_DIR="__SET_ABSOLUTE_CACHE_DIR__"         # persistent, gitignored, outside dist/
```

## The steps

**`00_Preflight`**: `ci_require_command` for `bun node git tar gzip sha256sum scp ssh curl` (Node runs Vite's CLI; `gzip` is needed by `tar`), the compressor binary is an executable file, the deploy key is readable. Any extra tool the build needs (a secrets runner for source-map upload, for example) is checked here, with a readable key file.

**`01_Install`**: `bun install --frozen-lockfile`. The lockfile decides; a mismatch fails.

**Quality**: the type, format and lint gate and the unit tests run in the install or build step when they need no database. Integration tests that need a database stay a deliberate local command, outside Woodpecker, and the pipeline doc says so.

**`02_Build`**: compile the current files and only those.

- Remove the old `dist/` and old build metadata first. Never restore build output from a task cache.
- Create the release id and export it to the build, so the bundles, any source maps and the runtime health route share one identity.
- Validate prepared, ignored inputs that the build does not generate (social images, for example) by path before Vite runs, with a hard error that names the missing file.
- Build (`bun run build`), then check the outputs exist (`dist/server/server.js`, `dist/client/assets`).
- Normalize modes on generated output only: `chmod -R g+rX,g-w,o-rwx dist`, then fail on the first client file the runtime group cannot read: `find dist/client -type f ! -perm -g+r -print -quit`.
- Write the build record (release id, trigger commit) last.

**`03_Precompress`**: run the shared compressor over `dist/client` only (`--brotli --gzip --zstd --cache --cache-dir "$CI_COMPRESSOR_CACHE_DIR"`; the `web-comp-tools` skill describes the tool). The cache lives outside `dist/`, otherwise the next build deletes it and the package could include it. Then check that every compressible client file (`.html .css .js .mjs .cjs .json .svg .xml .txt .wasm`) has all three non-empty sidecars, and write a precompression record that names the release id. Already-compressed files (`.woff2`, `.ico`) stay as they are. When a new compressible extension appears, change the compressor and this check together, so a missing sidecar keeps failing loudly.

**`04_Package`** (one step later than in the Rust pages): require current build and precompression records for this trigger, then stage `dist/`, the sources the host's install step needs (`package.json`, the lockfile, `bunfig.toml`, `tsconfig.json`, dependency patches, any schema tooling the activation uses) and `release.json`. Never `node_modules`. Reject a link or special file in the stage with its exact path, count hard links (a cache restore makes them) and pack with `--hard-dereference`.

## Numbering

The template's `01_Quality` becomes `01_Install` (the quality checks run inside it or in the build step), and this stack adds `03_Precompress`. So `03_Package`, `04_Deploy` and `05_Verify` of the template become `04_Package`, `05_Deploy` and `06_Verify`. Rename the template's step files and change the names in `.woodpecker.yml` and the `justfile` together.

## Failure policy

- A missing tool, key or prepared input stops `00_Preflight` or the build with its path.
- A lockfile mismatch stops the install.
- A missing sidecar or an unreadable client file stops before packaging.
- A stale record (another trigger or another release id) stops the later step and says which earlier step to run again.
