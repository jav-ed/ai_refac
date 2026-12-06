# Updating playwright-cli

Two things are updated, often apart: the `playwright-cli` binary (npm releases) and its skill. The skill's source is `skills/playwright-cli/` in the GitHub repository `microsoft/playwright-cli`, whose `main` can carry skill changes before the next release. The skill is updated once in the vault, never by hand and never in a project, then rolled out from there to every web project. Done means: the binary is current, the vault holds upstream's skill, no clone is left behind, and every web project's copy equals the vault.

Steps 3 to 6 write to the vault or to other repositories: ask the user and wait for a clear yes first (the `skill-writer` skill's rule). Commit the vault and the projects only when the user says so.

## 1. Check what is due

```bash
playwright-cli --version                    # installed binary
npm view @playwright/cli version            # latest release
gh api 'repos/microsoft/playwright-cli/commits?path=skills/playwright-cli&per_page=5' \
  --jq '.[] | .commit.committer.date[:10] + " " + (.commit.message | split("\n")[0])'   # latest skill changes
```

## 2. Upgrade the binary

It is a shared system tool (`npm:@playwright/cli` in the mise manifest); upgrade it the way the `default-tools` skill's Mise page says. It needs root: when sudo asks for a password, hand the command to the user. Check `playwright-cli --version` afterwards.

## 3. Replace the vault's skill with upstream

Clone only the skill folder into a temporary folder, compare, and replace the vault's copy whole (never merge: a page upstream dropped must not stay behind).

```bash
VAULT=$(cat ~/.config/skillmirror/vault)        # skillmirror's vault pointer
SKILL_DIR=$VAULT/Web_Skills/playwright-cli     # its folder: `skillmirror info playwright-cli` names the group
TMP=$(mktemp -d)
git clone -q --depth 1 --filter=blob:none --sparse https://github.com/microsoft/playwright-cli.git "$TMP"
git -C "$TMP" sparse-checkout set skills/playwright-cli
diff -rq "$TMP/skills/playwright-cli" "$SKILL_DIR" && echo "already current"
rm -rf "$SKILL_DIR" && cp -r "$TMP/skills/playwright-cli" "$SKILL_DIR"
git -C "$VAULT" add -A "$SKILL_DIR"
git -C "$VAULT" diff --cached --stat -- "$SKILL_DIR"   # what changed, to tell the user
```

`main` may describe a command the installed release does not have yet: a command the skill names that fails as unknown means the binary is behind, not the skill.

Without GitHub, the installed binary writes the skill of its own release: run `playwright-cli install --skills=agents` in an empty temporary folder and copy its `.agents/skills/playwright-cli/` the same way. Never `--global`: that writes into the home folder, outside the vault and every repository.

## 4. Clean up

```bash
rm -rf "$TMP"   # the clone (or the installer's temporary folder)
```

Nothing of the update stays in a repository or in `Scratch/`. The installer may download browser parts into `~/.cache/ms-playwright`; that cache is Playwright's own and stays.

## 5. Roll it out

Every web project carries `playwright-cli` together with this `web-dev` skill: the web profiles in the vault's `config.yaml` list both, so `skillmirror add --profile <name>` gives a new project the pair.

```bash
skillmirror sync playwright-cli --dry-run   # projects that have it and would change
skillmirror sync playwright-cli -y          # update them
skillmirror sync playwright-cli --check     # every copy equals the vault
```

`sync` only updates projects that already have a skill. A web project without the pair (one with `web-comp-tools` or another web skill) gets it with `skillmirror add web-dev playwright-cli --project <dir> -y`, after a `--dry-run`.

## 6. Leave test copies alone

A copy inside another project's test folder (for example a fixture under `Trials/`) shows up in the sync as one more project. It is test data, not a project: leave it at its version unless the user asks, and say so in the report.
