---
name: default-tools
description: "Map of the shared tools on these machines: mise for system tool installs, Just for recurring commands and hk for git hooks. Use when installing or updating a shared tool, writing or finding a Just recipe, or editing hk.pkl or a git hook."
---

# default-tools

The tools below come up in most repositories on these machines. Find the one the task needs and open its page; each page holds the commands and rules for that tool.

| Tool | Reach for it when | Page |
| --- | --- | --- |
| Mise | installing or updating a shared CLI tool; a mise shim, `mise.toml` or `/etc/mise/config.toml` comes up | [Mise](Mise/mise.md): install method order, layout, the install, link, update and verify commands, and what never to do (shims, activation, mise tasks) |
| Just | a long command is about to run a second time; adding, changing or finding a recipe | [Just](Just/just.md): finding recipes, where a recipe goes, variables, comments, quoting `[doc()]` and other strings (an apostrophe breaks a single-quoted one), keeping recipes short |
| hk | a repository has `hk.pkl`; hooks fire twice, not at all, or cannot find a tool; bypassing a hook once | [Hk](Hk/hk.md): install modes, core commands, `hk.pkl` essentials, bypass and skip, troubleshooting |

## Owned elsewhere

- Driving a browser with `playwright-cli`, where its output belongs, the owner's own Brave, and updating playwright-cli: the `web-dev` skill.
- Where screenshots and other disposable output go (`Scratch/`), and a webpage project's dev server and visual tests: the `doc-start` skill.
- Moving skills between projects and the vault with `skillmirror`: the `skill-writer` skill.
- Secrets and encrypted config (sops, age, fnox): the `secrets` skill.
