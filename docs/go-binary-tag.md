# Go Binary Tag

`go-binary-tag.yml` calculates a semantic version from Conventional Commits on
the caller's `main` branch and creates a tag as `bedatty-bot`. This is a
lower-level workflow. For the standard single-call pipeline, use
[`go-release.yml`](go-release.md), which calls this tag workflow and then
publishes the binaries with GoReleaser.

The workflow creates tags for `feat` (minor), `fix`, `perf`, `refactor`, and
`revert` (patch), and breaking changes (major). Other commit types do not
create a tag. Before the first tag, the version baseline is `0.0.0`, so a first
feature release becomes `v0.1.0`.

## Caller workflow

```yaml
name: Go Binary Tag

on:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  tag:
    uses: Bedatty-Engineering/modules-hub/.github/workflows/go-binary-tag.yml@tier-1
    secrets:
      repository_operator: ${{ secrets.REPOSITORY_OPERATOR }}
```

Use `dry_run: true` to calculate the next tag without creating it. When called
separately, a tag created with the repository operator token starts the
caller's tag-triggered release workflow. The unified `go-release.yml` calls the
publisher directly and does not depend on a tag-push event.

## Inputs

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `initial_version` | no | `0.0.0` | Semantic baseline used to calculate the first release. |
| `dry_run` | no | `false` | Calculate the next version without creating a tag. |

## Outputs

| Output | Description |
| --- | --- |
| `has_release` | Whether a semantic release is due (`true` or `false`). |
| `new_tag` | Calculated tag for this run, if any. In dry-run mode it is not created. |

## Secrets and permissions

The caller must provide `REPOSITORY_OPERATOR`, authenticated as `bedatty-bot`
with repository push permission. The workflow verifies the account before it
creates a tag. The caller grants `contents: read`; the bot token provides the
write access needed for the tag and ensures the tag-push workflow runs.
