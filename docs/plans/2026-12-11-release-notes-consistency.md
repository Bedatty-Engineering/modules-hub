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

**Goal:** Stable release bodies and changelogs use the same formatter output, with visible raw `@username` credits and no duplicate sections.
**Scope:** `composite/config/update-changelog`, `.github/workflows/update-changelog.yml`, contract tests, and caller documentation.
**Dependencies:** none
**Done when:** the reusable workflow updates the release body through REST without escaping `@`, keeps changelog updates idempotent, and contract tests cover the API update path and literal credit format.
**Status:** In progress

#### Task 1.1.1: Update the release body through GitHub REST

- [ ] Done

**Context:** `.github/workflows/update-changelog.yml` currently passes formatted notes to `gh release edit --notes-file`; existing releases created by that path contain `&#64;` instead of literal `@` in the API body. The formatter already produces a shared `release_notes` output and inserts stable entries into `CHANGELOG.md`.

**Implementation vision:** Resolve the release ID by tag using `gh api`, write a JSON payload with `jq --rawfile` from the formatter output, then `PATCH` the release by ID with that payload. Keep the existing bot token, release tag and permissions. Extend contract coverage for REST PATCH, avoid `gh release edit`, and retain the formatter's current stable-only changelog/idempotency behavior.

**Files:**
- Modify: `.github/workflows/update-changelog.yml`
- Modify: `tests/release-workflow.test.js`
- Modify: `composite/config/update-changelog/README.md`

**Verification:** `npm test` passes; `actionlint .github/workflows/update-changelog.yml` passes; the workflow contains a REST PATCH using a JSON payload file and has no `gh release edit` invocation.

CI uses a clean `npm ci`, which exposed one remaining default import of `js-yaml` in `tests/utility-release-workflow.test.js`. That test now uses the package's named `load` export, matching the other contract tests.

**Done when:** literal `by @username` reaches GitHub without HTML entity escaping, and contract tests prevent regression.
