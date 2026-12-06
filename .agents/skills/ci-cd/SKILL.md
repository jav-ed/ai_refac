---
name: ci-cd
description: "Defines the Woodpecker CI/CD workflow for three kinds of project on a local runner: Astro static sites, one compiled Rust tool installed on a host, and application releases (a Rust service or a Bun app) packed as an archive and installed on a host by a root-owned release command. Use when adding a project pipeline, choosing which pipeline shape a repository needs, checking Forgejo/Woodpecker triggers, debugging a deploy or release, creating a Forgejo repository, or working with Zetun CI/CD platform access."
---

# ci-cd

This skill covers the project-pipeline workflow for Zetun repos: Woodpecker local-backend pipelines, Forgejo-triggered runs, project-level `Code/CI_CD/` scripts, mandatory `justfile` shortcuts, and the three ways a build reaches production. The pipelines share one skeleton and differ only in what they build and how it is installed, so the language (Rust, Bun) is a page inside a shape and never a separate skill.

The tools the pipeline steps call (the compressor, the OG generator, the `indexnow` binary, the accessibility audit) are described once, in the `web-comp-tools` skill: what each does, how to run it, and how it fails. This skill owns the steps, the templates, and the `env.env` keys that name those tools.

Default assumption: Forgejo and Woodpecker already exist, the user has access, and the platform is healthy. Do not start by repairing platform services. Enter [Platform](Platform/linker_Platform.md) only when the user asks for shared setup/repair or an error clearly shows Forgejo/Woodpecker itself is broken.

Current active deployment target: `main` to production. The optional `test` branch / internal non-production environment is WIP design only; do not configure it unless the user explicitly asks to work on that deferred design.

## What does the repository ship?

| It ships | Shape | Where it lands | Start here |
|----------|-------|----------------|------------|
| A built static site (Astro) | Static site | A dated release folder; a `dist` symlink swap that Caddy serves | [Integration](Application/Integration/first_Setup.md) and the Template root |
| One Rust executable | Rust binary tool | An atomically replaced file on a host | [Rust binary tool](Application/Integration/rust_Binary_Tool.md) |
| A running application (a Rust service, a Bun or Node server, a Go service) that the host must restart | App release | `releases/<id>/` and a `current` link, installed by a root-owned release command that checks health and can return | [App release](App_Release/linker_App_Release.md) |
| A Rust HTTP service released by an operator, with CI only checking quality | Quality gate only | Nothing from the pipeline | the `rust-service-hosting` skill |

Rust or Bun alone never picks the shape. A Rust service and a Bun app that both end in an archive on a host are both app releases; only their middle steps differ, and those are one page each inside [App release](App_Release/linker_App_Release.md).

## Project shape (every shape)

Every integrated repo has:

```text
.woodpecker.yml      # Woodpecker entrypoint; calls scripts through CI_REPO_PATH
justfile             # mandatory local shortcut recipes
Code/CI_CD/          # implementation: Config/env.env, Lib/runtime.sh, Steps/*.sh
```

Rules that hold for all of them:

- The shell scripts in `Steps/` are the execution layer. Woodpecker calls them directly by absolute path (`$CI_REPO_PATH/Code/CI_CD/Steps/<step>.sh`); `just` only wraps the same scripts for humans and never owns env loading or tool installation.
- `.woodpecker.yml` owns `CI_REPO_PATH` and nothing else project-specific. `Code/CI_CD/Config/env.env` owns every project and deploy value.
- `skip_clone: true`, local backend, existing working directory. CI never clones, checks out or cleans, and uses only the tools already on the runner: a missing tool stops the preflight step with the command that installs it outside the pipeline.
- No soft fallbacks. A missing value, a template placeholder (`__SET_*__`) or a missing tool is a hard error that names the file, the value and the fix.
- A repository that keeps its pipeline folder under another name (for example `Code/Operations/<Name>_Deploy_Pipe/`) with the same `Config/`, `Lib/` and `Steps/` inside has the same shape; where this skill writes `Code/CI_CD/`, read that folder.

## Static site: main path

For a new or repaired Astro project pipeline:

1. Confirm platform assumptions only if needed: Forgejo/Woodpecker running, user access available.
2. If `Code/CI_CD/` is missing, copy the template through [Integration](Application/Integration/first_Setup.md).
3. Complete variables through [Configure variables](Application/Integration/configure_Variables.md): `.woodpecker.yml` owns `CI_REPO_PATH`; `Code/CI_CD/Config/env.env` owns project/deploy values.
4. Run local checks without pushing: `just Step_01_Install`, `just Step_02_Build`, `just Step_03_Og_Images`, and `just Step_04_Compress`, or call the matching `Code/CI_CD/Steps/*.sh` scripts directly.
5. Confirm `.woodpecker.yml`, `justfile`, and `Code/CI_CD/` are committed on `main`.
6. Confirm or create the trigger path: Woodpecker repo activation plus Forgejo webhook.
7. Trigger the required Woodpecker run on `main`; deploy is step `05_Deploy`.

