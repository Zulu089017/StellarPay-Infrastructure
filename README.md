# StellarPay Infrastructure

Deployment and operations for the StellarPay stack: Docker Compose for local
runs, Kubernetes manifests, Prometheus/Grafana configuration and the deployment
workflow. This repository holds **no application source code**. The services are
built and released from their own repositories.

- License: Apache-2.0
- Status: **testnet, pre-audit**. The manifests have not been applied to a
  cluster, no Terraform configuration is shipped yet, and the bridge requires a
  deployment that does not exist yet.

| Service    | Source repository     | Image                 | Port |
| ---------- | --------------------- | --------------------- | ---- |
| `api`      | `StellarPay-Backend`  | `stellarpay/api`      | 4000 |
| `bridge`   | `StellarPay-Backend`  | `stellarpay/bridge`   | 4100 |
| `indexer`  | `StellarPay-Backend`  | `stellarpay/indexer`  | 4200 |
| `relayer`  | `StellarPay-Backend`  | `stellarpay/relayer`  | 4300 |
| `frontend` | `StellarPay-Frontend` | `stellarpay/frontend` | 3000 |

The Dockerfiles live in the application repositories
(`StellarPay-Backend/docker/*.Dockerfile`, `StellarPay-Frontend/Dockerfile`).
This repository only orchestrates them.

## Layout

```
.
├── docker/
│   ├── docker-compose.yml       # full stack
│   └── docker-compose.dev.yml   # postgres + redis only
├── kubernetes/                  # one manifest per component
├── monitoring/
│   ├── prometheus/              # scrape config + alert rules
│   └── grafana/                 # datasource and dashboard provisioning
└── scripts/                     # dev-up, stack-up, build-images, deploy-k8s
```

## Local stack with Docker

```bash
cp .env.example .env            # fill in what you need; secrets stay empty
npm run stack:up                # builds the images and starts everything
docker compose -f docker/docker-compose.yml ps
```

The bridge container requires `ATTESTER_KEYS` (or a mounted
`ATTESTER_KEYS_FILE`) and will exit at startup without them. The EVM bridge is
not deployed on Testnet, so this is expected unless you are running a bridge
deployment of your own.

The Compose file builds each image from a sibling checkout. Set `BACKEND_DIR`
and `FRONTEND_DIR` if your checkouts are somewhere else:

```bash
BACKEND_DIR=$HOME/src/StellarPay-Backend \
FRONTEND_DIR=$HOME/src/StellarPay-Frontend \
docker compose --env-file .env -f docker/docker-compose.yml up --build
```

To use images from a registry instead, set `API_IMAGE`, `BRIDGE_IMAGE`,
`INDEXER_IMAGE`, `RELAYER_IMAGE` and `FRONTEND_IMAGE` and run
`docker compose up` without `--build`.

Development dependencies only:

```bash
npm run dev:up                  # postgres + redis, then start services with npm run dev
```

Ports: frontend 3000, API 4000, bridge 4100, indexer 4200, relayer 4300, Grafana
3001, Prometheus 9090.

## Kubernetes

```bash
kubectl apply -f kubernetes/00-namespace.yaml
# create the Secrets first (see below), then:
npm run deploy:k8s
```

The manifests expect these Secrets in the `spg` namespace. They are never stored
in this repository:

| Secret                 | Used by    | Keys                                                      |
| ---------------------- | ---------- | --------------------------------------------------------- |
| `api-env`              | `api`      | `DATABASE_URL`, `STELLAR_RPC`, `CORS_ORIGINS`, …          |
| `bridge-env`           | `bridge`   | `DATABASE_URL`, `RELAYER_SECRET`, `ATTESTER_THRESHOLD`, … |
| `bridge-attester-keys` | `bridge`   | `attester-keys` (mounted file, not plaintext env)         |
| `indexer-env`          | `indexer`  | `DATABASE_URL`, `STELLAR_EVENT_CONTRACTS`, `RECONCILE_*`  |
| `relayer-env`          | `relayer`  | `DATABASE_URL`, `STELLAR_RELAYER_SECRET`, `*_RELAYER_PK`  |
| `postgres-credentials` | `postgres` | `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB`       |
| `grafana-env`          | `grafana`  | `GF_SECURITY_ADMIN_PASSWORD`                              |

