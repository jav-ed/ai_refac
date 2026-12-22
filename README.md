<p align="center"><img src="Project_Manag/Docs/Brand/refac-mark.svg" width="96" alt="refac logo: a gold tile passing up through a teal pointed arch"></p>

# AI refac

Move files and folders or rename symbols, and every import, reference and link follows. A command-line tool for scripts and AI agents, on Linux.

**[Documentation](https://refac.javedab.com/docs)** · **[Install](#install)** · **[For AI agents](https://refac.javedab.com/docs/ai)** · **[Releases](https://github.com/jav-ed/ai_refac/releases)**

```bash
refac move --project-path . --source-path src/util.ts --target-path src/lib/util.ts
```

## What each language needs

> [!TIP]
> **Install only what you use.** A language needs its tool only when you move or rename in that language. No Kotlin in your project? Then you can skip Kotlin.

| You work in | You need | How to get it |
|---|---|---|
| Markdown | nothing | ready |
| TypeScript, JavaScript, Astro, MDX | Bun | [bun.sh](https://bun.sh) |
| Rust | rust-analyzer | `rustup component add rust-analyzer` |
| Go | gopls | `go install golang.org/x/tools/gopls@latest` |
| Python | Rope to move, basedpyright to rename | `pip install rope basedpyright` |
| Dart, Flutter | the Dart SDK | [dart.dev/get-dart](https://dart.dev/get-dart), included with Flutter |
| Kotlin, Android | JetBrains' Kotlin server and JDK 17 or newer | see below |

<details>
<summary><b>Kotlin and Android</b></summary>
<br>

The Kotlin server is made and published by JetBrains. refac does not contain it and only tells you how to get it.

1. Run `refac doctor kotlin`. It prints JetBrains' download link, the checksum and each step.
2. Set `REFAC_KOTLIN_SERVER` to the server you unpacked.
3. For Android, also set `ANDROID_HOME`.

It is a large download, and each build stops working after about four weeks. `refac doctor kotlin` tells you when you need a newer one.

</details>

<details>
<summary><b>Renaming in Astro and MDX</b></summary>
<br>

Moving files needs only Bun. Renaming a symbol with `--astro` also needs Node.js and a small package in your project: [the setup](https://refac.javedab.com/docs/languages/astro/rename#set-up-the-mapper).

</details>

Not sure what you already have? Ask refac:

```bash
refac doctor          # every language: ready, MISSING or BROKEN
refac doctor kotlin   # the steps for one language
```

`MISSING` for a language you don't use is fine.

## Install

Linux x86_64. No Rust needed:

```bash
V=0.1.7
curl -LO https://github.com/jav-ed/ai_refac/releases/download/v$V/refac-$V-linux-x86_64.tar.gz
curl -LO https://github.com/jav-ed/ai_refac/releases/download/v$V/SHA256SUMS
sha256sum -c SHA256SUMS
mkdir -p ~/.local/share/refac ~/.local/bin
tar -xzf refac-$V-linux-x86_64.tar.gz -C ~/.local/share/refac
ln -sfn ~/.local/share/refac/refac-$V-linux-x86_64/refac ~/.local/bin/refac
refac --version
```

<details>
<summary><b>Build it from source</b></summary>
<br>

You need Rust 1.100 or newer.

```bash
git clone https://github.com/jav-ed/ai_refac.git
cd ai_refac
scripts/install.sh
```

Keep the checkout: refac runs from it. After a `git pull`, run `scripts/install.sh` again.

</details>

If your shell cannot find `refac`, or you want to update it, see [Installation](https://refac.javedab.com/docs/getting-started/installation).

## Use it

Preview a move, then run it without `--dry-run`:

```bash
refac move --dry-run --project-path . --source-path src/util.ts --target-path src/lib/util.ts
```

Move several files in one call. The first source goes to the first target, and so on:

```bash
refac move --project-path . \
  --source-path src/a.ts --target-path src/x.ts \
  --source-path src/b.ts --target-path src/y.ts
```

Rename a symbol and everything that uses it:

```bash
refac rename --project-path . --file src/lib/util.ts --symbol total --new-name grandTotal
```

`--project-path` is the folder with your `tsconfig.json`, `Cargo.toml`, `go.mod`, `pyproject.toml` or `settings.gradle.kts`. Every command explains itself with `--help`, and [Usage](https://refac.javedab.com/docs/getting-started/usage) shows the rest: folders, long lists, Rust modules and JSON output.

## For AI agents

An agent that moves a file by hand reads and edits every file that imports it. With refac it is one call, and `--json` gives it an answer it can read.

The repository has a skill that teaches your agent when and how to use refac: [`.agents/skills/refac-cli`](.agents/skills/refac-cli). [Set up the skill](https://refac.javedab.com/docs/ai/skills) for Claude Code, Codex, Gemini CLI, Cursor and others.

## Good to know

> [!IMPORTANT]
> A move or rename changes your files at once. Commit first or use `--dry-run`, and run your own build and tests afterwards.

- **Existing files** are never replaced: refac stops and names the file in the way. Version 0.1.6 and older could replace a file when moving Python, Dart, Go or Rust, so please update.
- **Whole folders** move in TypeScript, JavaScript, Astro, Kotlin and Markdown. In the other languages, list the files.
- **Go** moves a whole package: when one file goes to another folder, all files of its folder go along.
- **Rust** files go to another folder with `refac move-module`, not with `move`.
- **Python** imports that go through an `__init__.py` re-export are not updated.
- **Renames** leave strings and comments alone, so search for the old name afterwards.

Each language has its own page with all its limits: [Languages](https://refac.javedab.com/docs#languages).

## Why refac exists

I was building an AI agent workflow, and moving one file meant reading and editing every file that imported it. That was slow, used many tokens, and one missed import broke the build. Refactoring tools solved this long ago, so refac gives them to agents as one command.

## More

- **Questions and problems:** [open an issue](https://github.com/jav-ed/ai_refac/issues). For a larger change, please open one before the pull request.
- **How it works and how to test it:** [developer docs](Project_Manag/Docs/doc_Start.md) and the [build guide](https://refac.javedab.com/docs/development/build-guide).
- **License:** open source under the [Islamic Software License, Copyleft (ISL-C) 1.2](LICENSE). You may use, change and share it, and changed versions stay open too. It does not allow harmful uses, so it is not on the OSI's list.

---

Responsibility · [Inshallah](https://refac.javedab.com/inshallah)

Created by [Zetun Web](https://zetunweb.com/en/)
