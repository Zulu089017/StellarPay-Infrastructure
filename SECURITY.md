# Security Policy

> **Testnet-stage and unaudited. Do not deposit real assets.**

## Reporting a vulnerability

Do **not** open a public issue or a pull request containing exploit details.

**Preferred:** GitHub private vulnerability reporting:

<https://github.com/Zulu089017/StellarPay-Infrastructure/security/advisories/new>

**Fallback:** the central policy in
[`StellarPay-Documentation/SECURITY.md`](https://github.com/Zulu089017/StellarPay-Documentation/blob/main/SECURITY.md).

Include the affected manifest or workflow, reproduction steps, impact, and any
supporting logs. Never include Secret values, kubeconfigs, or private keys. We
acknowledge reports within **3 business days**, target a critical fix within
**30 days**, and follow a **90-day coordinated disclosure** window.

## Scope and status

- The manifests are not deployed to a production cluster. Ingress hosts are
  placeholders and `terraform/` is a placeholder.
- Attester keys are mounted from a Kubernetes Secret, never committed.
- No external security audit has been performed. Nothing in this repository is
  an audit result.
- Good-faith research is authorized under a safe harbor. Do not disrupt shared
  infrastructure, exfiltrate data, or destroy state.

See the central
[security policy](https://github.com/Zulu089017/StellarPay-Documentation/blob/main/SECURITY.md)
and
[disaster recovery runbook](https://github.com/Zulu089017/StellarPay-Documentation/blob/main/disaster-recovery.md).
