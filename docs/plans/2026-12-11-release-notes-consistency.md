# Release Notes Consistency Implementation Plan

> **For implementers:** Use ring-default:dispatching-workflows to execute phases sequentially, elaborating each phase against the repository state created by the previous phase.

**Goal:** Make every stable release published by a Bedatty Engineering repository using `modules-hub` show the same emoji categories, scoped PR-linked bullets, and single-line `by @username` credits as its `CHANGELOG.md`.

**Architecture:** `modules-hub` remains the single formatter and updater. The shared workflow writes release bodies through the GitHub REST API so literal `@` credits are preserved. Consumer repositories use one stable-release caller; only repositories missing the formatter or platform integration receive local workflow/code changes. Previously published stable releases are backfilled after the central formatter is corrected.

**Tech Stack:** GitHub Actions reusable workflows and composite actions, Node contract tests, Go CLI, PowerShell.

## Phase Overview

| Phase | Milestone | Epics | Status |
|-------|-----------|-------|--------|
| 1 | Shared formatter preserves literal credits and emits consistent release bodies | 1.1 | Detailed |
| 2 | Release-producing consumers use the formatter once; ctx gains Windows PowerShell integration | 2.1 | Epic-level |
| 3 | Existing stable release bodies match their changelogs across all consumers | 3.1 | Epic-level |

## Consumer inventory

The organization scan found these direct `modules-hub` workflow consumers:

- Stable release producers: `awsp`, `ghp`, `context-manger`, `profile`,
  `counting-days`, `ieq-va`, `wsl-ssh-setup`, `amatoken`, and `modules-hub`.
- Validation or routine consumers without release publication: `.github`,
  `dotfiles`, `in-cash-out`, `infra-cloudflare`, and `pcmup`.

The release-note format applies to stable release producers. Other repositories
continue using their existing validation and routine callers; they have no
release body or `CHANGELOG.md` release entry to normalize.

---

## Phase 1: Shared release formatter

### Epic 1.1: Preserve exact release-note formatting

**Goal:** Stable release bodies and changelogs use the same formatter output, with emoji categories, scoped pull request links, visible raw `@username` credits, and no duplicate sections.
**Scope:** release-note generation and normalization in `release.config.js`, `composite/config/update-changelog`, `.github/workflows/update-changelog.yml`, contract tests, and caller documentation.
**Dependencies:** none
**Done when:** the reusable workflow normalizes both supported release-note inputs, updates the release body through REST without escaping `@`, keeps changelog updates idempotent, and contract tests cover credits and duplicate removal.
**Status:** In progress

#### Task 1.1.1: Normalize raw credits and redundant contributor sections

- [x] Generate literal `@username` credits in semantic-release notes.
- [x] Normalize legacy `&#64;` credits and strip `Authors`, `Contributors`, and `New Contributors` blocks.
- [x] Publish formatted release Markdown through GitHub REST PATCH.
- [x] Fix clean-install ESM imports in the utility workflow contract test.
- [ ] Promote the central workflow change through stable release and tiers.

**Context:** The existing workflow used `gh release edit --notes-file`, and semantic-release generated escaped `&#64;` credits. Release bodies also retained redundant contributor sections.

**Implementation vision:** Emit raw mentions from semantic-release; normalize both raw and escaped mentions in the shared action; strip contributor summary sections; resolve the release ID by tag using `gh api`; build a JSON payload with `jq --rawfile`; and PATCH the release by ID. Keep the bot token, release tag, permissions, stable-only behavior, and idempotency.

**Files:**
- Modify: `.github/workflows/update-changelog.yml`
- Modify: `release.config.js`
- Modify: `commitlint.config.js`
- Modify: `.github/workflows/self-validate.yml`
- Modify: `tests/release-workflow.test.js`
- Modify: `composite/config/update-changelog/README.md`

**Verification:** `npm ci && npm test` passes; `actionlint .github/workflows/*.yml` passes; the workflow contains a REST PATCH using a JSON payload file and has no `gh release edit` invocation.

CI uses a clean `npm ci`, which exposed one remaining default import of `js-yaml` in `tests/utility-release-workflow.test.js`. That test now uses the package's named `load` export, matching the other contract tests.

**Done when:** literal `by @username` reaches GitHub without HTML entity escaping, redundant contributor sections are absent, and contract tests prevent regression.

#### Task 1.1.2: Normalize standard conventional-changelog output

- [ ] Map standard headings such as `Bug Fixes` to the shared emoji categories.
- [ ] Resolve a missing contributor credit from the linked commit using the existing bot token.
- [ ] Collapse repeated scope/subject bullets and keep their distinct contributor credits once.
- [ ] Preserve the compare URL from an existing linked version heading.
- [x] Backfill the current `amatoken` stable release using the exact generated format.

**Context:** `amatoken` uses the standard `conventional-changelog` preset. Its stable release body reached `update-changelog.yml` with headings and linked commits, but no inline `by @username` text, so the existing parser left the body unformatted and repeated a PR merge commit.

**Implementation:** Extend the existing composite parser rather than adding a new input or secret. Pass the already-required `REPOSITORY_OPERATOR` to the formatter step, cache commit-author lookups within one run, preserve the current REST PATCH path, and leave the bot's changelog commit behavior unchanged.

**Verification:** Run the focused formatter fixture in the Node contract suite and the existing `npm test` suite; run `actionlint` and `git diff --check`.
