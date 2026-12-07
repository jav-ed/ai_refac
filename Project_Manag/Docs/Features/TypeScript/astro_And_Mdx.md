# Astro and MDX

`.astro` components and `.mdx` pages are code that imports other code, and most Astro sites have more of them than plain `.ts` files. Moves and symbol renames reach them as follows. The decision and the measurements behind it are in [Astro options](../../Investigation/astro_Options.md).

| Operation | `.ts` / `.js` | `.astro` | `.mdx` |
|---|---|---|---|
| Move the file | ✅ importers in all three kinds of file follow | ✅ its own imports (frontmatter, bundled scripts, assets) and its importers follow | ✅ its own `import`/`export` lines, its frontmatter paths, its Markdown links and its importers follow (the Markdown driver moves it) |
| Move a picture or page that code imports | n/a | ✅ imports in `.ts`, `.astro`, `.mdx` and `url()`/`@import` in `<style>` blocks and `.css` files follow | ✅ same |
| Move a `.css` file | ✅ importers (`import`, `@import`, `<style>`) and its own `url()`/`@import` follow | | |
| Move a file or folder that code names by a string | ✅ `base: "./src/Content/blog"` of a content collection, a font in a config object, `import.meta.glob` patterns | ✅ | ✅ |
| Move a picture a page names in its frontmatter, or the page | n/a | n/a | ✅ `image: ../assets/hero.webp` follows the picture, and the page keeps naming it from its new folder (`.md` pages too) |
| Move a published asset inside `public/` | ✅ literal site URLs follow | ✅ literal site URLs in templates and style blocks follow | ✅ Markdown links, images and literal URL attributes follow (`.md` pages too) |
| Move an Astro content entry | ✅ literal lookups and schema reference values follow the generated ID | ✅ literal lookups in frontmatter and bundled scripts follow | ✅ values for supported `reference()` schema fields follow |
| Rename a symbol exported from `.ts` | ✅ | ✅ with its mapper and `--astro` | ✅ with its mapper and `--astro` |
| Rename a symbol declared in a mapped file | ✅ imports and usages follow | ✅ with its mapper and `--astro` | ✅ with its mapper and `--astro` |

## Moves

The move engine (`scripts/ts_refactor.ts`, Oxc) reads three kinds of file:

- **`.ts`, `.js` and the rest**: as before.
- **`.astro`**: the frontmatter, every `<script>` without attributes, and the `src` of a `<script>` whose only attribute is `src` (Astro bundles it as an import), parsed by Astro's own compiler (`@astrojs/compiler-rs`, a locked dependency of `scripts/`). A `<script is:inline>`, `<script type="module">`, `<script async src>` or `<script define:vars>` is not bundled by Astro and is left alone (checked with `astro build`). Offsets are exact, also after emoji and Arabic text.
- **`.mdx`**: the `import` and `export` blocks at the top level, not frontmatter, code fences or prose. A block runs to the next blank line, and further while it is incomplete (a blank line inside an object does not end it).

A file the engine cannot read (a syntax error in a frontmatter) stops the move before anything is written, and the error names the file. Skipping it would leave its imports on the old path without a word.

A folder that holds only stylesheets (and no code of another language) is moved by this engine too; with pictures or pages next to the stylesheets it is a document folder, moved by the Markdown driver with the engine fixing the stylesheets' paths and their importers first. A folder with `.astro` files is code, not a "document folder": it used to be moved by the Markdown driver and reported as a success with its importers broken.

**Stylesheet paths.** `url(...)` (quoted or not) and `@import "..."` in the `<style>` blocks of `.astro` files and in plain `.css` files are paths too, and they are rewritten like imports: relative to the file, quotes kept, and a bare `url(logo.png)` stays bare when it can (`url(img/logo.png)`). The reader handles site-root paths through the public asset rules below. It skips external addresses, `#fragments`, `data:` URIs, anything a preprocessor builds (`$var`, `#{}`, `var()`) and text that is only in a comment or a string. A bare path that does not resolve is left alone (it may be an alias or a Sass partial); a `./` or `../` path that does not resolve stops the move of its file, as an import would. A path with a CSS escape stops the move, and so does a new path that cannot be written in an unquoted `url()` (a space), with the remedy in the message. A stylesheet imported without its extension (`@import "../Base/main"`, which Vite resolves to `main.css`) follows the file and is still written without it.

`.astro` and `.mdx` imports are resolved like any other asset (aliases, `baseUrl` and `paths` of the tsconfig are honoured) and keep their spelling: an alias import stays an alias, a relative one stays relative.

### Paths written as text

Some code names a file or folder by a string, not by an import. These follow a move too:

