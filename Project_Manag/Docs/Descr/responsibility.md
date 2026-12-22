# Responsibility

Refac_Cli_Code owns the refac command and the source of truth for what it does.

## This repository

- Implement and test moves, symbol renames, and their refusals and reports. [Capabilities and language support](abilties.md), [Testing and debugging](../Guides/testing_And_Debugging.md)
- Maintain built-in help and guide text, engineering docs, and language tool setup. [Engineering docs](../doc_Start.md), [Language servers](../Setup/language_Servers.md)
- Maintain the `refac-cli` agent skill. [Agent skill](../../../.agents/skills/refac-cli/SKILL.md). It is the one skill git tracks here: the skill list names it as `local` and `.gitignore` re-includes it, because the README and the public site send people to it and `skillmirror install` must not replace it. After an edit, `skillmirror promote refac-cli --sync` takes it to the vault and the other projects. Editing only one side loses text: between v0.1.5 and 2026-12-22 a sync put an older copy back.
- Build and package the CLI for release. [Release process](../Setup/release_Process.md)
- Own the project's doorway artwork and the CLI license. [Logo](../Brand/logo.md), [License](../../../LICENSE)

## Refac_Docs

Refac_Docs owns the public site (the landing page, the Astro Starlight docs and the Inshallah page), its audience-facing guides, and the site build and search. Start at its `Project_Manag/Docs/doc_Start.md`.

- **Behavior and wording.** This repository owns the commands, tools, refusals, and reports. When any changes, check the page-to-source map in Refac_Docs (`Project_Manag/Docs/Descr/public_Docs_Scope.md`) and update the affected public explanation.
- **Release archives.** This repository owns the archive and source installer. When the version, target, archive layout, checksum, or installer changes, check Refac_Docs (`src/content/docs/docs/getting-started/installation.md`).
- **Agent skill.** This repository owns `.agents/skills/refac-cli/`. Refac_Docs (`src/content/docs/docs/ai/`) links to it and describes installation. Check those links and steps when the skill moves or its setup changes.
- **Brand files.** This repository owns the doorway artwork. Refac_Docs (`public/favicon.svg` and `src/Assets/brand_Mark.svg`) uses copies: check them after artwork changes. The GitHub preview is drawn here (`just social-preview`) with the fonts of Refac_Docs.
- **License.** This repository owns `LICENSE` and includes it in archives. When it changes, check the license wording and link in Refac_Docs (`src/content/docs/docs/index.mdx`) and the wording in the footer of its landing and Inshallah pages (`src/Components/Site/Site_Footer.astro`).

## 01_Refac

This plain workspace folder holds both checkouts. Its `README.md` describes the layout and links to the two repositories.

## Where a shared fact belongs

Write the fact in the repository that owns it and leave a brief pointer in the other. The shortcuts resolve in [Internal repository paths](../Setup/internal_Repo_Paths.md).
