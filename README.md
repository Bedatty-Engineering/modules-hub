<table>
  <tr>
    <td><img src="https://github.com/Bedatty-Engineering.png" alt="Bedatty Engineering" width="72" /></td>
    <td>
      <h1>modules-hub</h1>
      <p>Shared GitHub Actions for Bedatty Engineering repositories.</p>
    </td>
  </tr>
</table>

[![Latest release](https://img.shields.io/github/v/release/Bedatty-Engineering/modules-hub?display_name=tag&sort=semver)](https://github.com/Bedatty-Engineering/modules-hub/releases)
[![GitHub Actions](https://img.shields.io/badge/GitHub%20Actions-reusable%20workflows-2088FF?logo=githubactions&logoColor=white)](https://github.com/features/actions)

`modules-hub` provides reusable workflows and composite actions so product
repositories can share CI, release, and maintenance behavior. Consumer
workflows call a released version. Caller guides live under `docs/`, and each
composite action documents its own contract beside the action.

## 🧩 Architecture

```mermaid
flowchart LR
    Consumer[Product repository] -->|calls| Workflow[Reusable workflow]
    Workflow -->|runs| Composite[Composite action]
    Composite -->|produces| Result[Build, validation, release, or maintenance]
    Docs[Caller guide and action README] -. explains .-> Workflow
```

- Reusable workflows coordinate jobs and permissions in `.github/workflows/`.
- Composite actions package reusable steps under `composite/<domain>/<action>/`.
- Workflow guides live in [`docs/`](docs/); action contracts and examples live in each composite's README.
- Contract tests protect the reusable workflow and composite interfaces in [`tests/`](tests/).

## 🚀 Use a shared workflow

Call a reusable workflow with a release tag. For example, a repository can use
the shared PR validation workflow like this:

```yaml
jobs:
  validate:
    uses: Bedatty-Engineering/modules-hub/.github/workflows/validate.yml@v1
    with:
      is_pull_request: ${{ github.event_name == 'pull_request' }}
    secrets: inherit
```

Use the applicable caller guide for workflow inputs, secrets, permissions, and
setup. If no guide exists, inspect that workflow's `workflow_call` contract.

For credential-free Terraform validation, see the
[`terraform-validate.yml` caller guide](docs/terraform-validate.md).

## 🛠️ Contributing

Start with [`AGENTS.md`](AGENTS.md) for architecture, security, testing, and
documentation rules. Read the relevant caller guide or composite README, then
update its contract tests when behavior changes.

Use version tags such as `@v1` for production consumers. Pin third-party
actions by commit SHA as described in [`AGENTS.md`](AGENTS.md).

---

<p align="center">
  <a href="https://github.com/Bedatty-Engineering"><strong>Bedatty Engineering</strong></a> — personal projects and experiments<br />
  <sub>Thank you for stopping by.</sub>
</p>
