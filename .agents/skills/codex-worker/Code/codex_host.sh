#!/usr/bin/env bash
# Run codex_worker.sh on another machine over ssh, in a clone of this repository there.
# Every turn runs as a systemd user service with a hard memory cap and no swap, so a
# worker (or a build it starts) cannot take a live server's memory, and the turn goes
# on when ssh drops. Turns run without the daemon there: a daemon turn would escape
# the cap. Run from the project root.
set -euo pipefail

MEMORY_MAX="3G"   # the owner's cap for g12, a live server; --memory changes it per turn
TOOL_DIR="Scratch/Codex_Workers/.tool"
RUNS_DIR="Scratch/Codex_Workers/.runs"
HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)

die() { printf 'codex_host: %s\n' "$*" >&2; exit 1; }

usage() {
  cat <<'EOF'
Usage, from the project root; TARGET is HOST:PATH, PATH relative to the remote home
(for example g12:Desk/Code/02_Online_Presence/my-project):

  codex_host.sh TARGET init       create an empty clone there that accepts pushes (no forge)
  codex_host.sh TARGET sync       bring the clone there to this checkout's HEAD (commits only):
                                  a clone with an origin pulls from it, one without gets a push
  codex_host.sh TARGET start [--effort E] [--memory 3G] BRIEF_FILE
  codex_host.sh TARGET send [--effort E] [--memory 3G] DIR MESSAGE
  codex_host.sh TARGET status DIR
  codex_host.sh TARGET replies DIR [N]
  codex_host.sh TARGET stop DIR   stop the worker's running turn: its service, with every command in it
  codex_host.sh TARGET pull       bring the workers' changes here, then reset the clone there

start and send wait for the turn (run them in the background); if ssh drops, the
turn goes on there and status or replies show the result later.
EOF
}

