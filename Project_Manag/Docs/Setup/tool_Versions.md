# Tool versions

Versions of the tools and libraries refac builds on or drives, audited on 2026-12-07. The Cargo and Bun lockfiles record the transitive resolutions.

The point of this file is to make the next audit quick: the pin column says where to change a version, the notes column says what broke or constrains a bump.

## Build and Rust crates

| Tool | Version | Pinned in | Notes |
|---|---|---|---|
| Rust toolchain | 1.100.1 | `rust-toolchain.toml`, minimum Rust 1.100 in `Cargo.toml` | The toolchain supplies rustfmt and rust-analyzer. |
| `ra_ap_hir`, `ra_ap_ide`, `ra_ap_load-cargo`, `ra_ap_project_model`, `ra_ap_syntax`, `ra_ap_vfs` | 0.0.369 | `Cargo.toml`, exact `=` pins | These crates have no stable API. Update them together and run the Rust move and rename suites. |
| `clap`, `clap_complete`, `clap_mangen` | 4.6.10, 4.6.12, 0.3.4 | `Cargo.lock` | Command parsing, completions and man pages. |
| `anyhow`, `which`, `similar` | 1.0.105, 8.0.7, 3.2.1 | `Cargo.lock` | Error context, executable lookup and diffs. |
| `ignore`, `walkdir`, `url` | 0.4.35, 2.5.1, 2.5.9 | `Cargo.lock` | File discovery and URL handling. |
| `schemars`, `serde_json` | 1.2.3, 1.0.156 | `Cargo.lock` | JSON output and schemas. |
| `pulldown-cmark` | 0.13.6 | `Cargo.lock` | Markdown link syntax and source ranges. |
| `tokio` | 1.54.1 | `Cargo.lock` | Subprocess I/O and timers for the real-server checks. |
| `sysinfo` | 0.40.5 | `Cargo.toml`, `Cargo.lock` | Measures the TypeScript helper's RSS. The driver validates platform support before launching the helper. |
| `lsp-types` | 0.97.0 | `Cargo.toml` | The type crate for the LSP wire structures. |

`ra-ap-rustc_lexer` 0.180.0 checks that `unicode-ident` and `unicode-properties` use the same Unicode version. The current lock pairs `unicode-ident` 1.0.27 with `unicode-properties` 0.1.5, both Unicode 18. The older `ra_ap_*` 0.0.357 used `unicode-ident` 1.0.24 and needed `unicode-properties` 0.1.4 for Unicode 17. Check the pair and build after a lockfile update.

## TypeScript helper (`scripts/`)

