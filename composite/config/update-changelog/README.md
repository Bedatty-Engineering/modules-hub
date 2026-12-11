# Update changelog

Adds a published stable release to the top of a repository's `CHANGELOG.md`.
The action converts both scoped Conventional Commit lines and the standard
`conventional-changelog` release format into categorized entries with emoji
headings, scope labels, pull request links, and contributor credits. When an
entry has a linked commit but no credit, it resolves the GitHub author using the
workflow's existing repository token. It exposes the formatted release body,
adds a linked version and date to `CHANGELOG.md`, and skips a version already
present so reruns do not duplicate entries.

## Inputs

| Input | Required | Description |
| --- | --- | --- |
| `release_tag` | Yes | Published release tag. |
| `release_url` | Yes | HTTPS URL for the release. |
| `release_date` | Yes | Release publication timestamp or date. |
| `release_body` | No | Release notes in Markdown. |
| `github-token` | No | Token for resolving missing contributor credits from linked commits; defaults to empty. |

## Output

| Output | Description |
| --- | --- |
| `changed` | `true` when the action added a release entry; otherwise `false`. |
| `release_notes` | Formatted Markdown for the published GitHub release body. |

The action edits only the workspace file and emits the formatted release body.
The reusable workflow passes its existing `REPOSITORY_OPERATOR` token through
`github-token`; direct callers can omit it, but missing credits cannot be
resolved without a token.
The shared workflow publishes that exact Markdown through the GitHub Releases
API, which preserves literal `@username` credits, then commits the changelog as
`bedatty-bot`. It also drops redundant `Authors`, `Contributors`, and `New
Contributors` sections from the release body because the contributor is already
credited on each change.
