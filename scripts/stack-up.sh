#!/usr/bin/env bash
# Build and start the full local stack.
#
#   cp .env.example .env
#   ./scripts/stack-up.sh
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ ! -f "$ROOT/.env" ]; then
  echo "missing .env: copy .env.example to .env first" >&2
  exit 1
fi
docker compose --env-file "$ROOT/.env" -f "$ROOT/docker/docker-compose.yml" up -d --build
docker compose --env-file "$ROOT/.env" -f "$ROOT/docker/docker-compose.yml" ps
