# Doc Start

*This `doc_Start.md` is the docs entry point, structured so an agent can quickly decide what to read and what to skip. It opens with a short summary of the repo and key entry-point files, then routes to each topic area through labeled links. Open a linker only when the task calls for it; the labels are written to make that decision possible without clicking.*

This repository owns the refac project's CLI and tooling alongside `Refac_Docs`, which publishes the public documentation. Its job is to move files and update affected references so projects stay consistent after structural changes, and to rename symbols (variables, parameters, functions, methods, fields, types) with every reference in TypeScript/JavaScript, Kotlin, Go, Rust, Python, and Dart. The current runtime surface is the `refac` CLI, and the implementation uses language-specific backends for TypeScript/JavaScript, Python, Markdown, Rust, Go, Dart, and Kotlin (JVM and Android).

Why this project exists: we share some of our tools with their source to give people real value (under ISL-C 1.2, see `LICENSE`). `refac` is one of them, and it doubles as proof of how we work: a tool that does one job completely (a move or a rename that leaves the whole project consistent, or changes nothing and says why) is what we would build for a customer, too.

Operational decision: `scripts/install.sh` builds the release binary, links it as `~/.local/bin/refac`, and checks that the `refac` on the PATH is that build and comes from the checked-out commit. The link keeps the command stable while letting rebuilt binaries take effect without any reinstall step.

**Keep the global install current:** run `scripts/install.sh` after every pull, checkout or source change. It takes seconds when nothing changed and stops with a reason when the installed command is not this checkout's build. `refac --version` shows the commit the installed binary was built from. See [Install & Build](Guides/dev_Guide.md) § 6 for the full workflow.

**If `refac` is "command not found":** the `~/.local/bin/refac` link dangles after the checkout is moved or renamed. Run `scripts/install.sh` from its new location instead of working by hand. Details: [Install & Build](Guides/dev_Guide.md) § 2.

Entry points: `src/bin/refac.rs` and `src/cli.rs` (commands `move`, `move-module`, `rename`, `doctor`), `src/cli/doctor.rs` (`refac doctor`, the self-help for missing language servers), `src/logic/mod.rs` (move dispatch by language), `src/logic/rename.rs` (rename dispatch by file extension), `src/logic/route.rs` (which language a path belongs to), `src/drivers/` (one backend per language), `src/drivers/lsp/` (the language-server client and session shared by every backend, and in `lsp/rename/` the symbol-rename engine for Go, Rust, Python, Dart, and Kotlin), `src/servers/` (finding, checking, and explaining the language servers), `scripts/ts_refactor.ts` (TypeScript move helper run by Bun).

Language servers are never left running: a command starts the server it needs, uses it, and stops it. When one is not installed the error lists where it looked and names `refac doctor <language>`, which prints the install steps, so an agent can fix a machine by itself.

## Docs

