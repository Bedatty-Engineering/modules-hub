# Update changelog

Adds a published stable release to the top of a repository's `CHANGELOG.md`.
The action preserves the release notes, adds a linked version and date, and
skips a version already present so reruns do not duplicate entries.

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

The action edits only the workspace file. A workflow should commit and push the
change with its configured repository identity.
