# Branch backmerge

`backmerge.yml` synchronizes one branch into another using the public
`shared-workflows-public` backmerge composite. It uses `bedatty-bot` for pushes
and pull requests, and verifies the configured token identity and repository
write access before making changes.

## Reusable caller

```yaml
jobs:
  backmerge:
    uses: Bedatty-Engineering/modules-hub/.github/workflows/backmerge.yml@tier-1
    with:
      source_branch: main
      target_branch: dev
      mode: direct-with-pr-fallback
      pr_labels: backmerge
    secrets:
      REPOSITORY_OPERATOR: ${{ secrets.REPOSITORY_OPERATOR }}
```

`mode` may be `direct`, `pr`, or `direct-with-pr-fallback`. The latter attempts
a direct merge and push, then opens or reuses a pull request if the push cannot
be completed. The label is optional and must already exist in the repository.

The `modules-hub` stable release entrypoint automatically backmerges `main` to
`dev` after a new stable release. Other repositories can create a thin
`workflow_dispatch` caller and choose the source and target branches explicitly.
Their branches differ, so this reusable workflow does not guess a branch pair.
