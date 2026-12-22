# Deployment

How a built `refac` reaches the machines that run it. There is no pipeline: a push runs the checks on GitHub and installs nothing. Public release archives are a separate path, see [Release process](../Setup/release_Process.md).

| Where | How | Layout |
|---|---|---|
| javPc | `scripts/install.sh` | `~/.local/bin/refac` links to this checkout's `target/release/refac` |
| g12 | `just g12-install`, only when the owner asks | the same: a link to `target/release/refac` of g12's own checkout |

## g12

`just g12-status` shows both binaries side by side and changes nothing. `just g12-install` works on a clean tree whose commit is on `origin/main`:

1. runs `cargo test --locked` and builds the release on javPc (g12 never compiles, it shares its cores with the live services);
2. checks that the binary needs no newer glibc than g12 has, and stops before touching g12 when it does;
3. moves g12's checkout to the same commit (`git pull --ff-only`), because refac reads `scripts/` and `pyrefly.toml` from the checkout around its binary;
4. copies the binary beside the old one, swaps it with one `mv`, and checks the checksum and that the `refac` on g12's PATH reports the commit.

No older binary is kept. To go back, revert the commit, push, and install again.

The Bun packages of `scripts/` are installed on g12 by the first TypeScript move after `scripts/bun.lock` changed. Language servers are not part of the install: `refac doctor` on g12 lists what is there.

## glibc

A program linked on javPc asks for the glibc symbols of javPc, which is newer than g12's (2.44 and 2.41 on 2026-12-22). One symbol made the difference: `log10f`, which glibc 2.43 gave a new version. The script therefore links against the `libm.so.6` it copies from g12 into `target/g12_link/`. Everything else is compiled as always, so it costs one link and not a build, and the same file runs on both machines.

If step 2 stops an install, `objdump -T target/release/refac | grep GLIBC_<version>` names the symbol. A symbol of libc instead of libm needs a build inside a container of g12's Debian release.
