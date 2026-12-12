# Terraform

**No Terraform configuration exists yet.** This directory is a placeholder, so
that cloud resources can be added without a new repository or a new layout.

When you add resources:

```bash
terraform init
terraform plan
terraform apply
```

Keep the state out of Git (`.gitignore` already excludes `*.tfstate`). Use a
remote backend with locking, and do not put credentials in `*.tfvars`.
