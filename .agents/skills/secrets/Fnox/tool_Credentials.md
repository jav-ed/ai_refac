# Fnox as another tool's credential store

Many tools never read an environment variable: they run a command to get their password or token, and some run a second command to save a new one. A mail client's `password.command` and an OAuth helper's token storage are typical. Fnox serves both, because `fnox get` prints one secret and `fnox set` stores one from stdin. This page covers those two commands, where such a secret lives (git or this machine only), and how the mandatory comment survives a tool that writes its own keys. For injecting secrets as environment variables, stay with `fnox exec` ([Fnox](linker_Fnox.md)).

## Where the secret lives

| The secret | Where it lives | Why |
|---|---|---|
| The same value on every machine, changed only by a person (a mailbox password, an API key) | A committed fnox file, encrypted to every device ([Age keys and recipients](../Age/keys_And_Recipients.md)) | One edit reaches every machine through git |
| Rewritten by the tool itself (an OAuth access and refresh token, renewed about hourly) | A local store: a fnox file on this machine, outside every repository, encrypted to this machine's key only | A committed copy would change on every use, leave the checkout dirty and conflict between machines |
| Different on each machine (a device-bound key, one sign-in per machine) | A local store | Nothing is shared, so nothing belongs in git |

For a tool-written token, each machine signs in once and gets its own token. Do not copy one token to a second machine: both would renew from the same refresh token, and when the provider retires the old one on renewal, one machine stops working. Separate sign-ins can also be revoked one machine at a time.

## Create a local store

[`Code/create_Local_Store.sh`](../Code/create_Local_Store.sh), relative to this skill's folder, creates the empty file:

```bash
bash <skill-path>/Code/create_Local_Store.sh ~/.local/share/my-tool/tokens.toml \
  MY_TOOL_TOKEN="the OAuth token of my-tool's account, read and written by my-tool"
```

It encrypts to this machine's key only (read with `age-keygen -y ~/.config/age/age.txt`), sets mode 600 in a folder of mode 700, and writes each `KEY="description"` into the header comment. It stops with an error when the file exists, when the path is inside a git work tree, or when the age key is missing. Put the store under `~/.local/share/<tool>/`, next to nothing that git sees.

## The read and write commands

```toml
# In the tool's own config (names vary by tool):
password.command = "fnox get -c ~/.local/share/my-tool/tokens.toml MY_TOOL_TOKEN"
storage.write.command = "fnox set -c ~/.local/share/my-tool/tokens.toml MY_TOOL_TOKEN"
```

- **Always pass `-c` with the full path.** The tool runs the command from any working directory, where fnox's search for a `fnox.toml` would find another file or none.
- **`~` needs a shell.** A tool that runs its command through a shell expands `~`; one that runs the program directly does not. If unsure, wrap the command: `sh -c 'fnox get -c ~/... KEY'`.
- **`fnox set` reads the value from stdin** when no value argument is given, and trims surrounding whitespace. That suits tokens and passwords. For a value whose trailing newline matters, `--from-file <path>` stores it verbatim.
- **`fnox get` prints the value with a trailing newline.** Most tools strip it; one that does not needs `printf '%s' "$(fnox get ...)"` inside `sh -c`.

Check without printing the secret: `fnox get -c <path> KEY >/dev/null && echo ok`, and `fnox list -c <path>` for the key names.

## Comments when a tool writes the keys

The rule that every secret carries a comment ([Fnox](linker_Fnox.md)) still holds, but where the comment goes depends on who writes the key. Verified with fnox 1.50.0 on 2026-11-27:

- **Updating an existing key** keeps the comment line above it.
- **Adding a new key** writes it directly under `[secrets]`, above any comment that was already there. A comment written in advance for a key that does not yet exist ends up below it.

So a person adds a key first and then writes the comment above it. A tool that adds its own key cannot do that step, so its keys are described in the file's header comment instead, which no write touches. `create_Local_Store.sh` writes that header.