- [Responsibility](Descr/responsibility.md). What the CLI repository owns and where behavior, releases, the skill, artwork, and the license connect to the public site.
- [Capabilities & Language Support](Descr/abilties.md): supported languages and engines, the limits of each backend, directory moves (TypeScript and Kotlin), symbol rename (six languages), Dart package URI behaviour, and the JSON output schema.
- [TypeScript / JS](Features/TypeScript/linker_TypeScript.md): file and directory moves (Oxc parsing, TypeScript resolution, rollback, memory limits, aliases) and `refac rename` for symbols (TypeScript 7 native engine, in-memory verification, hard-fail rules, the legacy `baseUrl` limit).
- [Kotlin / Android](Features/Kotlin/linker_Kotlin.md): file and package moves, `refac rename` for symbols, and the Android layer (manifest and layout XML, `R` and `BuildConfig`) on top of the JetBrains Kotlin language server; what is refused, what is reported, and where each part of the code lives.
- [Symbol rename](Features/Symbol_Rename/linker_Symbol_Rename.md): `refac rename` in six languages with one set of rules: how the symbol is chosen, the in-memory proof before anything is written, what is reported afterwards, what is refused, and `--batch` for several renames in one server session. Links the shared [engine](Features/Symbol_Rename/engine.md) and one page each for [Go](Features/Symbol_Rename/go.md), [Rust](Features/Symbol_Rename/rust.md), [Python](Features/Symbol_Rename/python.md), and [Dart](Features/Symbol_Rename/dart.md); TypeScript and Kotlin have their own pages under their features.
- [Python](Features/Python/linker_Python.md): Rope and Pyrefly backends, re-export limits, namespace packages.
- [Go](Features/Go/linker_Go.md): whole-package moves, batch session architecture, the `go.mod` requirement.
- [Dart](Features/Dart/linker_Dart.md): where Dart is covered: package URI moves in the abilities page, symbol rename in the Symbol rename feature, the `dart pub get` requirement.
- [Rust](Features/Rust/linker_Rust.md): LSP file renames, semantic module-subtree moves, workspace reference migration, strict v1 limits.
- [Markdown](Features/Markdown/linker_Markdown.md): moving Markdown files, assets, and document folders with every link that follows (inline, reference, HTML, `%20`, queries), fixing Markdown links to files other backends moved, the rollback and refusal rules, and the limits (wiki-links, MDX imports, front matter).
- [Install & Build](Guides/dev_Guide.md): build from source, symlink to `~/.local/bin/`, cargo install, PATH setup.
- [Deployment](Architecture/deployment_Pipeline.md): how a build reaches javPc and the server g12 (`just g12-status`, `just g12-install`), and why the g12 build links against g12's own libm. Read it before installing on g12.
- [Testing & Debugging](Guides/testing_And_Debugging.md): test suite structure, fixture projects, batch move tests, rename tests, the ignored real-server tests (Kotlin, Go, Rust, Python, Dart), the server-free `doctor` tests, debugging failures.
- [Agent Skill](../../.agents/skills/refac-cli/SKILL.md): using `refac` through an AI agent, Claude Code integration, language constraints summary. This repository owns it, see [Responsibility](Descr/responsibility.md).
- [Project Goal](Descr/goal.md): scope, direction, and intended use.
- [Investigations](Investigation/linker_Investigation.md): evidence behind engine choices: the TypeScript symbol-rename engine comparison with test cases, speed, memory, and the silent failures found, the Kotlin tool comparison with the hands-on results against the real server, the Markdown tool comparison, and the symbol-rename study for Go, Rust, Python, and Dart (a Python matrix across five engines, gopls partial answers under load, the Dart analysis race).
- [Tool Research](Research/tool_Research_Report.md): why each file-move backend was chosen over alternatives.
- [ty / Python Refactoring Notes](Research/ty_Python_Refactoring.md): why ty is not used for Python moves.
- [Open issues](../Live_Working/open_Issues.md): active items such as the logo, docs publishing, and the skill-file onboarding idea.

## Repo References

- [Internal repo paths](Setup/internal_Repo_Paths.md): the sibling `Refac_Docs` repository (public Astro Starlight site) and how it relates to this CLI source of truth.
- [External reference repos](Setup/repos_List.md): upstream source clones kept under the gitignored `Repos/` folder, with the commands to restore them.
- [Tool versions](Setup/tool_Versions.md): every tool and library refac builds on or drives (Rust toolchain, `ra_ap_*` pins, Bun and npm packages, language servers, Gradle/AGP/Kotlin fixtures), the version verified, where it is pinned, and what constrains a bump. Open it before updating anything.
- [Resource use](Setup/resource_Use.md): disk and memory, measured. Why a fresh build writes 2.1 GB (and why it once wrote 19 GB), the Cargo profile and the grouped `tests/<group>/` programs that keep it small, RAM peaks of build and of each language server, the Gradle-daemon leak, what to delete when the disk allowance is spent, and the checklist for adding any tool. Read it before changing a Cargo profile, adding a test file or starting a new background tool.
- [Language servers](Setup/language_Servers.md): `refac doctor`, where each server is looked for, the environment variables (`REFAC_GOPLS`, `REFAC_RUST_ANALYZER`, `REFAC_PYTHON_SERVER`, `REFAC_DART`, `REFAC_KOTLIN_SERVER`), the install command per server, why nothing stays running, and the measured cost of a rename per language.
- [Kotlin server setup](Setup/kotlin_Server.md): downloading and verifying the JetBrains Kotlin language server, `REFAC_KOTLIN_SERVER`, the timeout variable, measured startup time and memory, and how to run the real-server tests.
- [Handoff](Setup/handoff_Continuation.md): where the work stands (TypeScript rename and the Kotlin backend done), what is not in git, what is untested, and the first commands to run.
- [Release process](Setup/release_Process.md): the GitHub Actions `ci` and `release` workflows, why Linux x86_64 is the only target, and how to cut a release with a tag.
- [Logo](Brand/logo.md): the doorway mark (a gold tile passing up through a teal pointed arch), the favicon version, the avatar, what was retired, and the colors.

Note: this file lives at `Project_Manag/Docs/doc_Start.md`, so all link paths above are relative to `Project_Manag/Docs/`.
