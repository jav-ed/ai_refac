#!/bin/bash
# Upload the archive to the host's inbox and ask the reviewed release command to install it.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/../Lib/runtime.sh"
if ci_auto_deploy_off; then exit 0; fi
ci_load_file "$CI_RELEASE_FILE" "packaged release"
[[ "$CI_RELEASE_COMMIT" == "$(ci_commit_sha)" ]] || ci_die "The archive belongs to trigger $CI_RELEASE_COMMIT, not $(ci_commit_sha). Package again."
for name in CI_DEPLOY_HOST CI_DEPLOY_USER CI_REMOTE_INBOX CI_REMOTE_RELEASE_COMMAND CI_RELEASE_ID CI_RELEASE_COMMIT; do
  ci_require_safe_remote_value "$name"
done
[[ -r "$CI_DEPLOY_KEY" ]] || ci_die "The deploy key $CI_DEPLOY_KEY is not readable."

archive_name="$(basename "$CI_RELEASE_ARCHIVE")"
ci_heading "Upload $archive_name"
scp -q -o IdentitiesOnly=yes -o BatchMode=yes -o ClearAllForwardings=yes -i "$CI_DEPLOY_KEY" \
  "$CI_RELEASE_ARCHIVE" "$CI_RELEASE_ARCHIVE.sha256" "$CI_DEPLOY_USER@$CI_DEPLOY_HOST:$CI_REMOTE_INBOX/"

ci_heading "Install $CI_RELEASE_ID"
ci_ssh "$CI_REMOTE_RELEASE_COMMAND install --archive '$CI_REMOTE_INBOX/$archive_name' --checksum '$CI_REMOTE_INBOX/$archive_name.sha256' --release-id '$CI_RELEASE_ID' --commit '$CI_RELEASE_COMMIT'"
