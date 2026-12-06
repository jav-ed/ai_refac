#!/bin/bash
# One archive per release: the runtime inputs and release.json, packed with a checksum.
# Never a database, user data, secret or setting: those live on the host.
set -euo pipefail
source "$(cd "$(dirname "$0")" && pwd)/../Lib/runtime.sh"
ci_require_value CI_RELEASE_NAME
ci_load_file "$CI_BUILD_FILE" "build record"
[[ "$CI_BUILD_COMMIT" == "$(ci_commit_sha)" ]] || ci_die "The build belongs to trigger $CI_BUILD_COMMIT, not $(ci_commit_sha). Run the build step again."

release_id="$CI_BUILD_RELEASE_ID"
stage="$CI_ARTIFACT_ROOT/stage/$release_id"
rm -rf "$CI_ARTIFACT_ROOT/stage"
mkdir -p "$stage"

ci_heading "Package $release_id"
# STACK: copy exactly the runtime inputs into "$stage" (the binary, or dist/ and
# the lockfile), from the stack page of the ci-cd skill.
ci_die "__SET_STACK_STAGE__: stage the runtime inputs in 03_Package.sh, then delete this line."

printf '{"releaseId":"%s","commit":"%s","packagedAt":"%s"}\n' \
  "$release_id" "$CI_BUILD_COMMIT" "$(date -u +%Y-%m-%dT%H:%M:%SZ)" >"$stage/release.json"
# Plain files and folders only: the installer refuses links and special files.
unsupported="$(find "$stage" ! -type f ! -type d -print -quit)"
[[ -z "$unsupported" ]] || ci_die "Packaging refused: the stage holds the link or special file '$unsupported'."
# Readable by the runtime group, writable by nobody (the installer sets owners).
chmod -R u=rwX,go=rX "$stage"

archive="$CI_ARTIFACT_ROOT/${CI_RELEASE_NAME}_$release_id.tar.gz"
rm -f "$CI_ARTIFACT_ROOT/${CI_RELEASE_NAME}"_*.tar.gz "$CI_ARTIFACT_ROOT/${CI_RELEASE_NAME}"_*.tar.gz.sha256
# --hard-dereference: a cache restore may have made hard links; the archive holds regular files.
tar --hard-dereference --owner=0 --group=0 --numeric-owner -C "$stage" -czf "$archive" .
(cd "$CI_ARTIFACT_ROOT" && sha256sum "$(basename "$archive")" >"$(basename "$archive").sha256")
rm -rf "$CI_ARTIFACT_ROOT/stage"

printf 'CI_RELEASE_ID=%q\nCI_RELEASE_COMMIT=%q\nCI_RELEASE_ARCHIVE=%q\n' \
  "$release_id" "$CI_BUILD_COMMIT" "$archive" >"$CI_RELEASE_FILE"
echo "Packaged $(basename "$archive") ($(du -h "$archive" | cut -f1))."
