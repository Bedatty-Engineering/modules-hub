# Utility Release

`utility-release.yml` creates a stable semantic tag, packages tracked utility files, and publishes one archive plus `checksums.txt` as assets on a GitHub Release. It is intended for small tools that ship source scripts or configuration rather than compiled Go binaries.

The caller owns the `main` trigger and supplies the package name, a newline-separated list of tracked files, and either `tar.gz` or `zip`. The reusable workflow calculates tags through the existing semantic tag workflow, verifies `REPOSITORY_OPERATOR` as `bedatty-bot`, checks each package path, and creates the release with generated GitHub notes. Runs with `dry_run: true` calculate a version without creating a tag or release. A caller may pass `release_tag` to resume publishing after a tag was created but release publication failed; the tag must already belong to `main`.

The asset names are stable across releases: `<package_name>.<archive_format>` and `checksums.txt`. Consumers can install the latest stable archive or pin a versioned release URL. The workflow stages a draft release, uploads both assets, then publishes it. A failed upload can be resumed from the draft without making an incomplete immutable release; an already-published release is accepted only when both assets exist.

## Caller example

```yaml
name: Release

on:
  push:
    branches: [main]
  workflow_dispatch:
    inputs:
      dry_run:
        description: Preview the next tag without publishing
        required: false
        type: boolean
        default: true
      release_tag:
        description: Existing stable tag to resume after a failed publication
        required: false
        type: string
        default: ""

permissions:
  contents: read

jobs:
  release:
    uses: Bedatty-Engineering/modules-hub/.github/workflows/utility-release.yml@tier-1
    with:
      package_name: awsp
      archive_format: tar.gz
      package_files: |
        awsp
        shell/awsp.sh
        scripts/install.sh
        scripts/update.sh
        scripts/uninstall.sh
        LICENSE
      dry_run: ${{ inputs.dry_run }}
      release_tag: ${{ inputs.release_tag }}
    secrets:
      repository_operator: ${{ secrets.REPOSITORY_OPERATOR }}
```

The branch should publish a release only for configured Conventional Commit types (`feat`, `fix`, `perf`, `refactor`, and `revert`). Keep the archive list limited to the public files required to install or run the utility.
