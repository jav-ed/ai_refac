#!/bin/bash
# Build the release output, stamped with its release id, and write the build record.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/../Lib/runtime.sh"

release_id="$(ci_new_release_id)"
commit="$(ci_commit_sha)"
mkdir -p "$CI_ARTIFACT_ROOT"
# A failed build must leave no record for the later steps to trust.
rm -f "$CI_BUILD_FILE" "$CI_RELEASE_FILE"

ci_heading "Build $release_id"
# STACK: build with $release_id compiled or exported into the output, so the
# running app can answer it at its health route. See the stack page.
ci_die "__SET_STACK_BUILD__: add the stack's build to 02_Build.sh, then delete this line."

printf 'CI_BUILD_RELEASE_ID=%q\nCI_BUILD_COMMIT=%q\n' "$release_id" "$commit" >"$CI_BUILD_FILE"
echo "Built $release_id."
