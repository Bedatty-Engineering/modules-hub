# 🚀 Semantic Release Workflow

Reusable workflow for repositories that publish semantic GitHub releases from
`main`, with prereleases from `dev`. It can run the caller's build, create the
tag and emoji release notes, and update the stable changelog.

## Usage

```yaml
name: "🚀 Release"

on:
  push:
    branches: [main]
  workflow_dispatch:
  release:
    types: [published]

permissions:
  contents: read

jobs:
  release:
    if: github.ref == 'refs/heads/main'
    permissions:
      contents: write
      issues: write
      pull-requests: write
    uses: Bedatty-Engineering/modules-hub/.github/workflows/release.yml@tier-1
    with:
      ref: main
      enable_node_build: true
      node_version: "22"
    secrets:
      REPOSITORY_OPERATOR: ${{ secrets.REPOSITORY_OPERATOR }}
      GPG_PRIVATE_KEY: ${{ secrets.GPG_PRIVATE_KEY }}
      GPG_PASSPHRASE: ${{ secrets.GPG_PASSPHRASE }}
```

Set `enable_node_build` to `true` only when the caller has a Node.js build. The
isolated `build` job checks out the triggering commit without credentials,
installs locked dependencies with `npm ci`, then runs `npm run build`. The
release job starts only if the build succeeds. The build job receives no release
secrets and has read-only contents permission.

`node_version` defaults to `lts/*`. Set it to the version used by the
application, such as `20` or `22`. Node.js builds require a tracked
`package-lock.json` and a `build` script in `package.json`. Callers that omit
`enable_node_build` retain the existing release behavior.

## Inputs

| Name | Type | Default | Description |
|---|---|---|---|
| `ref` | string | required | Release branch. `main` publishes stable releases, `stg` publishes beta prereleases, and `dev` publishes alpha prereleases. |
| `enable_node_build` | boolean | `false` | Run `npm ci` and `npm run build` before the release. |
| `node_version` | string | `lts/*` | Node.js version for the optional build. |

## Outputs

| Name | Description |
|---|---|
| `new_release_published` | Whether this run published a new stable release. |
| `new_release_git_tag` | The stable release tag published by this run. |

## Secrets and permissions

`REPOSITORY_OPERATOR` must authenticate as `bedatty-bot` and have repository
write access for release tags and changelog commits. `GPG_PRIVATE_KEY` signs the
stable changelog commit; `GPG_PASSPHRASE` is optional. The caller grants
`contents: write`, `issues: write`, and `pull-requests: write` to the release
job. The optional build job needs only `contents: read`.
