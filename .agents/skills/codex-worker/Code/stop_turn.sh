#!/usr/bin/env bash
# Stop a worker's running turn on this machine: a local codex exec (turn 1, or every
# turn in exec mode) is killed with its process tree; a turn in the daemon is
# interrupted through the daemon's socket, and the commands it started are killed too,
# because Codex keeps its terminal sessions alive after an interrupt (tested: a
# `sleep 90` outlived the interrupt as a child of the daemon). Called as
# `codex_worker.sh stop DIR`; run from the project root.
set -euo pipefail

HERE=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
SESSIONS_DIR="$HOME/.codex/sessions"
# The daemon's own helpers: never killed, they serve every turn.
HELPERS='^(node_repl|codex|codex-code-mode-host|node)$'

die() { printf 'codex_worker stop: %s\n' "$*" >&2; exit 1; }

[ $# -eq 1 ] || die "stop takes DIR, the worker folder."
d=$1
[ -s "$d/session_Id.txt" ] || die "$d has no session_Id.txt: not a started worker."
id=$(cat "$d/session_Id.txt")
log=$(find "$SESSIONS_DIR" -name "rollout-*-$id.jsonl" -print)
[ -n "$log" ] || die "no session log for $id under $SESSIONS_DIR."

# The last turn event says whether a turn runs, which one, and since when.
last=$(jq -c 'select(.type=="event_msg" and (.payload.type=="task_started" or .payload.type=="task_complete" or .payload.type=="turn_aborted"))
  | {type: .payload.type, turn: .payload.turn_id, at: .timestamp}' "$log" | tail -1)
[ "$(jq -r .type <<<"$last")" = task_started ] || { echo "codex_worker stop: $d is idle, nothing to stop."; exit 0; }
turn=$(jq -r .turn <<<"$last")
since=$(date -d "$(jq -r .at <<<"$last")" +%s)

kill_tree() {
  local pid=$1 child
  for child in $(ps --ppid "$pid" -o pid= 2>/dev/null); do kill_tree "$child"; done
  kill -TERM "$pid" 2>/dev/null || true
}

# A local codex exec of this worker (turn 1, or an exec-mode send): its PID is recorded at launch.
pid=$(cat "$d/turn.pid" 2>/dev/null || true)
if [ -n "$pid" ] && kill -0 "$pid" 2>/dev/null && ps -o args= -p "$pid" | grep -q 'codex exec'; then
  kill_tree "$pid"
  # A killed process writes no turn_aborted record; status reads this file instead.
  echo "$turn" >> "$d/stopped_Turns.txt"
  echo "codex_worker stop: killed the local codex exec of $d (pid $pid) and its commands."
  exit 0
fi

daemon=$(pgrep -f 'app-server --listen unix:// .*--managed-daemon' | head -1 || true)
[ -n "$daemon" ] || die "turn $turn of $d runs, but there is no local codex exec for it and no daemon. It may run on another machine (codex_host.sh TARGET stop DIR)."
python3 "$HERE/interrupt_turn.py" "$id" "$turn"

# Commands this turn started: daemon children younger than the turn, except helpers.
# With another worker of this repository running, they cannot be told apart: list only.
others=""
for w in "$(dirname "$d")"/Codex_*; do
  [ "$w" = "$d" ] || [ ! -s "$w/session_Id.txt" ] && continue
  if "$HERE/codex_worker.sh" status "$w" 2>/dev/null | grep -q 'running a turn'; then others="$others $w"; fi
done
now=$(date +%s)
found=""
for p in $(ps --ppid "$daemon" -o pid= 2>/dev/null); do
  name=$(ps -o comm= -p "$p" 2>/dev/null) || continue
  [[ $name =~ $HELPERS ]] && continue
  age=$(ps -o etimes= -p "$p" | tr -d ' ')
  [ $((now - age)) -ge "$since" ] && found="$found $p"
done
if [ -z "$found" ]; then
  echo "codex_worker stop: no commands of the turn left running."
elif [ -n "$others" ]; then
  echo "codex_worker stop: other workers run too ($others), so these daemon children are not killed; check them:"
  ps -o pid,etimes,args -p "${found// /,}" | cut -c1-160
else
  for p in $found; do kill_tree "$p"; done
  echo "codex_worker stop: killed the commands the turn started:$found"
fi
