# Branch backmerge

`backmerge.yml` synchronizes the stable `main` branch into `dev` as
`bedatty-bot`. It verifies the bot token and repository permission before
running. The workflow checks that `dev` exists and skips cleanly when a
repository has no supported `main → dev` flow. It does not backmerge through
`stg` or accept arbitrary source and target branches.

The `modules-hub` stable release entrypoint runs this after publishing a new
stable release. Other repositories can add a thin `workflow_dispatch` caller
when maintainers need to request the same fixed `main → dev` sync.

If a direct push conflicts or is rejected, the workflow opens or reuses a
pull request through the public `shared-workflows-public` backmerge composite.
It applies the `backmerge` label when that label exists in the caller repository.
