#!/usr/bin/env bash
# Start, message and read Codex workers. Every worker runs with full permission
# (no sandbox, no approval prompts) at reasoning effort xhigh or above: the
# owner's rule, not a setting to lower. Run from the project root.
set -euo pipefail

WORKERS_DIR="Scratch/Codex_Workers"
ALLOWED_EFFORTS="xhigh max ultra"
SESSIONS_DIR="$HOME/.codex/sessions"
QUEUE_DB="$HOME/.codex/queue_1.sqlite"

die() { printf 'codex_worker: %s\n' "$*" >&2; exit 1; }

# hybrid: turn 1 local, later turns in the Codex daemon (the default).
# exec: every turn a local codex exec, no daemon. codex_host.sh sets it on a
# server, where every turn must run inside the worker's memory cap.
METHOD=${CODEX_WORKER_METHOD:-hybrid}
case $METHOD in
  hybrid|exec) ;;
  *) die "CODEX_WORKER_METHOD is '$METHOD'; it must be hybrid or exec." ;;
esac

usage() {
  cat <<'EOF'
Usage, from the project root (the folder with .git):

  codex_worker.sh start [--effort xhigh|max|ultra] [--model M] BRIEF_FILE
      Claims Scratch/Codex_Workers/Codex_<n>/, copies the brief there as brief.md
      and runs turn 1. Prints the worker folder first, the reply at the end.
  codex_worker.sh send [--effort xhigh|max|ultra] DIR MESSAGE
      Runs the next turn through the Codex daemon and waits for it. Messages
      queued earlier run first; their replies are printed too.
  codex_worker.sh queue DIR MESSAGE
      Adds a message to run after the worker's current turn. Returns at once.
  codex_worker.sh replies DIR [N]
      Prints the final message of the last N turns (default 1).
  codex_worker.sh status DIR
      Running or idle, turns done, messages waiting, tokens used so far.
  codex_worker.sh stop DIR
      Stops the running turn and the commands it started (stop_turn.sh).

Run start and send in the background (they take minutes); queue, replies and
status return at once.
EOF
}

for tool in codex jq git; do
  command -v "$tool" >/dev/null || die "$tool is not on the PATH. Install it first."
done

check_root() {
  local top
  top=$(git rev-parse --show-toplevel 2>/dev/null) || die "$PWD is not inside a git repository. Run from the project root."
  [ "$top" = "$PWD" ] || die "run from the project root $top, not $PWD: workers keep their folder in $WORKERS_DIR there."
}

check_effort() {
  case " $ALLOWED_EFFORTS " in
    *" $1 "*) ;;
    *) die "effort '$1' is not allowed. Use xhigh (the default), max or ultra; nothing below xhigh." ;;
  esac
}

worker_id() {
  local d=$1
  [ -d "$d" ] || die "worker folder $d does not exist. Start one with: codex_worker.sh start BRIEF_FILE"
  [ -s "$d/session_Id.txt" ] || die "$d has no session_Id.txt: turn 1 never started a session. See $d/run_1.err."
  cat "$d/session_Id.txt"
}

# Codex writes one log per session; the daemon and local runs share it.
session_log() {
  local id=$1 found
  found=$(find "$SESSIONS_DIR" -name "rollout-*-$id.jsonl" -print)
  [ -n "$found" ] || die "no session log for $id under $SESSIONS_DIR."
  [ "$(printf '%s\n' "$found" | wc -l)" -eq 1 ] || die "more than one session log for $id: $found"
  printf '%s\n' "$found"
}

count_events() { jq -c "select(.type==\"event_msg\" and .payload.type==\"$2\")" "$1" | wc -l; }

# Idempotent: starts the daemon only when it is not running.
ensure_daemon() {
  local out
  out=$(codex app-server daemon start 2>&1 < /dev/null) || die "could not start the Codex daemon: $out"
  codex app-server daemon version 2>/dev/null < /dev/null | grep -q '"status":"running"' \
    || die "the Codex daemon is not running after 'codex app-server daemon start'. Output: $out"
}

