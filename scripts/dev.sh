#!/bin/sh
# Runs the Worker on this machine only. The local rate limiter writes visitors' addresses and the domains
# they check to its state folder, so that folder lives in memory and is deleted on the way out.
set -e
export X_LOCAL_OBSERVABILITY=false X_LOCAL_EXPLORER=false WRANGLER_SEND_METRICS=false
base=/dev/shm; [ -d "$base" ] || base="${TMPDIR:-/tmp}"
state=$(mktemp -d "$base/cyber-check.XXXXXX")
trap 'rm -rf "$state"' EXIT
trap 'kill "$app" 2>/dev/null' INT TERM HUP
npx wrangler dev --ip 127.0.0.1 --port "${APP_PORT:-8787}" --persist-to "$state" "$@" &
app=$!
wait "$app" || true
wait "$app" 2>/dev/null || true