The bridge mounts `bridge-attester-keys` at `/var/run/stellarpay/attester-keys`
and reads it through `ATTESTER_KEYS_FILE`, so ed25519 signing keys never appear
in a Pod's environment:

```bash
kubectl create secret generic bridge-attester-keys --namespace spg \
  --from-file=attester-keys=/secure/path/attester-keys.txt
```

Use Sealed Secrets or the External Secrets Operator in production. Before you
apply the ingress, replace the placeholder hosts in `kubernetes/07-ingress.yaml`
and point them at a domain you control.

Known limits of the current manifests:

- Postgres runs as a single-replica StatefulSet with a `ReadWriteOnce` volume.
  It is suitable for one cluster, not for a managed database.
- The indexer must stay at one replica: two pods would write the same event
  cursor.
- `api` and `web` have both a PodDisruptionBudget and an HPA
  (`kubernetes/10-hpa.yaml`, CPU 70%, requires metrics-server). Single-replica
  services deliberately have neither.
- Application images use version tags (`:0.1.0`). Pin them to digests in the
  deploy workflow once images are published to a registry; this repository
  cannot invent digests.
- Network policies (`kubernetes/11-network-policies.yaml`) default-deny ingress
  and allow only the required app, database, Prometheus and ingress paths.
  Egress is not restricted by these manifests; enforce external egress
  allowlists at the CNI or cloud firewall layer.
- No Terraform/cloud provisioning code is included in this repository.

## Monitoring

`monitoring/prometheus/prometheus.yml` scrapes `/metrics` from the api, bridge,
relayer and indexer. `monitoring/prometheus/alerts.yml` holds **18** alert rules
(the same rules are embedded in `kubernetes/08-monitoring.yaml`): service
availability, bridge queue/quorum/attestation/release failures, relayer backlog,
indexer lag/errors, reconciliation mismatches, and API 5xx/latency/rate-limit
alerts. `npm run validate` fails if the two copies drift. Grafana loads the
datasource and the `stellarpay.json` dashboard at start.

## Checks

```bash
npm ci
npm run validate       # parse YAML/JSON, check required fields, compare alert copies
npm run check:compose  # docker compose config on docker-compose.yml (needs Docker)
npm run format:check   # prettier
```

CI runs the same commands plus `npm audit --audit-level=high`, which is
blocking, on every push and pull request. It does not contact a cluster.

## Security

- Dependabot tracks npm packages and GitHub Actions.
- `npm audit` reports 0 vulnerabilities as of 2026-12-31.
- CodeQL analyzes the repository scripts; `CODEOWNERS` assigns review to
  `@ZuLu0890` and workflow actions are pinned to commit SHAs.
- Branch protection (`main`), secret scanning, push protection, Dependabot
  alerts and read-only default workflow permissions are enabled and verified.
  The `production` environment allows deployments from `main` only; required
  reviewers is not set because the sole maintainer cannot self-review.
- Report vulnerabilities through [`SECURITY.md`](SECURITY.md), not public
  issues. Community participation follows
  [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md).
- Cluster access, registry digests and ingress DNS remain unconfigured; the
  remaining gates are in
  [`release-checklist.md`](https://github.com/Zulu089017/StellarPay-Documentation/blob/main/release-checklist.md).

## Deploy workflow

`.github/workflows/deploy.yml` is manual (`workflow_dispatch`). It applies the
manifests to a cluster named by the `KUBE_CONFIG` secret and sets the image tag
with `kubectl set image`. It requires the `production` environment to be
approved. It has not been run against a real cluster yet.

## License

Apache-2.0. See [`LICENSE`](LICENSE).
