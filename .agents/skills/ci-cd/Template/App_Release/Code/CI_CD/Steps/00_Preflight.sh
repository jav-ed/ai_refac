#!/bin/bash
# Check every tool the later steps use, before anything is built. CI never installs tools.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/../Lib/runtime.sh"

ci_heading "Preflight"
for tool in git tar sha256sum scp ssh; do
  ci_require_command "$tool"
done
ci_require_value CI_RELEASE_NAME
[[ -r "$CI_DEPLOY_KEY" ]] || ci_die "The deploy key $CI_DEPLOY_KEY is not readable."

# STACK: check the stack's tools here (toolchain, package manager, compressor,
# glibc probe) from the Rust service or Bun app page of the ci-cd skill.
ci_die "__SET_STACK_PREFLIGHT__: add the stack's tool checks to 00_Preflight.sh, then delete this line."
