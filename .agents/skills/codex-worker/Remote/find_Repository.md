# Find or create the repository on the server

*The first step whenever the user wants a change made on g12: is the repository there, and if not, how it gets there. Written for the owner's two machines (javPc, where the agent runs, and g12); read it before `codex_host.sh` touches a repository on g12 for the first time.*

## The rules

- **skillmirror lives on javPc only.** It changes the skills of every repository at once, so one wrong change on a second machine would spread everywhere. g12 never runs it; a repository gets its skills on javPc and reaches g12 through git.
- **A new repository is born on javPc,** goes to Forgejo (`git.zetunweb.com`), and g12 clones it from there. g12 then has a clean, normal clone with all skills, and `sync` pulls through Forgejo. The one exception is a repository the owner wants on GitHub (public work, such as research); it then takes the GitHub route in [3b](#3b-a-new-repository-on-github), and `sync` pulls through GitHub.
- **Paths mirror each other.** g12's `~/Desk/Code` stands for javPc's `~/Schreibtisch/Javed/0_Right_Sirat/1_Code`; the path below stays the same. javPc `1_Code/02_Online_Presence/my-project` is g12 `~/Desk/Code/02_Online_Presence/my-project`. Repositories cloned before this rule live elsewhere on g12 (for example `~/Desk/Shadi/01_Rishta_Web`, `~/Desk/Zetun_Web/10_Web_Runtime`): they keep their folder name and their Forgejo remote, not the path.
- **Reaching g12** (the ssh alias, `ssh -n` in loops, the login PATH) is the `remote-helper` skill's subject; this page only uses it.
- **Never create a repository without asking.** Not found means: tell the user it was not found and where you looked, and ask whether to create it.

## 1. Look for it

From the repository root on javPc:

```bash
rel=${PWD#$HOME/Schreibtisch/Javed/0_Right_Sirat/1_Code/}     # the path below the code root
url=$(git remote get-url origin)

# a) the mirrored path
ssh -n g12 "test -d ~/Desk/Code/$rel/.git && echo found: ~/Desk/Code/$rel"

# b) any clone with the same remote (older repositories)
ssh -n g12 'find ~/Desk -maxdepth 7 -name .git -type d -prune 2>/dev/null | while read g; do r=${g%/.git}; echo "$r $(git -C "$r" remote get-url origin 2>/dev/null)"; done' | grep -F " $url"

# c) the same folder name, as a last hint (confirm with the user before using it)
ssh -n g12 "find ~/Desk -maxdepth 7 -type d -name '$(basename "$PWD")' -not -path '*/node_modules/*' 2>/dev/null"
```

**Found:** use that clone as the TARGET (`g12:<path relative to ~>`), run `codex_host.sh TARGET sync`, and start the worker. Record the path in the project's machine-paths doc if it is not there yet.

**Not found:** stop and ask: "I did not find <repo> on g12 (looked at ~/Desk/Code/<rel>, by remote <url>, by folder name). Shall I put it there?" Then continue with 2 (the repository exists on javPc) or 3 (it does not exist yet).

## 2. The repository exists on javPc, not on g12

1. **It needs a Forgejo remote.** If `origin` is Forgejo, go on. If it is elsewhere (GitHub) or missing, ask the user whether to add a Forgejo repository; create it as in 3, step 3, and add it as a remote (`git remote add forgejo https://git.zetunweb.com/<org>/<name>.git`, or as `origin` if the user says so). Push the branch.
2. **Clone it on g12 at the mirrored path:**
   ```bash
   ssh -n g12 "git ls-remote https://git.zetunweb.com/<org>/<name>.git >/dev/null && mkdir -p ~/Desk/Code/$(dirname "$rel") && git clone -q https://git.zetunweb.com/<org>/<name>.git ~/Desk/Code/$rel"
   ```
   The `ls-remote` first proves g12 can read it; existing g12 clones use the same https form.
3. Record the path, then `sync` and start as usual.

Without Forgejo, `codex_host.sh TARGET init` and `sync` make a push-only clone over ssh instead. Use it only when the user does not want the repository on Forgejo.

## 3. A brand-new repository

All on javPc:

1. **Agree on the path, the Forgejo organisation and the name** with the user. The path is under the code root; organisations in use include `infra`, `Rishta` and `inform_Space`.
2. **Create it with its skills:** `skillmirror init ~/Schreibtisch/Javed/0_Right_Sirat/1_Code/<path> <skills>`, which brings the mandatory skills, git, the `doc-start` scaffold and `AGENTS.md` (the `skill-writer` skill documents `init` and its options). Then fill the docs as the `doc-start` skill says, and make the first commit.
3. **Create the Forgejo repository** as the `ci-cd` skill's "Create a repository" page says (token checks, the call, the expected answer); install that skill where it is missing. It changes the server: confirm organisation, name and visibility with the user first.
4. **Push:** `git remote add origin https://git.zetunweb.com/<org>/<name>.git && git push -u origin main`.
5. **Clone on g12** as in 2, step 2, and record the path in the new repository's machine-paths doc.

## 3b. A new repository on GitHub

When the owner asks for GitHub instead of Forgejo, usually because the work is public. Tested 2026-12-07 with `jav-ed/web-perf-studies` (javPc `1_Code/04_Research/01_Public/01_Web_Perf_Studies`). All of it changes GitHub: confirm the path, the name and the visibility with the user first.

1. **Create it on javPc** as in 3, steps 1 and 2. The folder keeps the improved_Camel_Snake name (`01_Web_Perf_Studies`); the GitHub name is lowercase with hyphens (`web-perf-studies`), as the owner prefers for GitHub.
2. **A public repository needs a licence** before it goes public. Ask the user which one; the owner's own licence (ISL-C) is the `LICENSE` file of `jav-ed/audio_mod`. Link it from the README.
3. **Create and push** with `gh` (signed in as `jav-ed` on both machines):
   ```bash
   gh repo create jav-ed/<name> --private --source . --remote origin --push --description "<one line>"
   gh repo edit jav-ed/<name> --visibility public --accept-visibility-change-consequences   # once the user says public
   ```
4. **Clone on g12** at the mirrored path. A public repository clones over plain https. A private one clones with `gh repo clone jav-ed/<name> <folder>`, and a credential helper set in that clone only lets `sync` pull later: `git config credential.https://github.com.helper '!gh auth git-credential'` (g12's global git config has no GitHub helper; leave it so).
5. Record both paths in the new repository's `Setup/internal_Repo_Paths.md`, then `sync` and start as usual.
