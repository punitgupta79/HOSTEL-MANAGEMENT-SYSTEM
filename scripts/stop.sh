#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f .hostelos.pid ]; then
  echo "No .hostelos.pid file found. HostelOS is not running via start.sh."
  exit 0
fi

PID="$(cat .hostelos.pid)"
if kill -0 "$PID" 2>/dev/null; then
  kill -TERM "$PID"
  for _ in {1..10}; do
    if ! kill -0 "$PID" 2>/dev/null; then
      break
    fi
    sleep 0.5
  done
  echo "Stopped HostelOS (PID $PID)."
else
  echo "Process $PID was not active."
fi

rm -f .hostelos.pid
