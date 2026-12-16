#!/bin/sh
# Deploys scripts/ (and relay/ with --relay) into the local KoLmafia, runs one gCLI command through the relay,
# and prints the session-log lines that start with the given marker.
# Usage: test/run_ash.sh [--relay] "<gCLI command>" <log marker> [seconds to wait]
set -e
MAFIA=${MAFIA:-/d/Games/KoLmafia}
RELAY=${RELAY_URL:-http://127.0.0.1:60080}
cd "$(dirname "$0")/.."
if [ "$1" = "--relay" ]; then cp -r relay/. "$MAFIA/relay/"; shift; fi
cp -r scripts/. "$MAFIA/scripts/"
log="$MAFIA/sessions/$(ls -t "$MAFIA/sessions" | grep -v active | head -1)"
before=$(wc -l < "$log")
pwd=$(curl -s "$RELAY/api.php?what=status&for=hl-test" | python -c "import sys,json;print(json.load(sys.stdin)['pwd'])")
curl -s -o /dev/null -X POST "$RELAY/KoLmafia/submitCommand" --data-urlencode "cmd=$1" --data-urlencode "pwd=$pwd"
sleep "${3:-4}"
tail -n +"$((before + 1))" "$log" | grep -a "$2" || true
