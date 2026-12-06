#!/usr/bin/env bash
# Create an empty fnox file that stays on this machine: encrypted to this machine's age key only, outside every git
# repository, mode 600 in a folder of mode 700. For secrets that must not be shared through git: a credential a
# tool rewrites by itself (an OAuth token) or one each machine holds on its own.
#
#   bash create_Local_Store.sh <path> KEY="what it is and what uses it" [KEY="..." ...]
#
# Each KEY=description becomes a line of the header comment. The description lives in the header, not above the
# key, because `fnox set` writes a new key directly under [secrets], above any comment already there; a tool that
# writes its own key cannot add a comment afterwards.
#
# Stops with an error when the file exists, when the path is inside a git work tree, or when the age key is missing.

set -euo pipefail

AGE_KEY="$HOME/.config/age/age.txt"

usage() { echo "Usage: bash create_Local_Store.sh <path> KEY=\"description\" [KEY=\"description\" ...]" >&2; exit 2; }
[ "$#" -ge 2 ] || usage
store="$1"; shift

[ ! -e "$store" ] || { echo "Error: $store already exists; this script never overwrites a store" >&2; exit 1; }
command -v age-keygen >/dev/null 2>&1 || { echo "Error: age-keygen not found; it comes with age" >&2; exit 1; }
[ -f "$AGE_KEY" ] || { echo "Error: $AGE_KEY is missing; create this machine's age key first (Age keys and recipients)" >&2; exit 1; }

# Check every description before writing anything.
for pair in "$@"; do
    case "$pair" in
        [A-Z_]*=?*) ;;
        *) echo "Error: '$pair' is not KEY=\"description\" (KEY in capitals and underscores, description not empty)" >&2; exit 1 ;;
    esac
    key="${pair%%=*}"
    case "$key" in
        *[!A-Z0-9_]*) echo "Error: key '$key' may hold only capitals, digits and underscores" >&2; exit 1 ;;
    esac
done

# The file must not land in a repository: git would offer it for commit, and it holds this machine's credential.
# Checked on the nearest existing folder, so a refused path leaves no new folder behind.
dir="$(dirname "$store")"
existing="$dir"
while [ ! -d "$existing" ]; do existing="$(dirname "$existing")"; done
if git -C "$existing" rev-parse --is-inside-work-tree >/dev/null 2>&1; then
    echo "Error: $dir is inside the git work tree $(git -C "$existing" rev-parse --show-toplevel); a local store belongs outside every repository (for example ~/.local/share/<tool>/)" >&2
    exit 1
fi
mkdir -p -m 700 "$dir"

recipient="$(age-keygen -y "$AGE_KEY")"
host="$(hostname)"
umask 077
{
    echo "# Secrets of this machine ($host) only, encrypted to its age key alone and never committed."
    echo "# Keys:"
    for pair in "$@"; do
        echo "#   ${pair%%=*}: ${pair#*=}"
    done
    echo 'default_provider = "age"'
    echo
    echo '[providers]'
    echo 'age = { type = "age", recipients = ['
    echo "    \"$recipient\", # $host"
    echo '] }'
    echo
    echo '[secrets]'
} > "$store"
echo "Created $store (encrypted to $host only). Fill it with: fnox set -c $store <KEY>"
