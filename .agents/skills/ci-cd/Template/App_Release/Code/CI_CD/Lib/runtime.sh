#!/bin/bash
# Shared helpers of every step. Each step sources this file first.
# Stack helpers (a pinned toolchain, a compressor check) are added from the
# stack page of the ci-cd skill.

CI_RUNTIME_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# Policy: run the existing working directory as it is. Never synchronize Git,
# demand a clean tree or pin HEAD to the event.
CI_PROJECT_DIR="$(cd "$CI_RUNTIME_DIR/../../.." && pwd)"
CI_CONFIG_FILE="$CI_PROJECT_DIR/Code/CI_CD/Config/env.env"
# Archives and records: gitignored, and not under Scratch so a cleanup keeps them.
CI_ARTIFACT_ROOT="$CI_PROJECT_DIR/Cache/CI/Artifacts"
# The build writes the first record, the package step the second; every later
# step reads them, so all steps agree on one release id.
CI_BUILD_FILE="$CI_ARTIFACT_ROOT/build.env"
CI_RELEASE_FILE="$CI_ARTIFACT_ROOT/release.env"

[[ -f "$CI_CONFIG_FILE" ]] || { echo "CI configuration is missing at $CI_CONFIG_FILE. No defaults are guessed." >&2; exit 1; }
source "$CI_CONFIG_FILE"
[[ "${CI_CONFIG_LOADED:-}" == "1" ]] || { echo "CI configuration did not set CI_CONFIG_LOADED=1; refusing a partial environment file." >&2; exit 1; }

ci_heading() {
  printf '\n== %s ==\n' "$1"
}

ci_die() {
  echo "$1" >&2
  exit 1
}

ci_require_value() {
  local name="$1"
  [[ -n "${!name:-}" ]] || ci_die "Required CI value '$name' is empty in $CI_CONFIG_FILE."
  [[ "${!name}" != __SET_* ]] || ci_die "Required CI value '$name' still holds its template placeholder. Set it in $CI_CONFIG_FILE."
}

ci_require_command() {
  command -v "$1" >/dev/null 2>&1 || ci_die "Required command '$1' is not on PATH. Install it on the runner; CI never installs tools."
}

ci_require_executable() {
  local name="$1"
  ci_require_value "$name"
  [[ -x "${!name}" ]] || ci_die "$name points at ${!name}, which is not an executable file."
}

# Values that go into a remote command line: plain characters only.
ci_require_safe_remote_value() {
  local name="$1"
  ci_require_value "$name"
  [[ "${!name}" =~ ^[A-Za-z0-9._/@:-]+$ ]] || ci_die "CI value '$name' has characters that are unsafe in a remote command."
}

# In CI this names the trigger, not a source snapshot (see the policy above).
ci_commit_sha() {
  if [[ -n "${CI_COMMIT_SHA:-}" ]]; then
    printf '%s\n' "$CI_COMMIT_SHA"
    return 0
  fi
  [[ -z "${CI_PIPELINE_NUMBER:-}" ]] || ci_die "Woodpecker did not provide CI_COMMIT_SHA."
  # A run by hand has no webhook: read a label without changing Git state.
  git -C "$CI_PROJECT_DIR" rev-parse HEAD
}

# <UTC time>_<pNN or manual>_<8 hex of the trigger commit>
ci_new_release_id() {
  local run="${CI_PIPELINE_NUMBER:+p$CI_PIPELINE_NUMBER}"
  printf '%s_%s_%s\n' "$(date -u +%Y-%m-%dT%H%MZ)" "${run:-manual}" "$(ci_commit_sha | cut -c1-8)"
}

ci_load_file() {
  local file="$1" what="$2"
  [[ -f "$file" ]] || ci_die "No $what at $file. Run the earlier steps first."
  source "$file"
}

# True (and a message) when a Woodpecker run must not deploy. A run by hand always deploys.
ci_auto_deploy_off() {
  [[ "$CI_AUTO_DEPLOY_ENABLED" == "true" || "$CI_AUTO_DEPLOY_ENABLED" == "false" ]] \
    || ci_die "CI_AUTO_DEPLOY_ENABLED must be true or false."
  if [[ -n "${CI_PIPELINE_NUMBER:-}" && "$CI_AUTO_DEPLOY_ENABLED" == "false" ]]; then
    echo "Automatic deployment is off (CI_AUTO_DEPLOY_ENABLED=false); deploy by hand."
    return 0
  fi
  return 1
}

ci_ssh() {
  ssh -o ClearAllForwardings=yes -o IdentitiesOnly=yes -o BatchMode=yes -i "$CI_DEPLOY_KEY" \
    "$CI_DEPLOY_USER@$CI_DEPLOY_HOST" "$@"
}
