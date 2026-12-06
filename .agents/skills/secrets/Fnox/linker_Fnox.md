# Fnox

Fnox stores encrypted secrets in `fnox.toml`, committed to git. Encrypted with native age keys — anyone whose `age1...` public key is listed as a recipient can decrypt. A secret that a tool rewrites by itself, or that each machine holds on its own, lives in a local store outside git instead: see [Fnox as another tool's credential store](tool_Credentials.md).

## Setup (per machine)

Fnox reads the machine's age key at `~/.config/fnox/age.txt`, a symlink to the canonical `~/.config/age/age.txt`. Create the key and the symlinks once as described in [Age keys and recipients](../Age/keys_And_Recipients.md). No env var is needed. The `age1...` public key printed by `age-keygen` is what goes into `recipients`.

```bash
fnox doctor   # verify identity is wired up
```

## Core commands

```bash
fnox exec -- <command>              # inject all secrets as env vars into subprocess
fnox get KEY_NAME                   # read a single secret (printed with a trailing newline)
fnox set KEY_NAME                   # set or update: hidden prompt, or the value piped in on stdin
fnox list                           # list all secrets in fnox.toml
fnox reencrypt -p age               # re-encrypt all (required after adding/removing a recipient)
```

> Fnox walks up the directory tree — run from anywhere inside the repo.
>
> javPc and g12 both run Fnox 1.50.0 (checked 2026-11-27).

`fnox set` also accepts the value as a second argument, but then it shows in the shell history and the process list. Use it only for a value that is not secret.

## Selecting a config file

Fnox defaults to discovering a file named `fnox.toml` by walking up the directory tree. Use `-c <path>` or `--config <path>` when the file has another name or when a repository contains multiple independent secret sets. The selected file can have any filename; pass the option on every command that should use it.

```bash
fnox list -c worker_Mails.toml
fnox get -c worker_Mails.toml MAIL_PASSWORD
fnox set -c worker_Mails.toml MAIL_PASSWORD
fnox exec -c worker_Mails.toml -- <command>
fnox reencrypt -c worker_Mails.toml -p age
```

Prefer an explicit config path in services and scripts. This prevents Fnox from silently selecting a different parent-directory `fnox.toml` when a command runs from another working directory.

**Known gotcha:** `fnox exec -- curl -H "Authorization: Bearer $TOKEN" ...` sends an empty token and the service answers 401. Your own shell expands `$TOKEN` before fnox injects anything. Start a shell inside fnox so it reads the variable: `fnox exec -- sh -c 'curl -H "Authorization: Bearer $TOKEN" ...'`. A script that reads the variable from its environment needs no wrapper. Verified against Woodpecker 2026-10-03.

**Known gotcha:** passing `--description` alongside stdin silently drops the value — fnox writes the entry without encrypting anything. Verified 2026-05-08. Do not combine `--description` with stdin. Add context as a comment in the file instead (see Comments below for where a comment survives).

## Comments — mandatory, not optional

Every secret in `fnox.toml` must have a comment above it. Variable names alone are not enough — a new developer (or agent) reading the file must immediately understand what the secret is, what uses it, and any relevant notes.

**Where comments survive fnox writes.** Updating or removing a secret leaves the surrounding comments intact (verified 2026-05-08). Adding a new key writes it directly under `[secrets]`, above any comment already there (verified with 1.50.0 on 2026-11-27), so write the comment after the key exists, never in advance. Keys that a tool writes by itself are described in the file's header comment instead: [Fnox as another tool's credential store](tool_Credentials.md).

When adding a new secret, use this sequence:

1. Run `fnox set KEY_NAME` and enter the secret through stdin or the hidden prompt.
2. Immediately edit `fnox.toml` and add the required comment above the new key.
3. Run `fnox list` to confirm the key exists without printing the secret value.

Do not pass sensitive values as shell arguments unless the user explicitly accepts that exposure. Prefer the hidden prompt or piped stdin.

```toml
[secrets]
# Email password for user@example.com
# Used by: Himalaya CLI → ~/.config/himalaya/config.toml (password.command = "fnox get -c ... USER_EXAMPLE_EMAIL_PASS")
USER_EXAMPLE_EMAIL_PASS = { provider = "age", value = "..." }

# Cloudflare API token — DNS management for example.com and example.org
# Permissions needed: Zone:DNS:Edit on both zones
CF_API_TOKEN = { provider = "age", value = "..." }
```

A bare key with no comment is incomplete. Always add the comment in the same edit session as adding the secret.

## fnox.toml structure

```toml
[providers]
age = { type = "age", recipients = ["age1...", "age1..."] }

[secrets]
# What this secret is — what uses it — any permission or rotation notes
MY_SECRET = { provider = "age", value = "<encrypted blob>" }
```

See [Age keys and recipients](../Age/keys_And_Recipients.md) for the known public keys of both devices.

## Troubleshooting

| Error | Cause | Fix |
|---|---|---|
| `no identity matched any of the recipients` | Key mismatch | Confirm your `age1...` public key is in `recipients` |
| `failed to decrypt` | Key file missing or broken symlink | Check that `ls -L ~/.config/fnox/age.txt` resolves to the canonical key and that the key has `chmod 600` |
| Secret not found | Wrong directory or config | Run inside the intended `fnox.toml` tree, or select the file explicitly with `-c <path>` |
| `fnox doctor` fails | Identity not found | Recreate the key and symlinks ([Age keys and recipients](../Age/keys_And_Recipients.md)), then add the public key to recipients |

## References

- [Fnox as another tool's credential store](tool_Credentials.md): when a tool runs a command for its password or token instead of reading an env var (a mail client's `password.command`, an OAuth helper's token storage): the `fnox get` and `fnox set -c` commands to give it, whether the secret belongs in git or in a local store on this machine only, `Code/create_Local_Store.sh` to create such a store, and where the comment goes when the tool writes its own keys. Open it when wiring a tool to fnox or when a secret changes by itself.
- [Installation and key setup](installation.md): installing the binary, `fnox init` for a new project, adding or removing a recipient, and where to read the upstream docs. Open when setting fnox up in a project or on a new machine.
- [Environments and overrides](environments.md): profiles (dev, staging, prod), hierarchical config for monorepos, and the gitignored `fnox.local.toml`. Open when one repo needs different secrets per environment.
- [Leases](leases.md): short-lived cloud credentials (AWS STS, GCP, Vault). Skip unless a cloud provider issues the credentials.
- [Age keys and recipients](../Age/keys_And_Recipients.md): key location, symlinks and the public keys of our devices, shared with sops and raw age.