When secret-backed commands are needed, read the default-tools Fnox docs first, then use the skill-owned `Platform/Secrets/fnox.toml` documented in [Secrets and access](Platform/Secrets/secrets_And_Access.md). This file is intentionally inside the skill so the skill folder remains portable.

## Common routes (every shape)

- Already integrated and only need normal operation: [Active use](Application/Active_Use/daily_Workflow.md).
- Need to know whether a push produced a pipeline, which step failed, or what a step's log says: [Read a pipeline run's output](Application/Active_Use/read_Pipeline_Output.md), a GET-only helper for Woodpecker.
- Repo has the pipeline files but Woodpecker does not run: [Trigger checks](Application/Trigger/repo_Trigger_Checks.md), then [Trigger setup](Application/Trigger/repo_Trigger_Setup.md) only after a missing webhook or Woodpecker activation is confirmed.
- Adding or operating semantic IndexNow notifications on a static site: [IndexNow notifications](Application/Integration/indexNow_Notifications.md); what the `indexnow` binary does is in the `web-comp-tools` skill.
- A new, empty repository is needed on Forgejo (after the user confirms owner, name and visibility): [Create a repository](Platform/API_Work/create_Repository.md).
- Forgejo, Woodpecker, access, or service health looks broken: [Platform](Platform/linker_Platform.md), and stop treating it as an application problem.

## Repository overrides

A repository's own pipeline document wins over this skill. Open `Project_Manag/Docs/Architecture/deployment_Pipeline.md` (relative to the repository root) before relying on this skill for how that repository's pipeline works: what it says wins, and this skill applies where it is silent. A missing file means nothing is overridden. A repository whose pipeline document lives elsewhere puts a one-line pointer at that path.

How firmly the skill holds:

- **Contract** (the owner's policy; change only on the owner's explicit instruction, never as an improvement): run the existing working directory without Git operations, use only installed tools, hard errors instead of fallbacks, no secret or user data in a release, nothing installed on the host by the pipeline.
- **Default** (a repository may change it and says so in its pipeline document): the `Code/CI_CD/` folder name, step numbering and names, the retention count, the health wait, the archive name, the `CI_AUTO_DEPLOY_ENABLED` setting.
- **Starting point** (adapt it): the contents of the template step scripts and the stack pages' commands.

## Navigation

- [App release](App_Release/linker_App_Release.md): the pipeline for a running application packed as an archive and installed by a root-owned host command: the six-step skeleton, the shared release contract (archive, release id, handoff, working-directory policy), one page each for the Rust and Bun steps, and how to start a new one from `Template/App_Release/`. Read it for any Rust service or Bun app that is released to a host.
- [Rust binary tool](Application/Integration/rust_Binary_Tool.md): one compiled tool installed atomically on a host, with explicit Rustup variables, an isolated-HOME test and modular Just recipes.
- [Application](Application/linker_Application.md): one repo's integration, trigger checks and setup, active use, reading a pipeline run's output, and the optional IndexNow overlay.
- [Platform](Platform/linker_Platform.md): shared Forgejo/Woodpecker service checks, API discovery, creating a Forgejo repository, and secret-backed access.
- [Optional internal test environment](Deferred/test_Environment.md): WIP notes for a possible `test` branch deployment target, including the distinction between private/owned domains and client projects; not active setup instructions.
- [Architecture](Architecture/architecture.md): Woodpecker + just shape, local backend assumptions, `skip_clone: true`, and known tradeoffs.
- [Release layout, retention and rollback](Architecture/release_Layout.md): how a static-site deploy lands in a dated release folder, the atomic `dist` symlink swap, how many releases stay, manual and automatic rollback, and what a repository may override. Read it before changing the static deploy step, the retention count, or a rollback. An app release has its own layout in the [Release contract](App_Release/release_Contract.md).
- [Limitations](Deferred/limitations.md): current single-machine/single-worker scope and what must change before multi-machine, multi-worker, or containerized CI use.
- [Template](Template/): copyable baselines. The root is the Astro static-site template, [Template/IndexNow](Template/IndexNow/) is its opt-in notification overlay, [Template/Rust_Binary](Template/Rust_Binary/) is the compiled-tool template, and [Template/App_Release](Template/App_Release/) is the app-release skeleton whose stack steps are filled from the Rust or Bun page. Templates intentionally contain broken placeholders where project values must be reviewed.