next_turn() {
  local k=1
  while [ -e "$1/run_$k.jsonl" ]; do k=$((k + 1)); done
  echo "$k"
}

report() {
  local d=$1 k=$2
  [ -s "$d/reply_$k.md" ] || die "turn $k ended without a final message. See $d/run_$k.err and $d/run_$k.jsonl."
  printf '== %s, turn %s ==\n' "$d" "$k"
  cat "$d/reply_$k.md"
  printf '\n'
  jq -r 'select(.type=="turn.completed").usage
    | "-- session tokens so far: \(.input_tokens) input (\(.cached_input_tokens) cached), \(.output_tokens) output"' "$d/run_$k.jsonl"
}

cmd_start() {
  local effort=xhigh model=() brief d n id pid rc
  while [ $# -gt 0 ]; do
    case $1 in
      --effort) [ $# -ge 2 ] || die "--effort needs a value"; effort=$2; shift 2 ;;
      --model) [ $# -ge 2 ] || die "--model needs a value"; model=(-m "$2"); shift 2 ;;
      -*) die "unknown option $1 for start." ;;
      *) break ;;
    esac
  done
  [ $# -eq 1 ] || die "start takes one brief file, got $# arguments."
  brief=$1
  [ -s "$brief" ] || die "brief file '$brief' is missing or empty."
  check_effort "$effort"
  check_root

  # mkdir without -p claims the folder: two parallel starts never share one.
  mkdir -p "$WORKERS_DIR"
  n=1
  until mkdir "$WORKERS_DIR/Codex_$n" 2>/dev/null; do
    [ -e "$WORKERS_DIR/Codex_$n" ] || die "cannot create $WORKERS_DIR/Codex_$n."
    n=$((n + 1))
  done
  d="$WORKERS_DIR/Codex_$n"
  cp "$brief" "$d/brief.md"
  printf '%s\n' "$d"

  prompt="You are a Codex worker; another agent manages you. Read $d/brief.md and do what it asks, starting with the skills it names. Write your handoff for each task to $d/handoff_<n>.md (n counts up from 1), with screenshots in $d/Screenshots/ linked from it. Your final message is short: what you did, the files you changed, the decisions you made and why, what is open, and the handoff's path."
  # Set by codex_host.sh: the worker should know its limit before it hits it.
  if [ -n "${CODEX_WORKER_MEMORY_MAX:-}" ]; then
    prompt="$prompt This machine is a live server. Every turn of yours runs under a hard memory cap of $CODEX_WORKER_MEMORY_MAX with no swap: a process that exceeds it is killed. Keep work light; leave heavy builds, large models and big data to the manager, and say so in the handoff."
  fi

  # Turn 1 runs locally: only a local run can set the folder and full permission,
  # and the session keeps both when the daemon runs its later turns.
  codex exec "${model[@]}" -c "model_reasoning_effort=\"$effort\"" \
    --dangerously-bypass-approvals-and-sandbox -C "$PWD" --json -o "$d/reply_1.md" "$prompt" \
    < /dev/null > "$d/run_1.jsonl" 2> "$d/run_1.err" &
  pid=$!
  # stop_turn.sh kills exactly this process; a search by command line could hit another checkout.
  printf '%s\n' "$pid" > "$d/turn.pid"

  # Write the session ID as soon as it exists, so status and queue work during turn 1.
  id=""
  while [ -z "$id" ] && kill -0 "$pid" 2>/dev/null; do
    sleep 0.5
    id=$(jq -r 'select(.type=="thread.started").thread_id' "$d/run_1.jsonl" 2>/dev/null || true)
  done
  [ -n "$id" ] || id=$(jq -r 'select(.type=="thread.started").thread_id' "$d/run_1.jsonl" 2>/dev/null || true)
  [ -n "$id" ] && printf '%s\n' "$id" > "$d/session_Id.txt"

  rc=0
  wait "$pid" || rc=$?
  rm -f "$d/turn.pid"
  [ -n "$id" ] || die "turn 1 started no session (exit $rc). See $d/run_1.err."
  [ "$rc" -ne 143 ] || die "turn 1 was stopped (codex_worker.sh stop). The session stays; send the next message when ready."
  [ "$rc" -eq 0 ] || die "turn 1 failed with exit $rc. See $d/run_1.err."
  report "$d" 1
}

