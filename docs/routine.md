# Repository routines

This reusable workflow centralizes repository maintenance for Bedatty
Engineering repositories. It calls the public `LerianStudio/shared-workflows-public`
maintenance workflows directly; it does not copy their implementations.

## What runs

| Routine | Default behavior |
|---|---|
| Stale branches | Delete branches with no commits for 20 days and no open PR. Protects `main`, `master`, `dev`, `stg`, `develop`, `release/*`, `release-candidate`, `hotfix/*`, and `tier-*`. |
| Stale PRs | Add a stale label after 20 inactive days and close 7 days later. |
| Stale issues | Add a stale label after 30 inactive days and close 7 days later. |
| Workflow runs | Delete runs older than 45 days. |

Scheduled runs execute all four routines every Monday at 03:00 UTC. Manual
dispatch can select one routine and defaults to a dry run. Consumers can also
set `dry_run: true` on a reusable call to preview changes. The `routine` input
accepts `all`, `branch-cleanup-stale`, `stale-pr`, `stale-issue`, or
`workflow-runs-cleanup`.

Label synchronization is not included. It requires a reviewed
`.github/labels.yml` in each caller repository, and the initial consumer repos
do not have one. Slack issue cards are also excluded because they require
separate Slack credentials and are unrelated to repository cleanup.

## Caller workflow

Keep event triggers in the consuming repository and call this workflow from
one thin scheduled entrypoint:

```yaml
name: Repository Routines

on:
  schedule:
    - cron: "0 3 * * 1"
  pull_request:
    types: [closed]
  workflow_dispatch:
    inputs:
      routine:
        description: Routine to run
        type: choice
        options: [all, branch-cleanup-stale, stale-pr, stale-issue, workflow-runs-cleanup]
        default: all
      dry_run:
        description: Preview changes without applying them
        type: boolean
        default: true

permissions:
  contents: write
  pull-requests: write
  issues: write
  actions: write

jobs:
  routine:
    if: github.event_name != 'pull_request'
    uses: Bedatty-Engineering/modules-hub/.github/workflows/routine.yml@tier-1
    with:
      routine: ${{ inputs.routine || 'all' }}
      dry_run: ${{ github.event_name == 'workflow_dispatch' && inputs.dry_run || false }}
      is_schedule: ${{ github.event_name == 'schedule' }}
      protected_branches: "main,master,dev,stg,develop,release/*,release-candidate,hotfix/*,tier-*"
    secrets:
      REPOSITORY_OPERATOR: ${{ secrets.REPOSITORY_OPERATOR }}

  resolve-merged-branch:
    if: github.event_name == 'pull_request' && github.event.pull_request.merged == true
    runs-on: ubuntu-latest
    outputs:
      merged_branch: ${{ steps.branch.outputs.name }}
    steps:
      - id: branch
        name: Resolve source branch
        env:
          SOURCE_BRANCH: ${{ github.event.pull_request.head.ref }}
        run: |
          set -euo pipefail
          if [[ -z "$SOURCE_BRANCH" ]]; then
            echo "::error::Merged pull request has no source branch name."
            exit 1
          fi
          echo "name=$SOURCE_BRANCH" >> "$GITHUB_OUTPUT"

  merged-branch:
    needs: resolve-merged-branch
    if: github.event_name == 'pull_request' && github.event.pull_request.merged == true
    permissions:
      contents: write
      pull-requests: read
    uses: LerianStudio/shared-workflows-public/.github/workflows/branch-cleanup.yml@1b8fe635dab7a326509b53e69ba39eb012c469d9
    with:
      merged_branch: ${{ needs.resolve-merged-branch.outputs.merged_branch }}
      dry_run: false
      protected_branches: "main,master,dev,stg,develop,release/*,release-candidate,hotfix/*,tier-*"
```

`REPOSITORY_OPERATOR` must authenticate as `bedatty-bot` and have write access
to the caller repository. The scheduled routine passes it only to the stale
PR and issue jobs so labels and comments use the bot identity. Merged-branch
cleanup runs in a separate job without the bot secret. Branch and workflow-run
cleanup use the scoped `GITHUB_TOKEN` permissions required by the upstream
workflows.

## Inputs

| Input | Type | Default | Purpose |
|---|---|---|---|
| `routine` | string | `all` | Selects all routines or one maintenance group. |
| `dry_run` | boolean | `true` | Previews changes without applying them. Schedules should pass `false`. |
| `is_schedule` | boolean | `false` | Selects the higher API operation limit for scheduled callers. |
| `merged_branch` | string | empty | Deletes a merged PR's source branch when supplied by a trusted caller. |
| `branch_stale_days` | number | `20` | Branch inactivity window. |
| `protected_branches` | string | `main,master,dev,stg,develop,release/*,release-candidate,hotfix/*,tier-*` | Branch patterns excluded from cleanup. |
| `pr_days_before_stale` | number | `20` | PR inactivity window before the stale label. |
| `pr_days_before_close` | number | `7` | Wait after the stale label before closing. |
| `issue_days_before_stale` | number | `30` | Issue inactivity window before the stale label. |
| `issue_days_before_close` | number | `7` | Wait after the stale label before closing. |
| `workflow_runs_retention_days` | number | `45` | Retention window for workflow runs. |

Stale PR and issue comments use the optional `REPOSITORY_OPERATOR` secret. If
it is absent, the upstream jobs fall back to their run token. Branch and run
deletions use `GITHUB_TOKEN`.
