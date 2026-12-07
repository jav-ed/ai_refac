# Rust TypeScript Refactoring Engines

`tsrs` is the strongest match for the reported Rust rewrite. Cloudflare and VoidZero announced it in October 2026 as a Rust port of Microsoft's TypeScript 7 compiler and language server. Its `workspace/willRenameFiles` produces usable edits for a multi-move that the matched Go server plans as overlapping edits. Keep Refac's current engines as defaults. The most promising experiment is a pinned `tsrs` subprocess behind Refac's rename checks. A move integration needs to account for files outside the TypeScript program, including MDX imports in projects without a mapper and outgoing imports the server misses. [Announcement](https://blog.cloudflare.com/typescript-rust-port/) · [TypeScript team's discussion](https://news.ycombinator.com/item?id=50165953)

This comparison was run on 2026-12-07. The [earlier rename investigation](typescript_Rename_Engines.md) explains the original engine choice. The [TypeScript feature page](../Features/TypeScript/linker_TypeScript.md) describes the product contract.

## Candidates

The shortlist ranks independent Rust implementations with callable symbol-rename support. GitHub counts are snapshots of default-branch commit history, contributor records and open issues. The releases and tested commits are pinned separately.

| Rank | Candidate and maturity | Operations and integration | Configuration and frameworks |
|---|---|---|---|
| 1 | **Oxc tsrs**, Apache-2.0. npm `7.1.0-rc.1`, commit `5132f4e`, released 2026-12-06. 2,322 commits, 14 contributors, 32 open issues. Reports upstream TypeScript `7.1.1-rc` at `752806420946`. | Type-aware symbol rename. File and directory import edits through LSP, including a shared plan for multiple moves. The client applies the returned edits and moves the requested paths. Native `tsrs --lsp --stdio`, compiler CLI and Node API. Rust source exports `tsrs_ls`, `tsrs_lsp` and `tsrs_project`. | Bundler `paths` and a solution-style reference graph worked in the tested cases. TS 7 rejects removed legacy options. Astro and Vue require the corresponding TS 7 content mapper. The Astro mapper covers `.astro`. A separate experimental MDX mapper added `.mdx` to the same program in the small fixture. [Release](https://github.com/oxc-project/tsrs/releases/tag/v7.1.0-rc.1) · [LSP](https://github.com/oxc-project/tsrs/blob/v7.1.0-rc.1/docs/LSP.md) · [Compatibility](https://github.com/oxc-project/tsrs/blob/v7.1.0-rc.1/docs/COMPATIBILITY.md) |
| 2 | **tsz**, Apache-2.0. GitHub release `v0.1.75`, commit `0c0e53f`, released 2026-08-19. 33,438 commits, 9 contributors, 45 open issues. Upstream describes it as pre-release. | Independent Rust compiler, type checker and LSP. `tsz-lsp` accepts symbol rename and file/folder rename requests. The edits showed limited cross-file semantic coverage and incomplete path handling. The reusable `tsz-lsp` Rust crate exposes LSP features. | A modern `paths` file move and a cross-reference symbol rename worked. A referenced-project file move introduced a disallowed `.ts` extension. No TS 7 content-mapper handshake in the tested binary. It missed Astro and MDX callers. [Release](https://github.com/tsz-org/tsz/releases/tag/v0.1.75) · [Install status](https://tsz.dev/install.html) · [File-rename crate module](https://docs.rs/tsz-lsp/latest/tsz_lsp/file_rename/index.html) |
| 3 | **Ben Favre's tsc-rs**, MIT workspace with notices for Apache-licensed material. GitHub release `v0.4.2`, commit `f881e29`, released 2026-10-04. 165 commits, 1 contributor, 0 open issues. The source checkout was `1d1b7024`. | Experimental native semantic server via `tsc-rs --lsp`, with Rust compiler and server crates. `workspace/willRenameFiles` returned method not found. The native rename implementation sometimes emits edits for the virtual root file `/__lib__.d.ts`. The current source's optional external checker delegates to `tsrs` and has its own scope. | Compiler docs cover `paths` and project references. Those features do not establish rename coverage. The tested server declines the TS 7 mapper handshake. No verified Astro, MDX or Vue refactors. [Release](https://github.com/benfavre/ts-rs/releases/tag/v0.4.2) · [Server](https://ts-rs.bext.dev/docs/language-server) · [Limits](https://ts-rs.bext.dev/docs/limitations) |

Two workflow comparisons ran from pinned npm releases. **RipIDE 0.10.0** (MIT, 165 commits, 3 contributors, 6 open issues) is a TypeScript CLI that delegates symbol rename to the native TypeScript 7 server and uses Oxc and a Vue adapter. It has a file rename command and a separate export-move command. **Structural-refactor 0.1.5** (`sref`, MIT declared in the package, 48 commits, 1 contributor, 0 open issues) uses Oxc to index and ts-morph to produce edits. These package versions are distinct from their reference checkouts. [RipIDE](https://github.com/harlan-zw/ripide/tree/v0.10.0) · [Structural-refactor](https://github.com/artpar/structural-refactor)

The discovery pass used GitHub repository and code search, release metadata, the October Hacker News thread and the RipIDE announcement on Reddit. Biome, standalone Oxc parsing, Stc and Ezno yielded no comparable editor workflow in this pass. Webb Ventures' alpha `ts-r` exposes symbol rename, with no file-move LSP handler found in the repository search. It ranked behind the three above. [Earlier Biome/Oxc results](typescript_Rename_Engines.md) · [ts-r](https://github.com/Webb-Ventures/typescript-rust) · [RipIDE announcement](https://www.reddit.com/r/ClaudeAI/comments/1x3uifp/i_built_a_cli_and_skill_to_help_claude_code/)

## Method

The Refac baseline was `0.1.4 (817d603, built 2026-11-01 16:27 UTC)`. The release binary and its Bun helper and dependencies were copied into the worker folder before running. The binary SHA-256 was `4af906c746f6601a745d76c8225baf3419a77252004b0c129e0c2cbf3b19c891`. Moves used Oxc and the installed TypeScript 6.0.3 resolver through Bun 1.4.5. Renames used the installed native Go TypeScript 7.1.0-beta. Two additional copies used the identical Refac binary and replaced only the language-server executable with `tsrs` or upstream TypeScript 7.1.1-rc for the guarded rename tests.

The corpus included the tree trial, both TypeScript fixtures, a reconstructed version of the earlier 16 rename requests, extra capture and Unicode cases, a two-project reference graph and a minimal Vue component. The small Astro project came from `Trials/Astro/fixture`. The mapped Astro copy used a configured `@astrojs/ts-content-mapper@0.2.0` and an MDX consumer on a separate exported name so a successful Astro rename could be judged independently. The larger real copies were the TanStack Router packages from commit `4756d760` and `Trials/Astro/real_zetun` with its existing mapper and 290 Astro components. TanStack used a generated root tsconfig with aliases derived from the package manifests. One copy retained 40 nested tsconfigs and the other removed them to reproduce the earlier one-config study. Its external dependencies were absent, so the independent compiler check compares new diagnostics to each starting snapshot. The real Astro copy also had pre-existing compiler diagnostics. The small Astro fixture additionally ran `astro build`.

The same LSP client opened an anchor, sent `textDocument/rename` or `workspace/willRenameFiles`, and recorded the complete reply. It negotiated UTF-8 positions and honored UTF-16 from servers that used it. It rejected overlapping edits and edits outside the disposable project before writing. File moves were made after applying the returned text edits. The audit checked paths and reference text, diffed source bytes, and replayed the independent TypeScript compiler. Correctness requires the expected files and references to follow and no new compiler errors. A clean compiler exit alone cannot detect changes in binding or public names.

Wall time and peak resident memory were measured from process start until exit on the owner's everyday Linux work machine, a 12-thread i5-1235U with 31 GiB RAM. Other workers, builds and apps were active. The measurements show direction and vary with the machine's load. Each invocation used a fresh project copy and fresh process, with filesystem cache warm. Linux `wait4` reports the highest RSS of a waited process. For the final tsz timeouts, the probe sampled the live process tree's highest kernel RSS watermark before killing it. LSP rows include the Python client and writing the result. Refac CLI rows include its preflight and verification. Copying, independent verification and networking were outside the timed interval.

## Symbol renames

The reconstructed 16-case suite had 14 editing cases and two requests that should stop. The edit checks distinguish a public rename from changing an import binding or a local name behind an export alias.

| Engine | Correct edits of 14 | Standard-library name | Existing declaration name |
|---|---:|---|---|
| Refac with Go beta, Go RC or tsrs | 14 each | Refused | Refused |
| Raw tsrs and both raw Go builds | 14 each | Refused | Applied and added three diagnostics |
| RipIDE | 5 | Refused | Refused after diagnostics |
| Structural-refactor | 11 | Applied | Applied and added three diagnostics |
| tsz | 5 | Applied | Applied |
| tsc-rs | 1 | Applied and added a diagnostic | Returned a virtual-file edit that the client rejected |

- For `inner → outer`, raw tsrs, both raw Go builds, RipIDE and sref changed `inner + outer` to `outer + outer`. The output still passed `tsc --noEmit`. Running the copied function with Bun changed its result from 3 to 4. All three Refac rename variants refused the change and preserved the original bytes.
- For `total → grandTotal` at the declaration, Refac and the two native families preserved the consumer's shorthand property key with `{ total: grandTotal }`. RipIDE and sref changed it to `{ grandTotal }`, which still typechecked. At the import site, the native families renamed the local binding with `import { total as grandTotal }`. These are separate requests with separate expected edits.
- The legacy alias fixture uses `baseUrl` and an actual `@/models/TaskManager` caller. Raw tsrs and both Go builds found that caller in this example. Their compiler config validation still rejects the legacy option, and all three Refac variants stopped at preflight. The earlier legacy miss still warrants the guard. tsz changed only the declaration and introduced a compiler error.
- Raw tsrs and matched Go followed an exported symbol from project A through a solution-style root to project B. Refac's file-list preflight refused the root because it did not list the anchor. Refac also refused the move at a root with project references. These observations apply to the two-project fixture.
- In the TanStack copy with nested tsconfigs, Refac and all three raw native engines accepted the `RouterCore.invalidate` rename and changed only its declaration. Independent checking found 223 new diagnostics. Removing the nested configs yielded 218 edits across 31 files and zero new diagnostics. The server and checker can agree on the edits while operating on different project scopes.

## File and directory moves

| Case | Refac | Raw tsrs | Other observations |
|---|---|---|---|
| Legacy trial tree and the modern wildcard-alias file move | Both complete | Both complete | Modern alias destination passed the independent compiler check. |
| Fixture file with named, type-only, namespace, dynamic, side-effect and barrel imports | Complete | 10 edits, clean compiler | Both Go builds and RipIDE passed. tsz inserted `.ts` endings that caused eight new diagnostics. sref edited callers and left the source in place. |
| Fixture models directory | Complete | Complete | Both Go builds passed. tsz left wrong relative imports. RipIDE refused the directory. sref returned exit 0 with the directory unchanged. |
| Dependent models and types directories in one request | Complete | 11 edits across six files, clean compiler | Both Go builds returned two replacements for the same span in `src/models/task.ts`. The probe rejected the edits. tsz moved both directories and added seven diagnostics. |
| Place `input.ts` at `lib/index.ts` beside existing `lib.ts` | Refused and rolled back | Used `./lib/index` and kept the original binding | Both Go builds and RipIDE also chose an unambiguous import. tsz's explicit `.ts` extension failed the compiler check. |
| Referenced project A, imported by B | Explicit refusal | Updated B's relative import, clean solution build | Both Go builds also passed. tsz wrote a disallowed `.ts` extension. tsc-rs did not implement the request. |
| Move `format.ts` in original Astro fixture | Astro build passed, including MDX | Updated TS imports and missed Astro and MDX imports. Astro build failed. | Both Go builds had the same gaps. The original fixture has no configured mapper. |
| Astro mapper installed, move a TS file or move `Badge.astro` | Both builds passed | Both builds passed | Both Go builds passed with the same mapper. |
| Vue mapper installed, move `label.ts` | Reported success with a stale `.vue` import and one new compiler error | Updated the `.vue` import and typechecked | Both Go builds and RipIDE also passed. Vue has no dedicated Refac move adapter in this baseline. |
| Move `not-found.ts` in TanStack | Both outgoing type imports followed and no new diagnostics | Left `import type { RegisteredRouter } from './router'` in the moved file. New TS2307. | Go also left this unresolved import in at least one run. |
| Move `site_Config.ts` in the real Astro site | TS, Astro and MDX imports followed | TS and Astro imports followed. The test MDX import was stale. | Both Go builds had the same MDX gap. All three raw LSP runs reported success with zero additional `tsc` diagnostics. The configured Astro mapper does not check MDX. |

The useful batch behavior is implemented in tsrs itself. It remaps every source and destination together, so imports between the moved paths get one edit for their final locations. This solves a specific planning problem. Refac still needs independent destination verification across all of its supported imports. [tsrs file-rename implementation](https://github.com/oxc-project/tsrs/blob/v7.1.0-rc.1/crates/tsrs_ls/src/file_rename.rs)

## Framework mappers

- With `@astrojs/ts-content-mapper@0.2.0`, Refac, tsrs and both Go builds renamed `formatDate` in the Astro template fixture and the result passed the Astro build. The raw LSP engines returned 10 edits. With the original fixture and no mapper, the raw engines changed the TS files and left stale Astro and MDX uses. Refac refused the rename and named the consumers.
- With `@vue/content-mapper@4.0.0-alpha.8` and the matching TypeScript peer installed, the raw tsrs and Go servers updated the TS declaration, Vue import and Vue template use. RipIDE's Vue adapter also passed. Refac's rename command refused the configured Vue project. A first run without the optional TypeScript peer produced TS18069 before any refactor and was discarded for coverage comparisons. [Vue tooling](https://github.com/vuejs/language-tools) · [TypeScript 7.1 RC](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/)
- With the separate `mdx-content-mapper@0.0.4` added to the Astro fixture, tsrs and both Go builds updated TS, Astro and MDX in one symbol rename and in a file move. `tsc --noEmit --runExternalCode` and `astro build` passed. Refac's move passed too. Its rename stopped because the copied project's mapper config needs an opt-in and this CLI only exposes Astro mapping. The real Astro site was tested with its existing config and no MDX mapper. [MDX mapper](https://github.com/remcohaszing/mdx-content-mapper)

## Time and peak memory

The TanStack corpus contains 2,071 TS, TSX and JS source files from the real packages. The one-config member rename below reproduced the earlier study's 218 edits across 31 files. Each engine produced byte-identical affected files across three cold processes, with no new diagnostics. Times and peak RSS are medians, with sample ranges.

| Invocation for `RouterCore.invalidate → invalidateCache` | Wall time in seconds | Peak RSS in MiB |
|---|---:|---:|
| Refac with installed Go 7.1.0-beta | 3.06 (2.79–5.46) | 358 (344–378) |
| Refac with tsrs | 1.37 (0.97–1.72) | 322 (321–330) |
| Refac with Go 7.1.1-rc | 2.69 (1.95–6.22) | 341 (325–345) |
| Raw tsrs LSP | 0.92 (0.57–1.67) | 283 (281–286) |
| Raw matched Go LSP | 2.04 (1.05–3.36) | 273 (272–277) |

| Invocation for moving `router-core/src/not-found.ts` into `src/navigation/` | Median seconds | Median peak MiB | New compiler diagnostics in each run |
|---|---:|---:|---:|
| Refac Oxc/Bun | 0.97 | 239 | 0 |
| Raw tsrs LSP | 0.37 | 235 | 1 |
| Raw matched Go LSP | 0.55 | 275 | 21 |

On the real Astro copy, the guarded Refac rename took 4.62 s and 305 MiB. The same Refac command with tsrs took 4.42 s and 377 MiB in a single run. The real site move took 0.95 s and 189 MiB through Refac and 1.60 s and 253 MiB through tsrs, which missed an MDX consumer. These single observations do not establish a performance trend. The starting copy produced three diagnostics for the site's virtual Expressive Code modules. The real site build was outside this run.

In the flat copy, tsz timed out at 70 s on both the member rename (9,337 MiB observed at the deadline) and the move (8,405 MiB). It also timed out on the nested-config public function, member and move requests. In the flat copy, tsc-rs returned a virtual-file edit for the member in 8.29 s and 215 MiB. The probe rejected it. The move returned method not found in 0.56 s and 122 MiB. RipIDE's public-function rename took 11.50 s and 1,298 MiB. sref took 7.68 s and 618 MiB, including its undo file. Both changed a larger public API surface than Refac's alias-preserving edit.

## Recommendation

| Option | Price and decision |
|---|---|
| Keep the current defaults and track tsrs | Lowest maintenance cost. Retains the tested move coverage and current rename protections. The nested-config result warrants a scope check regardless of the native engine. |
| Trial tsrs as an explicit rename engine, with Refac's checks | Best next experiment if a rename speedup matters. The pinned subprocess swap already works and halved median time against the matched Go RC on the 218-edit case. It adds binary distribution, an upstream version pin and a second engine to validate. Retest on an installed multi-project workspace and actual framework projects before changing the default. |
| Use tsrs for a file-move planner | The batch planner and the unambiguous `./lib/index` rewrite are useful. A production integration would need to retain Refac's destination resolution checks, outgoing import coverage, framework/asset edits, and rollback. Use the TanStack outgoing type import and the stale real MDX consumer as acceptance cases. |
| Embed the Rust language-service crates to remove the Bun move helper | Highest migration cost. Requires a Rust project host, compiler configuration and resolution parity, a replacement for the embedded source and asset handling, and a dependency toolchain bump. The RC source requires Rust 1.100, while this machine ran 1.99. The current CLI experiment provides evidence without taking on that integration. [Crate release policy](https://github.com/oxc-project/tsrs/blob/v7.1.0-rc.1/docs/RELEASING_CRATES.md) |

Keep the default engines. The next comparison belongs behind the existing rename safeguards, using a pinned **tsrs** binary and a matched Microsoft control. Raw LSP replies cannot establish binding safety or complete project coverage.

## Reproduce

The disposable worker folder contains `corpus.py`, the additional corpus scripts, `lsp_probe.py`, `bench.py` and `cases.json`. Every run writes `Runs/<name>/results.jsonl`, pre-change compiler output, the exact executable arguments, raw replies and the copied projects. Paths in the commands are from the repository root. See the [clone manifest](../Setup/repos_List.md) for the read-only source references.

```bash
worker=Scratch/Codex_Workers/Codex_2
export PYTHONDONTWRITEBYTECODE=1
python3 "$worker/bench.py" replay-safety --cases export_const import_site local_export standard_lib decl_collision local_capture legacy_paths_missed --engines refac refac-tsrs refac-go-rc tsrs go-matched go-beta tsz tsc-rs ripide sref
python3 "$worker/bench.py" replay-moves --cases fixture_file_move fixture_folder_move fixture_batch_move resolver_collision references_move astro_mdx_move astro_mapped_ts_move astro_mapped_sfc_move vue_mapped_move zetun_mixed_move --engines refac tsrs go-matched go-beta tsz tsc-rs ripide sref
python3 "$worker/bench.py" replay-mappers --cases astro_mapped_symbol vue_mapped_symbol astro_mdx_with_mapper_rename astro_mdx_with_mapper_move --engines refac tsrs go-matched go-beta
python3 "$worker/bench.py" replay-scale-rename --cases router_flat_member --engines refac refac-tsrs refac-go-rc tsrs go-matched --repeat 3
python3 "$worker/bench.py" replay-scale-move --cases router_flat_move --engines refac tsrs go-matched --repeat 3
```

For a fresh setup, copy `target/release/refac` and its installed helper resources into `Baseline/target/release/` and `Baseline/scripts/`, preserving the relative paths. Recreate `Rust_Guarded/` and `Go_RC_Guarded/` from that snapshot and replace only `scripts/node_modules/@typescript/typescript-linux-x64/lib/tsc` in those copies. Use the release links above for the Linux tsz and tsc-rs archives and verify their published SHA-256 files. Install the npm packages into the worker folder. The original seed inputs and tool paths are in the harness.

```bash
npm install --prefix "$worker/Tools" --ignore-scripts tsrs@7.1.0-rc.1 tsc6@npm:typescript@6.0.2 ripide@0.10.0 ripide-vue@0.10.0 structural-refactor@0.1.5 @types/node@26.6.11
npm install --prefix "$worker/Tools/Matched" --ignore-scripts typescript@7.1.1-rc
npm install --prefix "$worker/Tools/Vue" --ignore-scripts @vue/content-mapper@4.0.0-alpha.8 vue@3.5.47
ln -s "$(realpath "$worker/Tools/Matched/node_modules/typescript")" "$worker/Tools/Vue/node_modules/typescript"
npm install --prefix "$worker/Tools/Mdx" --ignore-scripts mdx-content-mapper@0.0.4 @types/mdx@2.0.13
for script in corpus framework_corpus legacy_corpus scale_corpus mdx_corpus; do
  python3 "$worker/$script.py"
done
```

The raw LSP commands are `tsrs --lsp --stdio`, `tsc --lsp --stdio`, `tsz-lsp` and `tsc-rs --lsp`. Send `initialize` with the project URI, `initialized`, and `textDocument/didOpen` for the anchor, then send the requested refactor. The probe sends the content-mapper registration before opening the anchor. To reproduce the batch conflict, send the two file-rename pairs in the same `workspace/willRenameFiles` request, including both folder moves from `fixture_batch_move`. To reproduce the scope miss, compare `router_member` to `router_flat_member`.

## Result of the trial

Refac now selects the pinned Rust engine with `REFAC_TS_ENGINE=tsrs`. The current Go server remains the default. The opt-in changes which executable supplies edits and references. Preflight, in-memory proof, the MDX guard, batch rollback and writing all run through the same code. The tests ran the same 35 TypeScript and Astro rename cases on each engine, including invalid selection and missing or wrong tsrs versions.

### Release measurements

Measured on 2026-12-07 on the owner's everyday Linux work machine, an Intel Core i5-1235U with 12 logical CPUs and 31 GiB RAM. Other workers, builds and apps were active. Treat the results as directional. Each row has three fresh processes on separate project copies, alternating which engine runs first. The table shows medians and sample ranges. The measurement covers the end-to-end release CLI, including preflight and mapper startup. It samples summed process-tree RSS every 20 ms, including mapper children. Filesystem copy and the independent compiler check are outside the timed interval.

| Workload | Engine | Time, s | Peak process-tree RSS, MiB |
|---|---|---:|---:|
| TanStack Router, 2,071 files, one config | Go 7.1.0-beta | 3.17 (3.16–3.69) | 362 (358–364) |
| TanStack Router, same request | tsrs 7.1.0-rc.1 | 1.49 (1.47–1.62) | 341 (335–346) |
| Real Zetun site, 290 Astro components, `--astro` | Go 7.1.0-beta | 3.93 (3.80–4.00) | 612 (609–665) |
| Real Zetun site, same request | tsrs 7.1.0-rc.1 | 2.60 (2.46–2.67) | 585 (564–592) |

Both engines produced byte-identical results in all six samples per workload. The TanStack change renamed `RouterCore.invalidate` in 218 places across 31 files. The Zetun change renamed `get_Localized_Link_Attributes` in 57 places across 25 files, including 24 `.astro` files. Independent TypeScript 7.1.1-rc checks found no new diagnostics on either output. The TanStack snapshot lacked external dependencies. The site's starting snapshot had three diagnostics for virtual Expressive Code modules. The real site build was outside this trial.

Median elapsed time fell about 53% on TanStack and 34% on Zetun. Median process-tree memory fell about 6% and 4%, respectively. Those are modest memory changes for these renames. This compares the two versions Refac ships, including their different TypeScript revisions. The matched-revision experiment above provides a separate port comparison.

### Default engine decision

Keep `tsrs` opt-in. Before making it the default, repeat the comparison on dependency-complete projects with nested configs, check that the server reaches the same callers as the compiler, and verify mapper and package behavior on the supported platforms. The 223-diagnostic nested-config case from the earlier study applies to both engines. In trace mode, the pinned Rust server rejects the shared client's null shutdown parameters. The client closes its input and reaps it. Removing that protocol warning belongs in the shared LSP transport.

```bash
REFAC_TS_ENGINE=go cargo test --test typescript rename -- --test-threads=2
REFAC_TS_ENGINE=tsrs cargo test --test typescript rename -- --test-threads=2
REFAC_TS_ENGINE=tsrs refac doctor typescript
```

The trial harness is `Scratch/Codex_Workers/Codex_2/Trial_2/measure.py`. It reads the saved `router_flat` and `zetun` seeds and runs the snapshot at `Trial_2/refac-release`. Pass a fresh output directory name to repeat the run. The sample JSON records the exact arguments, edit counts and per-run timing and memory.
