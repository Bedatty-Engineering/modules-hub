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
| Label sync | Create and update labels from `.github/labels.yml`, preserving labels not in that file. |
| Workflow runs | Delete runs older than 45 days. |

Scheduled runs execute all five routines every Monday at 03:00 UTC. Manual
dispatch can select one routine and defaults to a dry run. Consumers can also
set `dry_run: true` on a reusable call to preview changes. The `routine` input
accepts `all`, `branch-cleanup-stale`, `stale-pr`, `stale-issue`,
`labels-sync`, or `workflow-runs-cleanup`. A push that changes
`.github/labels.yml` runs only label synchronization.

Each caller must maintain a reviewed `.github/labels.yml`. The sync preserves
repository-specific labels absent from that file. Slack issue cards are excluded
because they require separate Slack credentials and are unrelated to repository
maintenance.

Callers may also set `repository_description` to keep the repository's GitHub
description aligned with its README. The workflow skips the API update when the
description already matches and rejects values longer than GitHub's 350-character
limit. This input requires `REPOSITORY_OPERATOR` authenticated as `bedatty-bot`.

## Caller workflow

Keep event triggers in the consuming repository and call this workflow from
separate scheduled and pull request entrypoints:

```yaml
name: Repository Routines

on:
  schedule:
    - cron: "0 3 * * 1"
  workflow_dispatch:
    inputs:
      routine:
        description: Routine to run
        type: choice
        options: [all, branch-cleanup-stale, stale-pr, stale-issue, labels-sync, workflow-runs-cleanup]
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
    uses: Bedatty-Engineering/modules-hub/.github/workflows/routine.yml@tier-1
    with:
      routine: ${{ github.event_name == 'push' && 'labels-sync' || inputs.routine || 'all' }}
      dry_run: ${{ github.event_name == 'workflow_dispatch' && inputs.dry_run || false }}
      is_schedule: ${{ github.event_name == 'schedule' }}
      repository_description: "A concise repository description maintained with the shared routine."
      protected_branches: "main,master,dev,stg,develop,release/*,release-candidate,hotfix/*,tier-*"
    secrets:
      REPOSITORY_OPERATOR: ${{ secrets.REPOSITORY_OPERATOR }}
```

Merged branch cleanup uses a separate, single-job entrypoint so a skipped
scheduled job cannot suppress it:

```yaml
name: Merged Branch Cleanup

on:
  pull_request:
    types: [closed]

permissions:
  contents: write
  pull-requests: read

jobs:
  cleanup:
    if: github.event.pull_request.merged == true
    runs-on: ${{ vars.GENERAL_RUNNERS || vars.FALLBACK_RUNNERS || 'ubuntu-latest' }}
    steps:
      - name: Delete merged branch
        uses: LerianStudio/shared-workflows-public/src/config/branch-cleanup@<pinned-sha>
        with:
          github-token: ${{ github.token }}
          merged-branch: ${{ github.event.pull_request.head.ref }}
          dry-run: "false"
          protected-branches: "main,master,dev,stg,develop,release/*,release-candidate,hotfix/*,tier-*"
```

`REPOSITORY_OPERATOR` must authenticate as `bedatty-bot` and have write access
to the caller repository. The scheduled routine passes it only to the stale
PR and issue jobs so labels and comments use the bot identity. Merged-branch
cleanup runs in a separate job without the bot secret and calls the shared
branch-cleanup composite. Branch and workflow-run cleanup use the scoped
`GITHUB_TOKEN` permissions required by the upstream workflows.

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
| `repository_description` | string | empty | Desired GitHub repository description. Empty skips the update; non-empty values are checked and applied as `bedatty-bot`. |

Label synchronization and stale PR/issue activity use the optional
`REPOSITORY_OPERATOR` secret when configured so automated changes are authored
by `bedatty-bot`. If absent, they fall back to the run token. Branch and run
deletions use `GITHUB_TOKEN`.
