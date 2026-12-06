#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [ ! -f .env ]; then
  cp .env.example .env
fi

npx prisma migrate deploy >/dev/null
npx tsx prisma/seed.ts >/dev/null

if [ ! -d dist ] || [ ! -d dist-server ]; then
  echo "Building production bundle..."
  npm run build
fi

if [ -f .hostelos.pid ] && kill -0 "$(cat .hostelos.pid)" 2>/dev/null; then
  echo "HostelOS is already running (PID $(cat .hostelos.pid))."
  exit 0
fi

mkdir -p logs
nohup node dist-server/index.js > logs/server.out.log 2>&1 &
echo $! > .hostelos.pid
echo "HostelOS started on http://localhost:${PORT:-4000} (PID $(cat .hostelos.pid))"
