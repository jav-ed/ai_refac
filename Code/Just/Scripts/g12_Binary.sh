#!/usr/bin/env bash
# A binary built on javPc and installed on g12, run through `just g12-status` and `just g12-install`.
# g12 never compiles: javPc builds, tests and sends the finished binary. Install only when the user asks.
# From the `compilation` skill's template, with two differences this repository needs:
# - refac reads its helper files (scripts/, pyrefly.toml) from the checkout around the binary, so g12 keeps a
#   checkout, the binary lies in its target/release/, and an install moves that checkout to the same commit.
# - javPc's glibc is newer than g12's. The link step uses g12's own libm, so the binary asks only for what g12 has.
# Why and how: Project_Manag/Docs/Architecture/deployment_Pipeline.md
set -euo pipefail

# The binary's name, as cargo builds it into target/release/.
BINARY_NAME="refac"
# The checkout on g12, relative to the user's home. ~/.local/bin/refac there links to its target/release/refac.
HOST_CHECKOUT="Desk/Code/01_Infrastruc/03_AI_Tools/01_AI_Helper/01_Refac/Refac_Cli_Code"
HOST_BINARY="$HOST_CHECKOUT/target/release/$BINARY_NAME"
HOST_ALIAS="g12"
HOST_LABEL="g12"
# ClearAllForwardings: the alias may carry forwards (audio) that would fail and end the connection.
SSH_OPTIONS=(-o BatchMode=yes -o ClearAllForwardings=yes -o ConnectTimeout=10)

fail() {
  printf '%s binary: %s\n' "$HOST_LABEL" "$*" >&2
  exit 1
}

REPO_ROOT="$(git -C "$(dirname -- "${BASH_SOURCE[0]}")" rev-parse --show-toplevel)" \
  || fail "the script must live inside the repository's git checkout."
LOCAL_BINARY="$REPO_ROOT/target/release/$BINARY_NAME"
cd "$REPO_ROOT"

remote() {
  ssh "${SSH_OPTIONS[@]}" "$HOST_ALIAS" "$@"
}

# The highest glibc version the binary asks for, for example 2.34.
glibc_Needed() {
  objdump -T "$1" | grep -o 'GLIBC_[0-9.]*' | cut -d_ -f2 | sort -Vu | tail -1
}

# Only the last link step differs from a plain release build, so this costs a relink and not a rebuild.
build_For_Host() {
  local link_Dir="$REPO_ROOT/target/${HOST_LABEL}_link" host_Glibc needed
  mkdir -p "$link_Dir"
  scp -q "${SSH_OPTIONS[@]}" "$HOST_ALIAS:/lib/x86_64-linux-gnu/libm.so.6" "$link_Dir/libm.so" \
    || fail "cannot copy libm.so.6 from $HOST_ALIAS to link against. Nothing was installed."
  cargo rustc --release --locked --bin "$BINARY_NAME" -- -L "native=$link_Dir"

  host_Glibc="$(remote "ldd --version" | head -1 | grep -o '[0-9.]*$')" || fail "cannot read the glibc version of $HOST_LABEL."
  needed="$(glibc_Needed "$LOCAL_BINARY")"
  [[ "$(printf '%s\n%s\n' "$needed" "$host_Glibc" | sort -V | tail -1)" == "$host_Glibc" ]] \
    || fail "the binary needs glibc $needed and $HOST_LABEL has $host_Glibc, so it would not start there. Nothing was installed. See deployment_Pipeline.md, section glibc."
  echo "The binary needs glibc $needed at most; $HOST_LABEL has $host_Glibc."
}

sha_Of() {
  sha256sum "$1" | cut -d' ' -f1
}

