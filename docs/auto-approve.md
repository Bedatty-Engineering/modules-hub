# Pull request auto-approval

This reusable workflow approves an open pull request as `bedatty-bot` after all
reported checks pass for the current commit. The PR author's login must appear
in the caller organization's or repository's `PR_AUTO_APPROVE_USERS` variable.
Draft PRs, bot-authored PRs, failed checks, changed commits, and authors outside
the allowlist are skipped.

## Use a trusted workflow run

Call the reusable workflow from a separate `workflow_run` entrypoint. This
keeps the bot token out of the pull request validation run and avoids checking
out or executing PR code in the approval workflow.

```yaml
name: PR auto-approval

on:
  workflow_run:
    workflows: [PR Validation]
    types: [completed]

permissions:
  actions: read
  checks: read
  contents: read
  pull-requests: read

jobs:
  approve:
    if: github.event.workflow_run.event == 'pull_request' && github.event.workflow_run.conclusion == 'success'
    uses: Bedatty-Engineering/modules-hub/.github/workflows/auto-approve.yml@tier-1
    with:
      target_branch: main
      validation_workflow_name: PR Validation
    secrets:
      REPOSITORY_OPERATOR: ${{ secrets.REPOSITORY_OPERATOR }}
```

The called workflow matches the completed run's head commit to an open PR,
checks the target branch and author, then waits for pending checks. It verifies
the head commit again immediately before posting the review.

## Inputs and secrets

| Input | Type | Default | Purpose |
|---|---|---|---|
| `target_branch` | string | `main` | Only approve pull requests targeting this branch. |
| `validation_workflow_name` | string | empty | Expected workflow name when called from `workflow_run`. |
| `REPOSITORY_OPERATOR` | secret | optional | Token authenticated as `bedatty-bot`, with permission to submit reviews. |

The caller's `GITHUB_TOKEN` needs read access to checks and pull requests. The
bot token is used only to submit the review. Without it, the workflow reports
that approval was skipped.
