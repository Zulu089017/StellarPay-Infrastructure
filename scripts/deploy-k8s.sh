#!/usr/bin/env bash
# Apply the Kubernetes manifests to the current kubectl context.
#
#   ./scripts/deploy-k8s.sh
#
# The script stops when a required Secret is missing. It never creates Secrets
# from local files.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NAMESPACE="${NAMESPACE:-spg}"

echo "context: $(kubectl config current-context)"

kubectl apply -f "$ROOT/kubernetes/00-namespace.yaml"

missing=0
for secret in api-env bridge-env bridge-attester-keys indexer-env relayer-env postgres-credentials grafana-env; do
  if ! kubectl --namespace "$NAMESPACE" get secret "$secret" >/dev/null 2>&1; then
    echo "missing secret: $secret" >&2
    missing=1
  fi
done
if [ "$missing" -ne 0 ]; then
  echo "create the missing Secrets first (see README.md)" >&2
  exit 1
fi

kubectl apply -f "$ROOT/kubernetes/"
kubectl --namespace "$NAMESPACE" get pods
