# Go Binary Release

`go-binary-release.yml` builds cross-platform Go archives from the caller's
GoReleaser configuration and publishes them to a GitHub Release. For a
single-call pipeline that calculates the tag and publishes binaries, use
[`go-release.yml`](go-release.md). This lower-level workflow remains available
for callers that already have a tag.

## Caller workflow

Trigger the reusable workflow from a version tag in the product repository:

```yaml
name: Release

on:
  push:
    tags: ["v*"]

permissions:
  contents: read

jobs:
  release:
    permissions:
      contents: write
    uses: Bedatty-Engineering/modules-hub/.github/workflows/go-binary-release.yml@tier-1
    secrets:
      repository_operator: ${{ secrets.REPOSITORY_OPERATOR }}
```

For automatic semantic version tags on `main`, call
[`go-release.yml`](go-release.md) instead of coordinating this workflow with a
separate tag workflow.

## Inputs

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `go_version_file` | no | `go.mod` | Caller path used by `actions/setup-go` to select Go. |
| `goreleaser_version` | no | `v2.20.4` | GoReleaser CLI version. |
| `release_tag` | no | empty | Tag to check out. When omitted, uses the caller's current commit. |
| `dry_run` | no | `false` | Build snapshot archives without publishing a release. |

## Caller configuration

The caller must keep a `.goreleaser.yml` at its repository root. Define the
binary entry point, supported operating systems and architectures, and archive
contents there. Set `changelog.use: github-native` to generate release notes
from GitHub's release notes API. This workflow publishes the tag supplied in
`release_tag`, or the current caller commit when omitted. `dry_run: true` always
builds a snapshot from the current commit without publishing.

## Permissions and action choice

The caller grants `contents: write` only to the release job. Checkout does not
persist its credentials. When `repository_operator` is provided, the reusable
workflow uses it for release publication; otherwise it falls back to the
caller’s `GITHUB_TOKEN`.

The workflow uses the GoReleaser Marketplace action, pinned to a commit SHA. It
builds multiple Go targets, packages archives, creates checksums, and publishes
the GitHub release in one maintained release tool.