print_Status() {
  [[ -x "$LOCAL_BINARY" ]] || fail "no release build at $LOCAL_BINARY. Run cargo build --release --locked first."
  local local_Sha tree_State remote_Info remote_Sha
  local_Sha="$(sha_Of "$LOCAL_BINARY")"
  tree_State="clean"
  [[ -z "$(git status --porcelain)" ]] || tree_State="uncommitted changes"

  remote_Info="$(remote "if [ -x '$HOST_BINARY' ]; then sha256sum '$HOST_BINARY' | cut -d' ' -f1; stat -c %y '$HOST_BINARY' | cut -d. -f1; '$HOST_BINARY' --version; else echo missing; fi")" \
    || fail "cannot reach $HOST_ALIAS over SSH. Check the alias in ~/.ssh/config and that $HOST_LABEL is up."

  printf 'javPc  %s  sha256 %s  built %s  (HEAD %s, %s)\n' \
    "$("$LOCAL_BINARY" --version)" "${local_Sha:0:16}" "$(stat -c %y "$LOCAL_BINARY" | cut -d. -f1)" \
    "$(git rev-parse --short HEAD)" "$tree_State"
  if [[ "$remote_Info" == "missing" ]]; then
    printf '%-6s no binary at %s\n' "$HOST_LABEL" "$HOST_BINARY"
    return
  fi
  remote_Sha="$(sed -n 1p <<< "$remote_Info")"
  printf '%-6s %s  sha256 %s  installed %s\n' "$HOST_LABEL" \
    "$(sed -n 3p <<< "$remote_Info")" "${remote_Sha:0:16}" "$(sed -n 2p <<< "$remote_Info")"
  if [[ "$remote_Sha" == "$local_Sha" ]]; then
    echo "Same binary on both machines."
  else
    echo "The binaries differ: $HOST_LABEL has another build. just $HOST_LABEL-install brings it up to date (only when asked)."
  fi
}

install_On_Host() {
  # The host only receives committed code, so a binary can always be traced back to a commit.
  [[ -z "$(git status --porcelain)" ]] \
    || fail "refusing to install: the working tree has uncommitted changes. Commit them first, so $HOST_LABEL gets a build of a known commit."

  local head_Commit
  head_Commit="$(git rev-parse HEAD)"
  git fetch --quiet origin main
  [[ "$head_Commit" == "$(git rev-parse origin/main)" ]] \
    || fail "refusing to install: HEAD is not what origin/main has. $HOST_LABEL pulls the helper scripts of the same commit from there, so push first."

  echo "Building and testing commit $(git rev-parse --short HEAD) on javPc ..."
  cargo test --locked --quiet
  build_For_Host
  local local_Sha temporary
  local_Sha="$(sha_Of "$LOCAL_BINARY")"
  "$LOCAL_BINARY" --version >/dev/null || fail "the new build does not run on javPc: $LOCAL_BINARY --version failed."

  # The helper scripts must be those of this commit. A checkout with changes of its own stops the install.
  remote "cd '$HOST_CHECKOUT' && git pull --quiet --ff-only && [ \"\$(git rev-parse HEAD)\" = '$head_Commit' ] && mkdir -p target/release" \
    || fail "the checkout ~/$HOST_CHECKOUT on $HOST_LABEL could not be moved to $head_Commit. Look at git status there. The installed binary is unchanged."

  # Copy beside the target, then rename: on the same filesystem the swap is atomic,
  # so a run on the host sees the old binary or the new one, never half a file.
  temporary="$(dirname "$HOST_BINARY")/.$BINARY_NAME.new.$$"
  echo "Sending the binary to $HOST_ALIAS:$HOST_BINARY ..."
  scp -q "${SSH_OPTIONS[@]}" "$LOCAL_BINARY" "$HOST_ALIAS:$temporary" \
    || fail "copy to $HOST_ALIAS:$temporary failed. The installed binary is unchanged."
  remote "chmod 755 '$temporary' && mv -f '$temporary' '$HOST_BINARY'" \
    || { remote "rm -f '$temporary'" || true; fail "swap on $HOST_LABEL failed. The installed binary is unchanged; the temporary copy was removed."; }

  local remote_Sha
  remote_Sha="$(remote "sha256sum '$HOST_BINARY' | cut -d' ' -f1")" || fail "installed, but cannot read the checksum on $HOST_LABEL to verify it."
  [[ "$remote_Sha" == "$local_Sha" ]] \
    || fail "verification failed: $HOST_LABEL has sha256 ${remote_Sha:0:16}, javPc built ${local_Sha:0:16}. Run just $HOST_LABEL-install again."
  remote "'$HOST_BINARY' --version" >/dev/null \
    || fail "installed, but $HOST_BINARY --version fails on $HOST_LABEL. Check the glibc version and CPU level the binary needs (compilation skill, Rust page)."

  echo "Installed commit $(git rev-parse --short HEAD) on $HOST_LABEL and verified it."
  remote "bash -lc 'refac --version'" | grep -qF "($(git rev-parse --short HEAD)," \
    || fail "installed, but the refac on the PATH of $HOST_LABEL is another build. Check ~/.local/bin/refac there."
  print_Status
}

case "${1:-}" in
  status) print_Status ;;
  install) install_On_Host ;;
  *) fail "unknown mode '${1:-}'. Use just $HOST_LABEL-status or just $HOST_LABEL-install." ;;
esac
