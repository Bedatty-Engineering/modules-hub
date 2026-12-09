# Go Release Workflow

Reusable pipeline for Go CLIs and binaries. It calculates a semantic version
from Conventional Commits on `main`, creates the tag as `bedatty-bot`, then
builds the tagged commit and publishes the release with GoReleaser.

The tag calculation and binary publication run as one reusable workflow call.
GoReleaser creates the GitHub Release with its notes and binary assets together,
so assets are present before the release is published and becomes immutable.

## Usage

```yaml
name: Release

on:
  push:
    branches: [main]
  workflow_dispatch:

permissions:
  contents: read

jobs:
  release:
    if: github.ref == 'refs/heads/main'
    permissions:
      contents: write
    uses: Bedatty-Engineering/modules-hub/.github/workflows/go-release.yml@tier-1
    with:
      initial_version: "0.0.0"
      go_version_file: go.mod
    secrets:
      repository_operator: ${{ secrets.REPOSITORY_OPERATOR }}
```

## Inputs

| Name | Type | Default | Description |
|---|---|---|---|
| `initial_version` | string | `0.0.0` | Baseline used before the caller's first release tag |
| `go_version_file` | string | `go.mod` | Go module file used to select the Go toolchain |
| `goreleaser_version` | string | `v2.20.4` | GoReleaser CLI version |
| `dry_run` | boolean | `false` | Calculates the next tag and builds a snapshot without creating a tag or publishing a release |

## Outputs

| Name | Description |
|---|---|
| `new_tag` | Calculated semantic version tag, when a release is due |
| `has_release` | Whether the commit range contains a releasable Conventional Commit |

## Secret and permissions

The caller must pass `REPOSITORY_OPERATOR`, available to that repository, as
`repository_operator`. It must authenticate as `bedatty-bot` and have contents
write access to the caller repository. The caller job must grant `contents: write`.

`feat` creates a minor version; `fix`, `perf`, `refactor`, and `revert` create a
patch version; breaking changes create a major version. Other commit types do
not create a release. Configure `.goreleaser.yml` in the caller repository to
control build targets, archives, checksums, and release notes.

Existing callers may continue to use `go-binary-tag.yml` and
`go-binary-release.yml` separately. The optional `release_tag` input on the
binary publisher defaults to the caller's current commit, preserving the
existing behavior.
