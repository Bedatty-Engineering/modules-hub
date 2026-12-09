<table><tr>
<td><img src="https://github.com/Bedatty-Engineering.png" alt="Bedatty Engineering" width="80" /></td>
<td><h1>modules-hub</h1></td>
</tr></table>

Shared **GitHub Actions**: reusable workflows under `.github/workflows/` and composite actions under `composite/`. Consumed by other repositories via pinned refs (for example release tags).

## Where to look

| What | Where |
|------|--------|
| Reusable workflows | `.github/workflows/*.yml` |
| Go binary releases | [`go-binary-release.yml`](.github/workflows/go-binary-release.yml) ([caller guide](docs/go-binary-release.md)) |
| Go binary semantic tags | [`go-binary-tag.yml`](.github/workflows/go-binary-tag.yml) ([caller guide](docs/go-binary-tag.md)) |
| Go binary release pipeline | [`go-release.yml`](.github/workflows/go-release.yml) ([caller guide](docs/go-release.md)) |
| Repository maintenance | [`routine.yml`](.github/workflows/routine.yml) ([caller guide](docs/routine.md)) |
| Branch backmerge | [`backmerge.yml`](.github/workflows/backmerge.yml) ([caller guide](docs/backmerge.md)) |
| Stable release changelog | [`update-changelog.yml`](.github/workflows/update-changelog.yml) ([caller guide](docs/update-changelog.md)) |
| PR auto-approval | [`auto-approve.yml`](.github/workflows/auto-approve.yml) ([caller guide](docs/auto-approve.md)) |
| Workflow tier promotion | [`tier-promotion.yml`](.github/workflows/tier-promotion.yml) ([tier guide](docs/tiers.md)) |
| Composite actions | `composite/**/action.yml` (each folder usually has a `README.md`) |
| Agent / contributor rules | [`AGENTS.md`](AGENTS.md) |
| Detailed conventions | [`.cursor/composite-actions.mdc`](.cursor/composite-actions.mdc), [`.cursor/reusable-workflows.mdc`](.cursor/reusable-workflows.mdc) |

Composites are grouped by **domain** under `composite/<domain>/…` (Terraform, config/bootstrap-style steps, shared hub utilities, etc.). Domains may grow over time — the tree in the repo is the source of truth.

Workflows that only run **in this repository** often use a `self-` prefix and call local reusables with `./.github/workflows/…`.

## Using this from another repository

Reference a reusable workflow with your org, this repo name, file path, and a **pinned ref** (release tag recommended):

```yaml
jobs:
  ci:
    uses: <org>/modules-hub/.github/workflows/<workflow>.yml@v1
    secrets: inherit
```

The reusable `validate.yml` keeps PR hygiene and governance checks on by default, but product repositories can disable platform-oriented checks when they do not want workflow/YAML linting or CodeQL wired through the reusable layer.

Caller example for a product repository:

```yaml
jobs:
  base:
    uses: Bedatty-Engineering/modules-hub/.github/workflows/validate.yml@v1
    secrets: inherit
    with:
      is_pull_request: ${{ github.event_name == 'pull_request' }}
      enforce_source_branches: true
      allowed_source_branches: "dev|hotfix/*"
      target_branches_for_source_check: "main"
      enable_actionlint: false
      enable_yamllint: false
      enable_codeql: false
```

New `validate.yml` platform-check inputs:
- `enable_actionlint` (default `true`): lint changed workflow files with actionlint.
- `enable_yamllint` (default `true`): lint changed YAML files with yamllint.
- `enable_codeql` (default `true`): run the reusable CodeQL workflow when the changed-file detector finds supported languages.

When these are disabled, the reusable still runs PR hygiene, commitlint, PR title/description validation, source-branch validation, advisory checks, and PR summary. The internal changed-file detector still runs so downstream conditionals remain stable, but the disabled platform jobs are intentionally skipped.

## Automatic PR approval

For pull requests targeting `main`, `self-validate.yml` can submit an approval
as `bedatty-bot` after every reported check for the current commit passes. It
only approves authors listed in the organization variable
`PR_AUTO_APPROVE_USERS`, using comma-, semicolon-, space-, or newline-separated
GitHub logins. The organization secret `REPOSITORY_OPERATOR` supplies the bot
identity. Drafts, unlisted authors, failed checks, changed commits, and runs
without that secret are not approved automatically.

Composites under `composite/` are normally reached **through** those workflows (`uses: ./composite/…` inside this repo). To call a composite directly from your own workflow YAML, use `<org>/modules-hub/composite/<domain>/<action>@<ref>` — see the `README.md` next to that action for inputs.

## Releases

Versions are published with **semantic-release** (Git tags). Prefer **semver tags** (`@v1`, `@v1.2.3`) over branch names when wiring `uses:` in production.

## Contributing

See [`AGENTS.md`](AGENTS.md) for commit style, security expectations, and where the detailed rules live.

## Conventions (stable)

- Workflow and action metadata use the **`.yml`** extension (not `.yaml`).
- Third-party actions should be pinned by **commit SHA** where possible; this repo’s workflows are typically referenced by **version tag** from consumers.
- Changes that affect callers should be described in PRs and, when needed, in the relevant composite `README.md` or docs next to the feature.