| Tool | Version | Pinned in | Notes |
|---|---|---|---|
| Bun and `@types/bun` | 1.4.5 | Bun is installed separately. The types are in `scripts/package.json`. | Helper runtime and types. |
| `@astrojs/compiler-rs`, `@astrojs/ts-content-mapper` | 0.5.3, 0.2.0 | `scripts/package.json` | Parses Astro imports and maps Astro files for rename. |
| `mdx-content-mapper` | 0.0.4 | `scripts/package.json` dev dependency and `scripts/bun.lock` | Maps MDX for both pinned rename engines. Install and register it in the target project for actual renames. [MDX setup](../Features/TypeScript/astro_And_Mdx.md#symbol-rename) |
| `mdast-util-from-markdown`, `mdast-util-mdx`, `micromark-extension-mdxjs` | 2.0.3, 3.0.0, 3.0.0 | `scripts/package.json`, `scripts/bun.lock` | Parses original MDX syntax and independently checks rename coverage and edit ranges. |
| `@emnapi/runtime` | 1.11.3 | `scripts/package.json` dev dependency | Keeps Astro's WASM runtime aligned with its 1.x core. The resolver's WASM binding uses its own 2.0.0-beta.3 runtime. |
| `micromark`, `@types/picomatch` | 4.0.3, 4.0.3 | `scripts/package.json` | Markdown syntax and Astro collection glob types. |
| `oxc-parser` | 0.161.0 | `scripts/package.json` | Import and symbol parsing. |
| `oxc-resolver` | 11.25.0 | `scripts/package.json` | Asset resolution. |
| `typescript` | 6.0.3 | `scripts/package.json` | The move planner's config reader and resolver (`scripts/TypeScript/project.ts`, `resolver.ts`) import its JavaScript API. Version 7 ships a native binary and only an `unstable/*` JavaScript API, so 6.0.3 stays next to `typescript-native`. |
| `typescript-native` | 7.1.1-rc | `scripts/package.json`, `scripts/bun.lock` | The Go TypeScript 7 binary used by default for `refac rename`. |
| `tsrs` | 7.1.0-rc.1 (upstream TypeScript 7.1.1-rc) | `scripts/package.json`, `scripts/bun.lock`, version check in `src/servers/catalog/typescript.rs` | Opt-in Rust rename engine with `REFAC_TS_ENGINE=tsrs`. `refac doctor typescript` under the same setting checks the locked native executable and its LSP startup. |

## Language servers and the tools they need

| Tool | Version | Where it comes from | Notes |
|---|---|---|---|
| Kotlin language server | `ILS-271.4960.0` (EAP, valid through 2027-01-09, [known gaps](kotlin_Server.md#replacing-the-build)) | `REFAC_KOTLIN_SERVER`, see [Kotlin server setup](kotlin_Server.md) | Pinned in `src/servers/catalog/kotlin.rs`. An early-access build stops starting about four weeks after release. `refac doctor kotlin` shows it; replace it with `just kotlin-server-update <build> --clean` ([Replacing the build](kotlin_Server.md#replacing-the-build)). |
| gopls | v0.24.0 | `go install golang.org/x/tools/gopls@latest` | Move and symbol rename verified with Go 1.27.4 on 2026-12-07. The older v0.23.0 was tested with Go 1.27.1 and 1.24.7. |
| rust-analyzer | 1.100.1 (the rustup component of the pinned toolchain) | `rustup component add rust-analyzer` | Symbol rename and same-directory file renames. rustup picks the toolchain from the project directory. |
| basedpyright | 1.40.2 (based on pyright 1.1.414) | `pip install basedpyright` | The verified Python symbol-rename server. Override families require `implementationProvider`, which plain pyright lacks. Pyrefly 1.5.2 and ty 1.2.0 advertise the capability. Their older versions missed cross-file references in the [rename comparison](../Investigation/symbol_Rename_Options.md), so rerun the comparison before changing servers. |
| Dart SDK | 3.14.2 | the Dart SDK's `dart language-server` | Move and symbol rename verified on 2026-12-07. Needs `.dart_tool/package_config.json` for `package:` imports. |
| Rope | 1.16.0 | [The Python interpreter used for moves](language_Servers.md#python-file-moves) | First choice for Python moves. |
| pyrefly | 1.5.2 verified for moves | `pip install pyrefly` | Fallback behind Rope. The ignored test `test_pyrefly_move_rewrites_importer` exercises it. |

## Kotlin and Android fixtures

| Tool | Version | Pinned in | Notes |
|---|---|---|---|
| Gradle (four fixture wrappers) | 9.8.1 | `gradle/wrapper/gradle-wrapper.properties` of `tests/fixtures/kotlin/*` | Kotlin Gradle plugin 2.5.0 fully supports Gradle through 9.8.1. |
| Kotlin Gradle plugin | 2.5.0 | `build.gradle.kts` in `tests/fixtures/kotlin/jvm_project`, `kmp_project` and `multi_module` | JVM, Multiplatform and multi-module fixtures. |
| Android Gradle plugin | 9.5.3 | `tests/fixtures/kotlin/android_project/build.gradle.kts` | Verified with Gradle 9.8.1 and SDK 36. |
| Android SDK | platform 36, build-tools 36.0.0 | `ANDROID_HOME` | Not in git; the Android tests panic without it. |
| JDK | 21 here, 17 or newer required | the machine | The Kotlin server brings its own runtime; Gradle uses the machine JDK. |

## Alternatives that were weighed and not taken

Written so the next audit does not repeat the comparison; each line says what would change the answer.

- **`lsp-types` 0.97.0 against its fork `ls-types` 0.0.6** (`tower-lsp-community`, last release 2026-03). `lsp-types` has not had a release since 2024-06, but it is still the crate most of the ecosystem uses and the LSP 3.17 wire types it models have not changed. `ls-types` models the same 3.17 types and offers 3.18 only behind an unstable `proposed` feature, and it is a 0.0.x crate. refac needs nothing from 3.18, so the swap would be a rename of every import for no behaviour gain. Revisit when a language server refac drives needs a 3.18 type, or when `lsp-types` breaks on a new compiler.
- **Rope for Python moves** (1.16.0). It stays the first choice because it updates imports more reliably for file moves than Pyrefly's `willRenameFiles` (the comment in `src/drivers/python/mod.rs`); Pyrefly is only the fallback.
- **Markdown** uses `pulldown-cmark` 0.13.6 for source byte offsets and reference-definition spans. The engine was compared with docmv, markmv and mdref in [Markdown options](../Investigation/markdown_Options.md). `ignore` honours `.gitignore` and `percent-encoding` decodes `%20` in destinations. See [Limits and gaps](../Features/Markdown/limits_And_Gaps.md).