[ $# -ge 2 ] || { usage; exit 1; }
case $1 in -h|--help|help) usage; exit 0 ;; esac
TARGET=$1 CMD=$2
shift 2
[[ $TARGET == *:* ]] || die "TARGET must be HOST:PATH, got '$TARGET'."
HOST=${TARGET%%:*} RPATH=${TARGET#*:}
[ -n "$HOST" ] && [ -n "$RPATH" ] || die "TARGET must be HOST:PATH, got '$TARGET'."

top=$(git rev-parse --show-toplevel 2>/dev/null) || die "$PWD is not inside a git repository. Run from the project root."
[ "$top" = "$PWD" ] || die "run from the project root $top, not $PWD."

# The remote side runs as a bash script on stdin: values are quoted here with %q.
remote() { ssh -o BatchMode=yes -o ClearAllForwardings=yes "$HOST" bash -s; }
Q_PATH=$(printf '%q' "$RPATH")

remote_preamble() {
  printf 'set -euo pipefail\ncd %s || { echo "codex_host: no clone at ~/%s on %s; run init and sync first." >&2; exit 1; }\nexport PATH="$HOME/.local/bin:$PATH"\n' \
    "$Q_PATH" "$RPATH" "$HOST"
}

push_tool() {
  remote <<EOF
$(remote_preamble)
mkdir -p $TOOL_DIR $RUNS_DIR
EOF
  scp -q -o BatchMode=yes -o ClearAllForwardings=yes "$HERE/codex_worker.sh" "$HOST:$RPATH/$TOOL_DIR/" \
    || die "could not copy codex_worker.sh to $HOST:$RPATH/$TOOL_DIR."
}

# Runs one codex_worker.sh command (start or send) on the host inside the memory cap.
run_capped() {
  local mem=$1 dir=$2; shift 2
  local unit args a q_dir
  [[ $mem =~ ^[0-9]+[KMG]$ ]] || die "--memory must look like 3G or 1500M, got '$mem'."
  push_tool
  unit="codex-worker-$(date +%Y%m%d-%H%M%S)-$RANDOM"
  args=""
  for a in "$@"; do args="$args $(printf '%q' "$a")"; done
  q_dir=$(printf '%q' "$dir")
  echo "codex_host: turn runs on $HOST as unit $unit, log ~/$RPATH/$RUNS_DIR/$unit.out"
  remote <<EOF
$(remote_preamble)
out="\$PWD/$RUNS_DIR/$unit.out"
# stop finds a send's worker in this file; a start's worker is the first line it prints.
[ -z $q_dir ] || printf '%s\n' $q_dir > "$RUNS_DIR/$unit.dir"
rc=0
# --expand-environment=no: systemd would otherwise expand dollar variables inside the message.
systemd-run --user --wait --collect --quiet --unit=$unit --expand-environment=no \
  -p MemoryMax=$mem -p MemorySwapMax=0 --working-directory="\$PWD" \
  --setenv=PATH="\$PATH" --setenv=HOME="\$HOME" \
  --setenv=CODEX_WORKER_METHOD=exec --setenv=CODEX_WORKER_MEMORY_MAX=$mem \
  -p StandardOutput=append:"\$out" -p StandardError=append:"\$out" \
  bash $TOOL_DIR/codex_worker.sh$args &
sr=\$!
# The first line (start: the worker folder) is shown at once, so stop can be used meanwhile.
until [ -s "\$out" ] || ! kill -0 "\$sr" 2>/dev/null; do sleep 0.5; done
head -1 "\$out" 2>/dev/null || true
wait "\$sr" || rc=\$?
tail -n +2 "\$out" 2>/dev/null || true
# systemd counts a deliberate stop as a clean exit; a turn without its report was stopped.
if [ "\$rc" -eq 0 ] && ! grep -q '^-- session tokens' "\$out"; then
  echo "codex_host: the turn ended without a reply: it was stopped." >&2
  exit 1
fi
if [ "\$rc" -ne 0 ]; then
  echo "codex_host: the turn ended with exit \$rc (a memory cap kill shows as a failed unit; see journalctl --user -u $unit)." >&2
  # A killed turn leaves task_started as the last record; note it so status does not stay at running.
  wdir=\$(cat "$RUNS_DIR/$unit.dir" 2>/dev/null || head -1 "\$out")
  if [ -s "\$wdir/session_Id.txt" ]; then
    log=\$(find ~/.codex/sessions -name "rollout-*-\$(cat "\$wdir/session_Id.txt").jsonl")
    jq -r 'select(.type=="event_msg" and (.payload.type=="task_started" or .payload.type=="task_complete" or .payload.type=="turn_aborted")) | "\(.payload.type) \(.payload.turn_id)"' "\$log" \
      | tail -1 | awk '\$1=="task_started" {print \$2}' >> "\$wdir/stopped_Turns.txt"
  fi
fi
exit "\$rc"
EOF
}

take_options() {
  # Fills EFFORT_ARGS and MEM from --effort and --memory; leaves the rest in REST.
  EFFORT_ARGS=() MEM=$MEMORY_MAX REST=()
  while [ $# -gt 0 ]; do
    case $1 in
      --effort) [ $# -ge 2 ] || die "--effort needs a value"; EFFORT_ARGS=(--effort "$2"); shift 2 ;;
      --memory) [ $# -ge 2 ] || die "--memory needs a value"; MEM=$2; shift 2 ;;
      *) REST+=("$1"); shift ;;
    esac
  done
}

cmd_init() {
  remote <<EOF
set -euo pipefail
p=$Q_PATH
[ ! -e "\$p" ] || { echo "codex_host: ~/$RPATH already exists on $HOST; use sync." >&2; exit 1; }
mkdir -p "\$p"
git -C "\$p" init -q -b main
# Lets a push update the checked-out files, as long as nobody changed them there.
git -C "\$p" config receive.denyCurrentBranch updateInstead
echo "codex_host: created ~/$RPATH on $HOST"
EOF
}

cmd_sync() {
  [ -z "$(git status --porcelain --untracked-files=no)" ] \
    || echo "codex_host: this checkout has uncommitted changes; the workers on $HOST see only commit $(git rev-parse --short HEAD)."
  local lh rh origin
  lh=$(git rev-parse HEAD)
  origin=$(remote <<<"$(remote_preamble)
git remote get-url origin 2>/dev/null || true")
  if [ -n "$origin" ]; then
    # A normal clone of a forge repository: the forge is the way in, never a push to the clone.
    remote <<EOF || die "pulling on $HOST failed (see above). Push this checkout to $origin first; a clone with local changes needs pull first."
$(remote_preamble)
git pull -q --ff-only
EOF
  else
    git push --force -q "$HOST:$RPATH" HEAD:main 2>&1 | grep -v 'port forwarding failed' || true
  fi
  rh=$(remote <<<"$(remote_preamble)
git rev-parse HEAD")
  [ "$lh" = "$rh" ] || die "$HOST is at $rh, here is $lh. ${origin:+Push this checkout to $origin, then sync again. }If $HOST says its working tree has changes, run pull first."
  echo "codex_host: $HOST is at $(git rev-parse --short HEAD)${origin:+ (pulled from $origin)}"
}

cmd_start() {
  take_options "$@"
  [ ${#REST[@]} -eq 1 ] || die "start takes one brief file."
  local brief=${REST[0]} name
  [ -s "$brief" ] || die "brief file '$brief' is missing or empty."
  push_tool
  name="brief_$(date +%Y%m%d-%H%M%S)_$RANDOM.md"
  scp -q -o BatchMode=yes -o ClearAllForwardings=yes "$brief" "$HOST:$RPATH/$RUNS_DIR/$name" \
    || die "could not copy the brief to $HOST."
  run_capped "$MEM" "" start "${EFFORT_ARGS[@]}" "$RUNS_DIR/$name"
}

cmd_send() {
  take_options "$@"
  [ ${#REST[@]} -eq 2 ] || die "send takes DIR and MESSAGE."
  run_capped "$MEM" "${REST[0]}" send "${EFFORT_ARGS[@]}" "${REST[0]}" "${REST[1]}"
}

cmd_read() {
  local args a
  push_tool
  args=""
  for a in "$@"; do args="$args $(printf '%q' "$a")"; done
  remote <<EOF
$(remote_preamble)
bash $TOOL_DIR/codex_worker.sh$args
EOF
}

# Stopping the unit kills its whole cgroup: codex and every command it started.
cmd_stop() {
  [ $# -eq 1 ] || die "stop takes DIR, the worker folder."
  local q_dir
  q_dir=$(printf '%q' "$1")
  remote <<EOF
$(remote_preamble)
dir=$q_dir
match=""
for u in \$(systemctl --user list-units --type=service --state=active --plain --no-legend 'codex-worker-*' | awk '{print \$1}'); do
  unit=\${u%.service}
  if [ "\$(cat "$RUNS_DIR/\$unit.dir" 2>/dev/null || head -1 "$RUNS_DIR/\$unit.out" 2>/dev/null)" = "\$dir" ]; then match="\$match \$unit"; fi
done
match=\${match# }
[ -n "\$match" ] || { echo "codex_host stop: no running turn of \$dir on $HOST."; exit 0; }
[ "\${match// /}" = "\$match" ] || { echo "codex_host stop: several running units claim \$dir (\$match); stop the right one with: ssh $HOST systemctl --user stop UNIT" >&2; exit 1; }
systemctl --user stop "\$match"
# The killed turn leaves no record in the log; status reads this file instead.
if [ -s "\$dir/session_Id.txt" ]; then
  log=\$(find ~/.codex/sessions -name "rollout-*-\$(cat "\$dir/session_Id.txt").jsonl")
  jq -r 'select(.type=="event_msg" and .payload.type=="task_started") | .payload.turn_id' "\$log" | tail -1 >> "\$dir/stopped_Turns.txt"
fi
echo "codex_host stop: stopped \$match on $HOST, with every command it ran."
EOF
}

cmd_pull() {
  local lh rh patch
  lh=$(git rev-parse HEAD)
  rh=$(remote <<<"$(remote_preamble)
git rev-parse HEAD")
  [ "$lh" = "$rh" ] || die "this checkout is at $lh, $HOST at $rh. Run sync (or check out $rh) before pull."
  mkdir -p Scratch/Codex_Workers
  patch="Scratch/Codex_Workers/pull_${HOST}_$(date +%Y%m%d-%H%M%S).patch"
  remote > "$patch" <<EOF || { rm -f "$patch"; die "pull stopped; nothing was changed here or on $HOST."; }
$(remote_preamble)
for u in \$(systemctl --user list-units --type=service --state=active --plain --no-legend 'codex-worker-*' | awk '{print \$1}'); do
  if [ "\$(systemctl --user show -p WorkingDirectory --value "\$u")" = "\$PWD" ]; then
    echo "codex_host pull: \$u still works in this clone; wait for it or stop it, then pull." >&2; exit 3
  fi
done
git add -A
rc=0
git diff --cached --binary HEAD || rc=\$?
git reset -q
exit "\$rc"
EOF
  if [ ! -s "$patch" ]; then
    rm "$patch"
    echo "codex_host: no changes on $HOST."
    return
  fi
  git apply --check "$patch" || die "the changes from $HOST do not apply here (see above). Nothing was changed; the patch is $patch, and $HOST keeps its changes."
  git apply "$patch"
  git apply --stat "$patch"
  # The changes now live here; a clean clone lets the next sync land.
  remote <<EOF
$(remote_preamble)
git reset -q --hard
git clean -fdq
EOF
  echo "codex_host: applied here (patch kept: $patch); the clone on $HOST is clean again."
}

case $CMD in
  init) cmd_init ;;
  sync) cmd_sync ;;
  start) cmd_start "$@" ;;
  send) cmd_send "$@" ;;
  status|replies) cmd_read "$CMD" "$@" ;;
  pull) cmd_pull ;;
  stop) cmd_stop "$@" ;;
  queue) die "workers on another machine run without the daemon (a daemon turn would escape the memory cap), so there is no queue. Wait for the turn to end, then use send." ;;
  *) usage >&2; die "unknown command '$CMD'." ;;
esac
