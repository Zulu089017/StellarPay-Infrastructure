# Contributing

## Before you open a pull request

```bash
npm ci
npm run validate
npm run check:compose
npm run format:check
```

`npm run check:compose` needs Docker. The other checks need Node.js 20 or later.

## Rules

- Do not commit a secret, a private key, a seed phrase or a kubeconfig.
  Environment templates keep secret values empty; `npm run validate` fails when
  one is filled in.
- Never weaken a check to make CI pass. Fix the cause.
- Add a manifest for a new service in `kubernetes/`, a scrape job in
  `monitoring/prometheus/prometheus.yml`, and an image in
  `scripts/build-images.sh` in the same pull request.
- Keep the image tag explicit. Do not deploy `:latest` to production.
- State in the pull request which checks you ran, and which you could not run
  (for example, anything that needs a cluster).

## Commit messages

Use the conventional prefix that fits the change: `feat:`, `fix:`, `docs:`,
`chore:`, `ci:`.

## License

By contributing you agree that your work is licensed under Apache-2.0.
