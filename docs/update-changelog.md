# Update a repository changelog

Call this reusable workflow when a stable GitHub Release is published. It adds
the release tag, date, link, and published release notes to the top of
`CHANGELOG.md`. Re-running a release event does not add a duplicate entry.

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

Each repository should include an initial `CHANGELOG.md`; the reusable workflow
creates a heading if the file is missing.
