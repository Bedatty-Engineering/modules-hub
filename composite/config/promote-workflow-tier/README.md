# Promote workflow tier [composite]

Creates or advances a `tier-0`, `tier-1`, or `tier-2` branch to a stable release tree. Internal workflow-to-composite references are rewritten to the same tier so the workflow and the composites it uses advance together.

## Usage

```yaml
- name: Promote canary tier
  uses: Bedatty-Engineering/modules-hub/composite/config/promote-workflow-tier@v1
  with:
    tag: v1.2.3
    tier: tier-0
    github-token: ${{ secrets.REPOSITORY_OPERATOR }}
    gpg-private-key: ${{ secrets.GPG_PRIVATE_KEY }}
    gpg-passphrase: ${{ secrets.GPG_PASSPHRASE }}
```

The action accepts only a published stable release reachable from `main`, refuses pull request events, signs each commit, and pushes it as `bedatty-bot`. It uses an isolated temporary Git repository and does not execute code from the release tree. Existing branches advance from their previous tip; the action never force-pushes. It skips duplicate promotions and refuses an older release unless `allow-rollback` is enabled.

## Inputs

| Name | Required | Description |
| --- | --- | --- |
| `tag` | yes | Stable semantic-version tag to promote. |
| `tier` | yes | Destination branch: `tier-0`, `tier-1`, or `tier-2`. |
| `dry-run` | no | Preview changes without signing or pushing. Defaults to `false`. |
| `allow-rollback` | no | Permit moving a tier to an older stable release. Defaults to `false`. |
| `github-token` | yes | `bedatty-bot` token with `contents: write`. |
| `gpg-private-key` | yes | Armored signing key for the bot. |
| `gpg-passphrase` | no | Passphrase for the signing key, if needed. |

## Outputs

| Name | Description |
| --- | --- |
| `promoted` | `true` when a tier commit was pushed. |
| `commit-sha` | Pushed commit SHA; empty for previews and no-op runs. |

The reusable workflow resolves the tag and confirms it is a stable release reachable from `main` before calling this action. The promotion branches require signed commits and reject deletion and non-fast-forward updates.
