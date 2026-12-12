#!/usr/bin/env bash
# Build the five service images from sibling checkouts of the app repositories.
#
#   TAG=0.1.0 ./scripts/build-images.sh
#
# Set BACKEND_DIR and FRONTEND_DIR when the checkouts are not siblings of this
# repository.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TAG="${TAG:-local}"
BACKEND_DIR="${BACKEND_DIR:-$ROOT/../StellarPay-Backend}"
FRONTEND_DIR="${FRONTEND_DIR:-$ROOT/../StellarPay-Frontend}"
PUBLIC_API_URL="${PUBLIC_API_URL:-http://localhost:4000}"

for dir in "$BACKEND_DIR" "$FRONTEND_DIR"; do
  if [ ! -d "$dir" ]; then
    echo "missing checkout: $dir (set BACKEND_DIR / FRONTEND_DIR)" >&2
    exit 1
  fi
done

for service in api bridge indexer relayer; do
  echo "building stellarpay/$service:$TAG"
  docker build \
    -f "$BACKEND_DIR/docker/$service.Dockerfile" \
    -t "stellarpay/$service:$TAG" \
    "$BACKEND_DIR"
done

echo "building stellarpay/frontend:$TAG"
docker build \
  --build-arg "NEXT_PUBLIC_API_URL=$PUBLIC_API_URL" \
  -t "stellarpay/frontend:$TAG" \
  "$FRONTEND_DIR"

echo "done: 5 image(s) tagged $TAG"
