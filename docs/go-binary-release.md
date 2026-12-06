# Go Binary Release

`go-binary-release.yml` builds cross-platform Go archives from the caller's
GoReleaser configuration and publishes them to a GitHub Release. GoReleaser
generates release notes through GitHub's native release notes API when the
caller config sets `changelog.use: github-native`.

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
    uses: Bedatty-Engineering/modules-hub/.github/workflows/go-binary-release.yml@v1
```

During integration testing, use the feature branch or PR test ref for the
workflow reference. Switch callers to the published `@v1` ref for production.

## Inputs

| Input | Required | Default | Description |
| --- | --- | --- | --- |
| `go_version_file` | no | `go.mod` | Caller path used by `actions/setup-go` to select Go. |
| `goreleaser_version` | no | `v2.20.4` | GoReleaser CLI version. |
| `dry_run` | no | `false` | Build snapshot archives without publishing a release. |

## Caller configuration

The caller must keep a `.goreleaser.yml` at its repository root. Define the
binary entry point, supported operating systems and architectures, and archive
contents there. Set `changelog.use: github-native` to generate release notes
from GitHub's release notes API. The caller owns its version tags; this workflow
publishes the tag that triggered it and does not create or move tags.

## Permissions and action choice

The caller grants `contents: write` only to the release job. Checkout does not
persist its credentials; the reusable workflow passes the caller's
`GITHUB_TOKEN` only to the publishing step to create the release and upload its
archives. No additional secrets are required.

The workflow uses the GoReleaser Marketplace action, pinned to a commit SHA. It
builds multiple Go targets, packages archives, creates checksums, and publishes
the GitHub release in one maintained release tool.
