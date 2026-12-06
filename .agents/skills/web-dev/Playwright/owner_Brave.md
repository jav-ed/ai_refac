# The owner's own Brave

The owner browses in Brave, signed in to his accounts. When a task needs that sign-in (a site behind his login, a download only his session gets), `playwright-cli` can use it instead of a fresh, signed-out browser. The upstream `playwright-cli` skill does not explain this: it names only Chrome and Edge, `--extension` and `--cdp=<channel>` look for Chrome, and there is no `brave` channel.

There are two ways in. Both work; choose by the table.

| | 1. Live Brave (extension) | 2. Saved sign-in file |
|---|---|---|
| What it is | `playwright-cli` attaches to his running Brave | His sign-in exported once to a file, loaded into a browser of our own |
| Needs | The extension's token, read from his Brave's storage (below) | The file, still valid; no token to use it (refreshing it needs the token once) |
| Restart | None | None: `state-save` from way 1 exports it |
| On his screen | The extension opens its own tab in his Brave; focus may move | Nothing, when headless |
| Use when | The file is missing or expired; a tab of its own in his Brave does not disturb him | Unattended or repeated runs; he must not be disturbed |

Way 2 is the normal one once its file exists. Way 1 is how the file is made and renewed.

## 1. Live Brave: the extension

His running Brave, nothing restarted. The token is the Playwright extension's token in his Brave. The extension is installed there (id `mmlmfjhmonkocbjadbfplnigmagldckm`).

**The token, without asking him.** The extension keeps its token in its own localStorage (key `auth-token`), which Brave writes into the profile's `Local Storage/leveldb` folder. `read_Brave_Token.py`, next to this page, copies it read-only into an owner-only file and prints only its length; Brave may keep running. It exits with an error when it finds no token or more than one: then ask him (the extension's own page shows it). Verified 2026-11-25 with extension 0.6.0: the token read this way attached at once.

```bash
token_file=<a fresh folder of your own, chmod 700>/token
python3 -I <this skill's folder>/Playwright/read_Brave_Token.py "$token_file"
export PLAYWRIGHT_MCP_EXECUTABLE_PATH=/usr/bin/brave
export PLAYWRIGHT_MCP_EXTENSION_TOKEN="$(cat "$token_file")"
playwright-cli -s=brave attach --extension=brave
playwright-cli -s=brave goto <url>
playwright-cli -s=brave detach    # never close: it is his browser
rm -f "$token_file"
```

Verified 2026-11-17 on X: attaching opens one new tab (the extension's own "Welcome" connect page) and the session drives that tab, so his own tabs stay untouched. `goto`, `eval`, `run-code`, `snapshot`, `screenshot` and `state-save` work; he was signed in to X at once. The environment variables are needed only for the attach call; the session then keeps running between commands, and each `attach` opens one more tab.

Verified 2026-11-25 on Gmail: signed in at once, and images in a mail loaded as he sees them. A `click` on a mail row by its ref did not open the mail; a mouse click at the row's position from a screenshot (`mousemove`, `mousedown`, `mouseup`) did.

Limits:
- With a token the extension opens its own tab: it cannot drive one of his own tabs.
- No CDP session, so no virtual WebAuthn; Brave's internal pages (`brave://settings`) cannot be attached.
- Whether the attach moves his window focus is not established: tell him before the first attach and ask whether it disturbed him.
- `setInputFiles` stalls through the extension even for a small picture. Build the file inside the page instead: `evaluate` with a `DataTransfer` and base64 (an 11 MB film worked this way).

## 2. Saved sign-in file

His sign-in kept in `Scratch/Profile/auth.json` (gitignored) and loaded into a headless `playwright-cli` browser of our own. [Saved sign-in file](saved_Session.md): where the file lives and why, how to export it from way 1 with one `state-save` and trim it to the sites needed, how to use it, the user-agent trap (X answers 403 to headless Chrome), how long cookies last, the restart fallback, and the age encryption for a server.

## Rules for both ways

- The token is his. Read it only for a task he asked for. It lives in the environment and in the one owner-only file the script writes, which is deleted after `detach`: never in a doc, a commit or a reply, and never printed. Output can echo it (the extension's connect URL), so redact before quoting, and delete any `.playwright-cli/` snapshot that holds it.
- A saved state file holds his sign-ins: gitignored, owner-only, trimmed to what the task needs, deleted when done.
- Use a session of your own (`-s=<name>`) and `detach` when done. Act only as far as the task needs: his sign-ins are his, and posting or scheduling on his accounts needs his word for that exact post.
