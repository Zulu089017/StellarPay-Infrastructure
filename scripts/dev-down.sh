#!/usr/bin/env bash
# Stop the development dependencies. Volumes are kept unless REMOVE_VOLUMES=1.
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [ "${REMOVE_VOLUMES:-0}" = "1" ]; then
  docker compose -f "$ROOT/docker/docker-compose.dev.yml" down --volumes
else
  docker compose -f "$ROOT/docker/docker-compose.dev.yml" down
fi
