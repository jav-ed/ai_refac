# TypeScript / JavaScript

TypeScript and JavaScript use separate engines for moves and symbol renames. File and directory **moves** use Oxc to parse each source file, TypeScript 6 to resolve code imports, and Oxc Resolver for asset requests. Precise literal edits preserve other source bytes. The Bun helper creates no TypeScript Program, type checker, language service, or ts-morph project. **Symbol renames** need the type checker, so the Rust CLI drives the native TypeScript 7 language server; see [Symbol rename](#symbol-rename).

## Required tooling and scope

Bun runs `scripts/ts_refactor.ts`. Missing dependencies are installed from `scripts/bun.lock` with `bun install --frozen-lockfile`.

Point `--project-path` at the package owning `tsconfig.json`. TypeScript reads config inheritance, `files`, `include`, `exclude`, aliases, and resolution options. Every configured source is scanned, plus explicitly moved sources; dependencies are resolved on demand without loading their ASTs. Without a tsconfig, the helper uses TypeScript's default file discovery with `allowJs`, ESNext modules, and bundler resolution, narrowed to the files git lists (`git ls-files --cached --others --exclude-standard`: tracked files, and untracked files that no `.gitignore` names), so a vendored or build folder is never scanned or parsed (`scripts/TypeScript/unignored.ts`). Outside a git work tree nothing says what is ignored, and the whole folder is read as before; when git is not installed the command stops with an error that says to install it or add a tsconfig. A tsconfig keeps its own `include` and `exclude`; the ignore list is not applied to it. Files of a git submodule are not listed by git, so they are not scanned. A file inside the project that the engine cannot parse still stops the move and is named.

## Astro and MDX

Move support covers Astro and MDX imports, public asset URLs, literal content-collection IDs, YAML frontmatter, and exact paths in recognized Astro data sources. Directory moves also repair JSONC project coverage and aliases. The Markdown driver moves pages and pictures after the TypeScript helper plans their Astro references. Symbol rename reaches `.astro` with `--astro`. [Astro and MDX](astro_And_Mdx.md)

## Symbol rename

`refac rename` renames one variable, function, class, interface, enum, or member and every reference to it. The TypeScript 7 native binary (`tsc --lsp --stdio`, installed from the locked `typescript-native` alias in `scripts/package.json`) finds the references by default. Set `REFAC_TS_ENGINE=tsrs` for the pinned Rust trial, including `--astro`. Refac plans all edits first, proves in memory that the new name neither clashes with nor shadows another symbol, and only then writes, with rollback. Details, flags, limits, and hard failures are in [Symbol Rename](symbol_Rename.md). Why this engine was chosen over TypeScript 6, ts-morph, Biome, and Oxc is in [TypeScript rename engines](../../Investigation/typescript_Rename_Engines.md).

## Implementation owners

- [CLI entry](../../../../scripts/ts_refactor.ts): argument parsing and error reporting.
- `project.ts` reads project coverage and `imports.ts` collects module and literal spans. The embedded readers handle Astro, MDX, CSS, Markdown and YAML. [TypeScript helper](../../../../scripts/TypeScript/)
- The Astro readers handle public URLs, content collections and known data sources. The config readers handle JSONC path edits. [Astro readers](../../../../scripts/TypeScript/Astro/) · [Config readers](../../../../scripts/TypeScript/Config/)
- The planner combines and verifies edits against the files as they will be after the move. The apply phase owns writes and rollback. `users.ts` finds component users that a symbol rename would leave behind. [Move planning and apply](../../../../scripts/TypeScript/Planning/)
- [Rename driver](../../../../src/drivers/typescript/rename.rs): request validation, limits, and orchestration. Its folder holds one file per job: `engine.rs` finds the native binary and runs the config pre-flight, `components.rs` refuses a rename that `.astro` or `.mdx` files would not follow, `session.rs` speaks the language-server protocol, `locate.rs` finds candidate occurrences, `plan.rs` resolves them to one symbol and collects edits, `verify.rs` runs the in-memory references check, `edits.rs` converts and applies edits, and `apply.rs` writes with rollback.
- [Behavior tests](../../../../scripts/Tests/TypeScript/): syntax, paths, batches, safety, and a 3,005-file stress fixture.
- [Rename tests](../../../../tests/typescript/rename.rs): 19 CLI tests on `tests/fixtures/typescript/rename_project`, including the clash, shadow-capture, UTF-8, BOM, and config-rejection cases.
- [CLI stress test](../../../../tests/typescript/large_project.rs): five dependent moves and 3,000 callers under a 1 GiB RSS budget.

## Reference updates

Supported forms include imports, re-exports, side-effect imports, literal dynamic imports, CommonJS `require`, TypeScript import-equals, import types, and resolved module augmentations. No-substitution template literals are supported. Node ESM/CommonJS conditions and explicit `resolution-mode` attributes use TypeScript's resolver. Asset imports preserve query and fragment suffixes.

Aliases in `compilerOptions.paths` retain their spelling when the destination fits the same alias. Exact `paths` values and glob prefixes in the owning `tsconfig.json` follow moved paths, along with `include` and `exclude`. When the resulting alias cannot reach the target, refac writes a relative import. Resolution is checked after all moves against each previously resolved target in affected files. A normal apply or verification error restores edited bytes and moved paths; rollback failure is reported explicitly.

## Dry run (`move --dry-run`)

`scripts/ts_refactor.ts` builds the whole plan (every moved file, every rewritten specifier) before it writes anything; with `--dry-run` it prints that plan as one JSON line (`moves`, `files` with the number of rewritten specifiers, and `unchecked`) and stops. The check that each rewritten specifier resolves from the new place also runs in a dry run: `scripts/TypeScript/Planning/virtual.ts` (`afterMoves`) gives the resolver a model of the files as they will be after the moves (a moved file exists at its target and no longer at its source), so a move whose new place another module answers (`src/old.ts` to `src/lib/index.ts` next to a `src/lib.ts`) is refused in the dry run with the message of the real move. The asset resolver reads the real disk, so an asset import is checkable only when it is written relative to the importer; a rewritten import of an asset through an alias is counted in `unchecked` and named in a note, and the real move checks it.

## Key limits

- **Coverage:** callers must be in the owning tsconfig. Project references are rejected until cross-project planning is supported.
- **Unsupported ambiguity:** malformed source/config, symlink move paths, overlapping requests, locally rebound `require` calls, and unresolved outgoing relative imports fail explicitly.
- **Manual audit:** computed module paths, arbitrary strings, JSDoc/triple-slash comments, and framework path conventions beyond the documented readers need manual review. Search for old paths and run the target project's typecheck/build.
- **Batch size:** at most 30 contained TypeScript/JavaScript source files, counted before mutation.
- **Process limits:** the Rust supervisor terminates and reaps the helper after 5 minutes or sampled RSS above 4 GiB. RSS is sampled every 100 ms, so brief overshoot is possible. `REFAC_TYPESCRIPT_MAX_RSS_MB` sets a positive integer MiB threshold. Cancellation also terminates the child. Process termination or a crash can interrupt rollback: inspect the working tree before retrying.

## Performance evidence

On 2026-09-23, a disposable copy of Shadi Intake replayed the five Sentry moves across 3,150 configured sources in 1.1–1.8 seconds per batch, with peak helper RSS about 212 MiB. The reverse/forward round trip was byte-identical and the copied project passed typechecking. These are workload-specific local measurements.

The old ts-morph move path reached about 21.5 GiB in the reported task. Upstream [issue 1613](https://github.com/dsherret/ts-morph/issues/1613) and [issue 953](https://github.com/dsherret/ts-morph/issues/953) track slow move operations. Oxc parser spans matched TypeScript's parser for all 15,058 module references in the comparison. TypeScript's resolver is retained because general Oxc resolver options did not establish parity for every code-module resolution mode.