- **A string that is the path, from the project root, of a moved file or folder**, in the code of a `.ts`, `.js`, `.astro` (frontmatter, bundled scripts) or `.mdx` file: the `base` of a content collection (`base: "./src/Content/blog"`), a font in a config object, a path a build script reads (`"src/Assets/Imgs/"`). The string counts only when it is exactly such a path *and* it exists, so words, URLs, absolute paths, `..` paths, globs and text with spaces are never touched. A leading `./` and a trailing `/` stay. The path from the root does not depend on where the file holding the string is, so moving that file changes nothing here.
- **`import.meta.glob` and `Astro.glob` patterns** that start with `./`, `../` or `/`: the folder part follows a moved folder (and, for a relative pattern, the file that holds it), the rest of the pattern (`/*.webp`) is kept. A pattern with an alias, a pattern of a call with a `base` option, and a folder that does not exist are left alone. The keys of a glob's result are the paths its pattern names, so they change with it: code that writes such a key by hand (`photos["../assets/team/a.webp"]`) is not rewritten; a note says that the keys changed. A file that moves out of the folder a glob reads, or into it, leaves or joins the glob; no edit can prevent that, so it is reported (see *Notes after a move*).
- **Frontmatter values of `.mdx` and `.md` pages** such as `image: ../assets/hero.webp` follow an existing file or folder. When a page moves, its values keep pointing to the same files from the new location. The YAML reader handles quoted and plain scalars, flow mappings and lists, block scalars, and anchored values. It reads a folded or literal scalar as YAML decodes it, so a trailing newline matters. With `>-` or `|-` the path can occupy its own line. Refac edits an anchored path at its definition so aliases still resolve to it. Text such as `canonical: ../about` stays as written when it names no existing path. If the new path needs a different YAML representation, the error names the file and what to change. In an `.mdx` page an unclosed frontmatter fence is an error. In an `.md` page an unclosed leading `---` is read as prose.
- A folder of pages or pictures that the Markdown driver moves and code names by its folder name starts the engine too (see below).

### Public asset URLs

An existing file under Astro's `publicDir` has a site URL. With `base: "/docs"`, moving `public/logo.svg` to `public/brand/logo.svg` changes the URL from `/docs/logo.svg` to `/docs/brand/logo.svg`. Refac reads literal `base` and `publicDir` options from the exported Astro config. The defaults are `/` and `public/`. [Astro configuration reference](https://docs.astro.build/en/reference/configuration-reference/#base)

Refac edits literal strings in code, `src`, `href` and `poster` values in Astro templates, CSS `url()` and `@import`, and Markdown link and image destinations, including link definitions. Literal attributes in Markdown and MDX HTML also follow. The URL must point to an existing moved file. Refac keeps its query and fragment and encodes characters such as spaces in the new name. Moving a file out of `publicDir` is refused if a recognized URL would lose its target. Mentions in prose, code examples and data are reported.

### Content-collection IDs