cmd_send() {
  local effort=xhigh d msg id log k before after rc err
  while [ $# -gt 0 ]; do
    case $1 in
      --effort) [ $# -ge 2 ] || die "--effort needs a value"; effort=$2; shift 2 ;;
      -*) die "unknown option $1 for send." ;;
      *) break ;;
    esac
  done
  [ $# -eq 2 ] || die "send takes DIR and MESSAGE, got $# arguments."
  d=$1 msg=$2
  [ -n "$msg" ] || die "the message is empty."
  check_effort "$effort"
  check_root
  id=$(worker_id "$d")
  log=$(session_log "$id")
  [ "$METHOD" = hybrid ] && ensure_daemon

  k=$(next_turn "$d")
  printf '%s\n' "$msg" > "$d/message_$k.md"
  before=$(count_events "$log" task_complete)
  started_before=$(count_events "$log" task_started)

  rc=0
  if [ "$METHOD" = hybrid ]; then
    codex exec resume --remote unix:// -c "model_reasoning_effort=\"$effort\"" --json -o "$d/reply_$k.md" \
      "$id" "$msg" < /dev/null > "$d/run_$k.jsonl" 2> "$d/run_$k.err" || rc=$?
  else
    codex exec resume -c "model_reasoning_effort=\"$effort\"" --dangerously-bypass-approvals-and-sandbox \
      --json -o "$d/reply_$k.md" "$id" "$msg" < /dev/null > "$d/run_$k.jsonl" 2> "$d/run_$k.err" &
    printf '%s\n' "$!" > "$d/turn.pid"
    wait "$!" || rc=$?
    rm -f "$d/turn.pid"
  fi
  if [ "$rc" -ne 0 ]; then
    err=$(grep -m1 -iE 'error' "$d/run_$k.err" || true)
    if grep -q 'active writer' "$d/run_$k.err"; then
      die "worker $d is still running a turn ($err). Wait for it, or use: codex_worker.sh queue $d MESSAGE"
    fi
    # Stopped only if this send started a turn and that turn was aborted or noted as stopped.
    last_started=$(jq -r 'select(.type=="event_msg" and .payload.type=="task_started") | .payload.turn_id' "$log" | tail -1)
    if [ "$(count_events "$log" task_started)" -gt "$started_before" ] && [ -n "$last_started" ] \
       && { jq -r 'select(.type=="event_msg" and .payload.type=="turn_aborted") | .payload.turn_id' "$log" | grep -qxF "$last_started" \
            || grep -qxF "$last_started" "$d/stopped_Turns.txt" 2>/dev/null; }; then
      die "turn $k was stopped before it finished (interrupted). Send the next message when ready."
    fi
    die "turn $k failed with exit $rc: ${err:-no error line}. See $d/run_$k.err."
  fi

  # Queued messages ran first, as turns of their own; show their replies too.
  after=$(count_events "$log" task_complete)
  if [ $((after - before)) -gt 1 ]; then
    printf '== %s, %s queued message(s) ran first ==\n' "$d" $((after - before - 1))
    jq -rs --argjson from "$before" --argjson to $((after - 1)) \
      '[.[] | select(.type=="event_msg" and .payload.type=="task_complete")][$from:$to][]
       | (.payload.last_agent_message // "(no final message)") + "\n"' "$log"
  fi
  report "$d" "$k"
}

cmd_queue() {
  [ $# -eq 2 ] || die "queue takes DIR and MESSAGE, got $# arguments."
  local d=$1 msg=$2 id out
  [ -n "$msg" ] || die "the message is empty."
  [ "$METHOD" = hybrid ] || die "this worker runs without the daemon (CODEX_WORKER_METHOD=exec), so it takes no queued messages. Wait for its turn to end, then use send."
  check_root
  id=$(worker_id "$d")
  ensure_daemon
  out=$(codex queue --thread "$id" --message "$msg" --resume < /dev/null 2>&1) || die "codex queue failed: $out"
  printf '%s\n' "$out" | grep -v '^Reading additional input' || true
  if printf '%s' "$out" | grep -q 'active writer'; then
    echo "codex_worker: queued, but the current turn runs outside the daemon (turn 1, or a stuck run). The message runs first at the next: codex_worker.sh send $d MESSAGE"
  fi
}

cmd_replies() {
  [ $# -ge 1 ] && [ $# -le 2 ] || die "replies takes DIR and an optional count N."
  local d=$1 n=${2:-1} id log
  [[ $n =~ ^[1-9][0-9]*$ ]] || die "N must be a positive whole number, got '$n'."
  id=$(worker_id "$d")
  log=$(session_log "$id")
  jq -rs --argjson n "$n" \
    '[.[] | select(.type=="event_msg" and .payload.type=="task_complete")] | .[-$n:][]
     | "-- turn \(.payload.turn_id)\n" + (.payload.last_agent_message // "(no final message)") + "\n"' "$log"
}

cmd_status() {
  [ $# -eq 1 ] || die "status takes DIR."
  local d=$1 id log last done waiting tokens state
  id=$(worker_id "$d")
  log=$(session_log "$id")
  # The last turn event decides: task_started means running, unless stop_turn.sh killed
  # that turn outside the daemon (no record in the log then; it notes the turn instead).
  last=$(jq -c 'select(.type=="event_msg" and (.payload.type=="task_started" or .payload.type=="task_complete" or .payload.type=="turn_aborted"))
    | {type: .payload.type, turn: .payload.turn_id}' "$log" | tail -1)
  done=$(( $(count_events "$log" task_complete) + $(count_events "$log" turn_aborted) ))
  [ -f "$d/stopped_Turns.txt" ] && done=$((done + $(sort -u "$d/stopped_Turns.txt" | wc -l)))
  state=idle
  if [ "$(jq -r '.type // empty' <<<"$last")" = task_started ]; then
    state="running a turn"
    if [ -f "$d/stopped_Turns.txt" ] && grep -qxF "$(jq -r .turn <<<"$last")" "$d/stopped_Turns.txt"; then
      state="idle (last turn stopped)"
    fi
  fi
  waiting=unknown
  if command -v sqlite3 >/dev/null && [ -f "$QUEUE_DB" ]; then
    waiting=$(sqlite3 "$QUEUE_DB" "select count(*) from queued_items where thread_id='$id';")
  fi
  tokens=$(jq -r 'select(.type=="event_msg" and .payload.type=="token_count") | .payload.info.total_token_usage.input_tokens' "$log" | tail -1)
  printf '%s: %s, %s turns done, %s message(s) queued, %s input tokens so far, last activity %s\n' \
    "$d" "$state" "$done" "$waiting" "${tokens:-0}" "$(date -r "$log" '+%H:%M:%S')"
}

[ $# -ge 1 ] || { usage; exit 1; }
cmd=$1; shift
case $cmd in
  start) cmd_start "$@" ;;
  send) cmd_send "$@" ;;
  queue) cmd_queue "$@" ;;
  replies) cmd_replies "$@" ;;
  status) cmd_status "$@" ;;
  stop) exec bash "$(dirname "${BASH_SOURCE[0]}")/stop_turn.sh" "$@" ;;
  -h|--help|help) usage ;;
  *) usage >&2; die "unknown command '$cmd'." ;;
esac
