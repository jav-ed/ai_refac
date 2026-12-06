#!/bin/bash
# Ask the host, independently of the install, which release is active and healthy.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/../Lib/runtime.sh"
if ci_auto_deploy_off; then exit 0; fi
ci_load_file "$CI_RELEASE_FILE" "packaged release"
ci_require_safe_remote_value CI_RELEASE_ID
ci_require_safe_remote_value CI_REMOTE_RELEASE_COMMAND

ci_heading "Verify $CI_RELEASE_ID"
ci_ssh "$CI_REMOTE_RELEASE_COMMAND status --expect-release '$CI_RELEASE_ID'"
# Optional: one request to the app's public health route, for example
#   curl --fail --silent --show-error "$CI_APP_ORIGIN/health" >/dev/null
