# Workflow release tiers

`modules-hub` publishes stable semantic versions for consumers that want a predictable, broadly adopted workflow set. It also maintains three moving branches for teams that want to adopt workflow changes at different speeds:

| Ref | Intended use | Promotion |
| --- | --- | --- |
| `tier-0` | Early validation and canary consumers | Automatically after a new stable release on `main` |
| `tier-1` | General use after canary evaluation | Requires approval in the `tier-1` GitHub environment |
| `tier-2` | Most conservative adoption | Requires approval in the `tier-2` GitHub environment |

Tier branches contain a snapshot of the stable release. Internal references from workflows and composites to this repository's composites are rewritten to the matching tier branch. This keeps each tier's workflow and implementation changes together. External repositories can choose an adoption speed per reusable workflow:

```yaml
jobs:
  validate:
    uses: Bedatty-Engineering/modules-hub/.github/workflows/validate.yml@tier-1
```

Use a stable semver tag such as `@v1` when you prefer a fixed release channel. `tier-*` refs move forward as approved promotions occur.

## Promotion behavior

The release entrypoint starts promotion only when the `main` release workflow publishes a new stable tag. Development releases do not promote tiers. Promotion validates that the tag is stable and reachable from `main`, then creates signed commits as `bedatty-bot`. It never force-pushes, ignores a duplicate tag, and rejects stale tags unless an operator explicitly enables rollback.

Run **Actions → Promote workflow tiers** to preview or manually promote a stable tag. Preview is the default. A real run writes to the tier branches and waits for the configured environment approvals at `tier-1` and `tier-2`.

## Repository setup

- Configure `REPOSITORY_OPERATOR`, `GPG_PRIVATE_KEY`, and optional `GPG_PASSPHRASE` for `bedatty-bot`.
- Require the `be-admin` team to approve deployments to GitHub environments `tier-1` and `tier-2`; enable prevention of self-review.
- Protect `tier-*` branches from deletion and non-fast-forward updates, and require signed commits. Keep direct signed pushes available to the promotion bot.
- Leave `tier-0` without an approval gate so it can serve as the canary channel.
