#!/bin/bash
# Everything a reviewer would reject fails here. Changes no file.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/../Lib/runtime.sh"

# STACK: format, lints, advisories, tests that need no database, from the Rust
# service or Bun app page of the ci-cd skill.
ci_die "__SET_STACK_QUALITY__: add the stack's quality gate to 01_Quality.sh, then delete this line."
