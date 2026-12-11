# Update a repository changelog

Call this reusable workflow when a stable GitHub Release is published. It adds
the release tag, date, link, and published release notes to the top of
`CHANGELOG.md`. Re-running a release event does not add a duplicate entry.
It also replaces the published release body with the same formatted Markdown
used in the changelog, including emoji category headings and per-change
`by @username` credits. It accepts scoped Conventional Commit notes and the
standard `conventional-changelog` output. If a bullet has a linked commit but
no username, the formatter resolves the author with the workflow's existing
repository token. The workflow uses the GitHub Releases API so usernames remain
literal mentions instead of being HTML-escaped. It removes redundant `Authors`,
`Contributors`, and `New Contributors` sections after those credits are
attached to individual changes.

The workflow verifies that `REPOSITORY_OPERATOR` authenticates as
`bedatty-bot` and has repository write access. The commit is authored by the bot
and uses `[skip ci]` to avoid starting another release run.

## Caller

```yaml
name: Update Changelog

on:
  release:
    types: [published]

permissions:
  contents: write

jobs:
  changelog:
    if: github.event.release.prerelease == false
    uses: Bedatty-Engineering/modules-hub/.github/workflows/update-changelog.yml@tier-1
    with:
      release_tag: ${{ github.event.release.tag_name }}
      release_url: ${{ github.event.release.html_url }}
      release_date: ${{ github.event.release.published_at }}
      release_body: ${{ github.event.release.body }}
    secrets:
      REPOSITORY_OPERATOR: ${{ secrets.REPOSITORY_OPERATOR }}
```

Each stable release-producing repository should call this workflow from its
`release` event and include an initial `CHANGELOG.md`; the reusable workflow
creates a heading if the file is missing. Do not add a separate changelog
workflow to a repository that already has this caller in its release workflow.

## Manual recovery

If the release event failed before completing this job, dispatch the caller's
release workflow with its changelog recovery input. The caller passes the tag
and repository token to this reusable workflow; missing URL, date, and notes
are read from the caller repository's published release:

```bash
gh workflow run release.yml \
  --repo Bedatty-Engineering/awsp \
  --ref main \
  --field dry_run=true \
  --field changelog_release_tag=v0.4.0
```

The caller's `REPOSITORY_OPERATOR` secret must be configured for Actions. This
path does not create or republish a release.
