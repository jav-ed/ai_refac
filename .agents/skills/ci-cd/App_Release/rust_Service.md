# Rust service release

The Rust middle of an [app release](linker_App_Release.md): what `00_Preflight`, `01_Quality`, `02_Build` and the staging block of `03_Package` do for a Rust service. The rest (release id, archive, deploy, verify, host command) is in the [Release contract](release_Contract.md).

A service built on the runner (often Arch) runs on a host with an older glibc, and the local backend has no interactive Rustup default. Both are checked explicitly, and neither is repaired by the pipeline.

## Values (`Config/env.env`)

```bash
CI_RUST_TOOLCHAIN="__SET_EXACT_TOOLCHAIN__"      # an exact installed version, never "stable"
CI_RUSTUP_BIN="__SET_ABSOLUTE_RUSTUP_BIN__"
CI_RUSTUP_HOME="__SET_ABSOLUTE_RUSTUP_HOME__"
CI_CARGO_HOME="__SET_ABSOLUTE_CARGO_HOME__"
CI_TARGET_GLIBC="__SET_HOST_GLIBC__"             # the host's glibc, for example 2.41
CI_BINARY_NAME="__SET_BINARY_NAME__"
```

`CI_TARGET_GLIBC` is typed in by hand from the host; [Matching the host](match_The_Host.md) says how to read it and what else is worth checking (architecture, CPU level, musl as an alternative).

`Lib/runtime.sh` gets two helpers: `ci_prepare_rust` (the paths exist and `rustup run "$CI_RUST_TOOLCHAIN" rustc --version` works, otherwise a hard error that names the install command to run outside the pipeline) and `ci_rust`, which runs any command with `RUSTUP_HOME`, `CARGO_HOME`, `RUSTUP_TOOLCHAIN` and `PATH="$CI_CARGO_HOME/bin:$PATH"` set explicitly. The [Rust binary tool](../Application/Integration/rust_Binary_Tool.md) page and its template (`Template/Rust_Binary/Code/CI_CD/Lib/runtime.sh`) have the full helper with its error messages and the isolated-HOME test; reuse it.

## The steps

**`00_Preflight`**: `ci_prepare_rust`, `ci_require_command` for `ssh scp tar sha256sum objdump git`, and the cargo tools the quality step uses (`cargo-audit`, `cargo-deny`) as executables in `$CI_CARGO_HOME/bin`, with the install command in the error (`cargo install --locked cargo-audit`). Check the deploy key is readable.

**`01_Quality`** (nothing is modified):

```bash
ci_rust cargo fmt --all -- --check
ci_rust cargo clippy --locked --all-targets -- -D warnings
ci_rust cargo audit --deny warnings
ci_rust cargo deny check --hide-inclusion-graph
```

Add `cargo test --locked` when the tests need no external service.

**`02_Build`**: create the release id (`ci_new_release_id`) and build with it compiled in, so the health route can answer it:

```bash
APP_BUILD_ID="$release_id" ci_rust cargo build --locked --release --bin "$CI_BINARY_NAME"
```

(`APP_BUILD_ID` is read in the service with `option_env!`; give it your own name.) Then run the binary's `--version` as a smoke test, and check glibc before anything is packaged:

```bash
needed="$(objdump -T "$binary" | grep -oE 'GLIBC_[0-9]+\.[0-9]+' | sed 's/GLIBC_//' | sort -V | tail -1)"
highest="$(printf '%s\n%s\n' "$needed" "$CI_TARGET_GLIBC" | sort -V | tail -1)"
[[ "$highest" == "$CI_TARGET_GLIBC" ]] || ci_die "The binary needs glibc $needed, the host has $CI_TARGET_GLIBC."
```

An empty `needed` is also a hard error (the binary is not dynamically linked against glibc). The fix for a failure is an older toolchain or the musl target, chosen by the owner, never a silent downgrade. Write the build record last, so a failed build leaves no record.

**`03_Package`** stages `bin/<binary>` (mode 0755) and anything the service reads at runtime (a built page, mail or template files). Take tracked files with `git ls-files` when a folder may hold stray local files. Never stage the database, a secret or user data.

## Failure policy

- A missing or placeholder value, a missing tool or an uninstalled toolchain stops before the build.
- A quality failure skips build, package and deploy.
- A build or glibc failure leaves the installed release untouched.
- A service that also builds a page with Bun runs the page's locked install, type check and build from the [Bun app](bun_App.md) page inside `01_Quality` and `02_Build`.
