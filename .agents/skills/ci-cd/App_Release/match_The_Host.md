# Matching the host

Suggestions, not rules. An [app release](linker_App_Release.md) is built on the runner and run on the host, so it helps to know early what the two have in common and where they differ. Take what fits the project; the list is open for more.

The one hard line is in the [Release contract](release_Contract.md): the host runs the new binary (`--version`) before it switches, so a build that cannot run there fails before it goes live. Everything below is about finding that out earlier and keeping the result fast and tidy.

## Worth checking about the host

Read these once, from the host, and write them into the project's pipeline doc with the date. A stale value is the usual way a check goes quiet.

| Fact | Read it with (on the host) | Why it matters |
|------|---------------------------|----------------|
| CPU architecture | `uname -m` | The runner's `uname -m` and `rustc -vV` host triple should agree, or the build needs a target. |
| OS and glibc | `. /etc/os-release; ldd --version \| head -1` | A binary linked on a newer glibc may refuse to start on an older one. `CI_TARGET_GLIBC` holds the host's number. |
| CPU level | `/lib64/ld-linux-x86-64.so.2 --help \| grep supported` | Lists `x86-64-v2`, `v3`, `v4` as supported or not: the safe ceiling for a CPU-tuned build. |
| C++ runtime (only if the release ships C++ code, such as a bundled ONNX Runtime) | `strings /usr/lib/x86_64-linux-gnu/libstdc++.so.6 \| grep GLIBCXX_ \| sort -V \| tail -1` | Same idea as glibc: the highest `GLIBCXX_x.y` a shipped library needs (`objdump -T <lib> \| grep -o 'GLIBCXX_[0-9.]*' \| sort -V \| tail -1`) must exist on the host. Check it next to the glibc check and keep its number in `env.env`. |
| Free memory and disk | `free -h`, `df -h <runtime-root>` | Releases, backups and the unpack step need room. |
| Service manager and user | `systemctl --version`, the unit's `User=` | The unit and the release command depend on them. |

A cheap way to keep the numbers honest: let the host command's `status` print architecture and glibc, and let `00_Preflight` compare them with `env.env`. That changes the host command, so it needs the owner's go first.

## Rust

- **Baseline first.** The default target (`x86-64`) runs on every x86_64 host. A tuned build (`-C target-cpu=x86-64-v3`, or `native`) can be faster, and fails with an illegal-instruction error where the CPU lacks an instruction. Use the CPU-level row above, measure the gain, and prefer `x86-64-v3` over `native`: `native` ties the binary to the runner's own CPU.
- **glibc or static.** Building against the host's glibc keeps the standard allocator and libraries. A `musl` target gives a static binary with no glibc question at all; the cost is a slower default allocator (try `mimalloc` or `jemalloc` for allocation-heavy services) and some crates that need system libraries. Prefer `rustls` over OpenSSL when going static.
- **Release profile.** `debug = false` and `strip = "symbols"` keep the archive small; `lto = "thin"` or `"fat"` and `codegen-units = 1` usually make the binary faster for a longer build. `panic = "abort"` is only a good idea if no task relies on catching a panic.
- **Build time.** Keep `target/` between runs (the working-directory policy already does), and a faster linker (`mold` or `lld`) shortens the link step. The pinned toolchain should be installed once, outside the pipeline.

## Go (starting point, not yet tried here)

Go cross-compiles without a glibc question when it does not use cgo:

```bash
CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build -trimpath \
  -ldflags "-s -w -X main.build=$release_id" -o "$stage/bin/$CI_BINARY_NAME" ./cmd/app
```

The `-X` flag stamps the release id so the health route can answer it. `GOAMD64=v3` is the Go counterpart of the CPU level above. A service that needs cgo is checked like a Rust binary (glibc number against the host). The preflight, quality and package steps look like the Rust page without the glibc step: `go vet`, `gofmt -l`, `go test`, and `govulncheck` if installed.

## Bun

Already lean: the runner builds the bundles and precompressed sidecars, and the host installs production dependencies for its own OS, so a package with native code is never copied from the runner. Things worth keeping: the lockfile in the archive, no `node_modules`, and one host-side install per release rather than per request.

## Tidiness: links, copies and cleanup

- **The link is a switch, not deduplication.** `current` (or `dist`) lets one name point at one release atomically. Every release is still a full copy.
- **For small releases that is fine.** A binary, a page and some texts cost little, and a few kept releases are the rollback. Retention (three is a good default) is the cleanup.
- **When releases get large,** two options: keep big, rarely changing assets in a shared folder outside `releases/` and link them into each release, or, for a static site, let `rsync --link-dest=<previous-release>` hard-link unchanged files to the previous release. Both save disk and make a rollback depend on the shared part, so pick them on purpose.
- **Remove what is finished:** uploaded archives in the inbox after a successful install, old data backups beyond a small count, and on the runner the older archives (the package step keeps one) and an oversized compressor cache or `target/`.
- **Prune last.** Prune only after the new release is healthy, so a failed install leaves the previous one in place.