Refac reads build-time `glob()` collections in `src/content.config.*` and matches the old and new paths against the collection's literal `base` and `pattern`. A `new URL("./entries", import.meta.url)` base is resolved from the content config. A moved base directory and a pattern's proven path prefix follow the move. An explicit `slug` keeps the default ID stable. Otherwise Astro slugifies the path relative to the collection base and uses the containing path for a nested `index` entry. Refac also recognizes custom callbacks that return the relative entry or remove its extension, including the callback used on Zetun Web. A computed generator for a moved entry requires a manual ID audit. [Astro Content Loader API](https://docs.astro.build/en/reference/content-loader-reference/#glob-loader)

When an ID changes, literal `getEntry("posts", "old-id")` calls and `{ collection, id }` lookups passed to `getEntry()` or `getEntries()` follow it. Literal defaults and values for local `reference("posts")` schema fields follow too, including nested objects and arrays. Refac refuses a collision or a literal lookup that would lose its entry. Notes show which IDs changed so the caller can check computed lookups and URLs derived from `entry.id`.

### Project configuration and loader data

When a directory moves, `tsconfig.json` values in `compilerOptions.paths`, `include` and `exclude` follow an existing path or the existing directory before a glob, such as `"./src/old/**/*"`. JSONC comments and formatting stay in place. Astro config strings that name an existing moved folder or its glob prefix follow too. Module checks use the updated alias targets.

Refac edits exact string values inside JSON and YAML files declared by an Astro `file()` loader or read directly by `astro.config` through a relative import or a literal Node file read. A `./` or `../` value is resolved from the data file and a path such as `src/assets/card.svg` from the project root. Only a value with an existing target follows the move. JSON and YAML comments, whitespace, and unrelated values stay in place where the format allows them. Other data files are scanned for remaining path mentions.

### Pages and pictures that code imports

`import art from "../assets/hero.svg"` in a component and `import Card from "../Card.astro"` in an `.mdx` page break when `hero.svg` or the page moves. The Markdown driver still moves pages, pictures and folders of them, and fixes their Markdown links exactly as without code. When code uses them, the TypeScript engine runs first, plans from the files where they still are, fixes the importers and the moved page's own imports, and renames nothing (`--external` of the helper); the Markdown driver then moves the files. A move that code does not touch never starts the engine.

The CLI starts the TypeScript helper when code names a file the Markdown driver is moving or when an Astro collection, public directory or data loader can refer to it. This includes pages that carry their own relative frontmatter paths. A project with an `import.meta.glob` or `Astro.glob` call starts the helper for every page or picture move so membership changes can be reported. The CLI checks for calls in code and outside examples in MDX. Only the format-aware readers decide which occurrences can be edited.

If the engine cannot fix the code, nothing has moved: the whole request fails. The Markdown driver's plan is made first, so a move it would refuse is refused before the code changes.

## Symbol rename

`--astro` or `REFAC_ASTRO=1` authorizes TypeScript 7 to run the project's content mappers from `node_modules`. This applies to Astro and MDX projects, including a project that uses only MDX.

Install the package for each extension the project uses and put its entry in the `contentMappers` array in `tsconfig.json`. MDX support was verified with `mdx-content-mapper@0.0.4` and requires Node.js 22 or newer. [MDX mapper setup](https://github.com/remcohaszing/mdx-content-mapper/tree/v0.0.4)

```jsonc
"contentMappers": [
  { "package": "@astrojs/ts-content-mapper", "extensions": [".astro"] },
  { "package": "mdx-content-mapper", "extensions": [".mdx"] }
]
```

Include the affected files in the TypeScript 7 config. Migrate `baseUrl` and `moduleResolution: node10` before renaming. A project with `.astro` files must list Astro sources when `--astro` is given. A config declaring mappers requires explicit opt-in.

```bash
refac rename --astro --file src/content/post.mdx --symbol edition --new-name volume --dry-run
```

The engine plans the edits and proves their bindings in memory. Refac also reads the original MDX imports and exports with Oxc and checks JSX tags, component attributes and JavaScript expressions against the planned ranges. The MDX parser separates prose, code examples and YAML frontmatter from executable source. Refac reparses the edited MDX before writing. A missing mapper or an uncovered MDX reference stops the rename with the file and first missed line. A failed write uses the same rollback as a TypeScript rename.

The MDX source check follows literal imports and script `export *` chains. Rename can be refused when a related page contains executable uses of the same spelling that Refac cannot independently distinguish. Computed module paths and framework-injected bindings depend on the language server's coverage. [Symbol rename](symbol_Rename.md)

### Versions

The default rename engine is TypeScript `7.1.1-rc` from the exact `typescript-native` alias in `scripts/package.json`. The optional `tsrs` engine tracks the same TypeScript revision. Both were checked with `@astrojs/ts-content-mapper` 0.2.0 and `mdx-content-mapper` 0.0.4. [Tool versions](../../Setup/tool_Versions.md)

## Notes after a move

A note is printed after the move (and in the preview of `--dry-run`) when refac knows that something is not exactly as before but cannot fix it. None of them stops the move.

- **A glob gains or loses a file.** `src/assets/team/a.webp is selected by the glob "../assets/team/*.webp" in src/components/Team.astro and will not be after the move.` and `src/assets/team/b.webp will be selected by the glob "../assets/team/*.webp" in src/components/Gallery.astro; src/other/b.webp was not.` Membership is computed with `Bun.Glob` (close to the `picomatch` that Vite uses; an exotic pattern could be judged differently) over every pattern of the call, excludes (`!pattern`) included; a renamed file that stays inside the pattern says nothing. Twenty lines at most, then `...and N more`.
- **A glob pattern was rewritten.** The keys of the result changed with it; code that writes a key by hand needs the same change.
- **Path mentions are still present.** Refac lists other text files that still name an old project path or, in data files, a relative path to the moved item. It also reports old public URLs left in prose, comments and data. The scan omits ignored files, lockfiles, dependencies and oversized data files. An old path embedded in a longer filename such as `src/Content/blog-old` is outside the match.
- **An Astro collection ID or membership changed.** The note names the old and new ID or the file that joins or leaves the glob. Check routes and computed lookups that use the ID.
- **Aliased asset imports were not checked.** `N rewritten import(s) of asset files through an alias could not be checked ...` when an alias import was rewritten but the resolver could not prove that it reaches the file.

## Known limitations and backlog

The remaining cases need different parsers or information that is available only at runtime. Search for the old path after a move and run the site's build.

### Left alone on purpose

- **Page-relative and composite template URLs** such as `<img src="../a.png">` and `srcset`. Astro copies these as page URLs. Refac handles bundled `<script src>` as an import and exact public asset URLs under the public asset rules.
- **Runtime-built paths** (`` `./img/${name}.webp` ``, `path.join(dir, file)`). The text does not contain the path; only running the code does. No static tool can follow them. The "still name a path" note covers the part that is a literal folder.

### Reported, not fixed

- **Glob membership.** A file moving into or out of a folder a glob reads changes what the glob matches; the move is still done and a note says which pattern. *To fix:* nothing can be edited to keep the file in the glob; the owner has to choose a pattern or a different target.
- **Hand-written glob keys** (`photos["../assets/team/a.webp"]`). Needs the type of the glob result to find the places that index it; the note is the cheap form. *To fix:* a TypeScript-LSP "find references" on the glob's variable, then a rewrite of string-literal index expressions.
- **Indirect config, schemas and data.** Calculated loader paths, imported schemas, and data read through a custom integration can hide which values are paths or IDs. Only the documented literal loaders, direct reads and local schemas are edited. Config and data path mentions are reported after the move.

### Not done yet

- **Sass and Less** (`.scss`, `.sass`, `.less`). They are not moved by refac ("Skipped (unsupported extension)"), and `url()`/`@import`/`@use` paths in them are not read when a picture moves. Partials (`_base.scss` imported as `base`) and load paths make a path not a file path. *To fix:* add the extensions to the stylesheet reader with the partial rule (`dir/_name.scss`, `dir/name/_index.scss`) and treat `@use`/`@forward` like `@import`; the check by resolution in `verifyPlan` needs a resolver mode for them.
- **Vue and Svelte** (`.vue`, `.svelte`). They keep pointing at a moved module. Owner decision: later. *To fix:* the same shape as `.astro`: a script-block reader per format (`<script>` / `<script setup>` / `<script lang="ts">`, style blocks) with offsets, the router rule for `.vue`/`.svelte` in `CODE_EXTENSIONS`, and and, for rename, a content mapper for the language server like the Astro one (candidates to evaluate: Volar's TypeScript plugin for Vue, `svelte2tsx` for Svelte).

### Verification limits

- The 50-item Zetun sweep under `Trials/Astro/real_sweep.sh` moves one item at a time, builds and moves it back, then compares the input tree including `tsconfig.json`. Both Vite bundles must finish. The copy's `/og_Manifest.json` prerender requires a local `.astro/fonts` cache.
- A real-site `--astro` batch renamed a component prop, a utility used by `.astro` and `.ts`, and an Astro frontmatter variable used in a template. Both Vite bundles completed with the edits. The same font-cache issue occurred in the baseline build.
- The MDX-enabled Zetun trial renamed the Mermaid component's local bindings in 44 pages, its shared `caption` prop, and the site's configuration export. Refac applied 418 edits across 70 files. Both Vite bundles completed and prerender reached the same font-cache error.
- The engine moves at most 30 files per call.
- `Bun.Glob` is called without the `dot` option, so dotfiles are not matched (picomatch's default is the same); not tested against a real folder of dotfiles.
- The Astro language server (`@astrojs/language-server` 2.17.3) crashes on folder, image and CSS moves (`TypeError` in `volar-service-typescript`). Moves do not use it, so this only matters if it is ever tried as an alternative; not reported upstream yet.

## Tests

- Engine: `scripts/Tests/TypeScript/components.test.ts` (readers, UTF-16 offsets, moves, external moves, asset formats, stylesheets, component users), `script_src.test.ts`, `path_strings.test.ts`, `globs.test.ts` and `frontmatter.test.ts`.
- Astro move scenarios: `Trials/Astro/run_move_gaps.sh` checks the five move features against separate copies of the fixture and runs `astro check` and `astro build` on each. Their unit tests are in `scripts/Tests/TypeScript/Astro/`.
- Routing: `src/logic/grouping/referenced/tests.rs` (`tests/globs.rs` for calls versus mentions) and `src/logic/grouping/route/tests.rs`.
- The project file set without a `tsconfig.json`: `scripts/Tests/TypeScript/ignored.test.ts`.
- Through the CLI: `tests/typescript/astro/` (components, pages and pictures, paths written as text, rename and `--astro`). The rename tests link the pinned Astro and MDX mappers from `scripts/node_modules`. `mdx_rename.rs` covers MDX tags, expressions, exports, partial coverage and rollback on both engines.
