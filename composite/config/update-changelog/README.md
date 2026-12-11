# Update changelog

Adds a published stable release to the top of a repository's `CHANGELOG.md`.
The action converts GitHub-generated Conventional Commit notes into categorized
entries with emoji headings, scope labels, pull request links, and contributor
credits. It exposes the formatted release body, adds a linked version and date
to `CHANGELOG.md`, and skips a version already present so reruns do not
duplicate entries.

## Inputs

| Input | Required | Description |
| --- | --- | --- |
| `release_tag` | Yes | Published release tag. |
| `release_url` | Yes | HTTPS URL for the release. |
| `release_date` | Yes | Release publication timestamp or date. |
| `release_body` | No | Release notes in Markdown. |

## Output

| Output | Description |
| --- | --- |
| `changed` | `true` when the action added a release entry; otherwise `false`. |
| `release_notes` | Formatted Markdown for the published GitHub release body. |

The action edits only the workspace file and emits the formatted release body.
The shared workflow publishes that exact Markdown through the GitHub Releases
API, which preserves literal `@username` credits, then commits the changelog as
`bedatty-bot`. It also drops redundant `Authors`, `Contributors`, and `New
Contributors` sections from the release body because the contributor is already
credited on each change.
