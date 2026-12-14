# Terraform Validate [Reusable]

Runs a consumer repository's `make validate-all` target with a selected Terraform CLI version. The workflow is read-only and does not need cloud credentials, create plans, or apply infrastructure.

## 🧭 Usage

```yaml
jobs:
  terraform-validate:
    uses: Bedatty-Engineering/modules-hub/.github/workflows/terraform-validate.yml@v1
    with:
      terraform_version: "1.15.8"
```

For a caller pull request that tests a change to this workflow, temporarily use the workflow's feature branch ref. Switch to the released major tag after the change ships.

## ⚙️ Input

| Name | Required | Default | Description |
| --- | --- | --- | --- |
| `terraform_version` | No | `1.7.5` | Terraform CLI version installed before the Makefile target runs. |

## 🔌 Consumer requirements

The consumer repository must define `make validate-all`. That target should run its own formatting and validation checks for all Terraform roots.

The workflow grants `contents: read`, checks out the consumer repository without persisting the token, installs Terraform, and runs `make validate-all` from the repository root. It does not pass cloud credentials or perform a plan or apply.
