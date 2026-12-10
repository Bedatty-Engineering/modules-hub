# Repository Standards Implementation Plan

> **For implementers:** Use ring-default:dispatching-workflows (rolling-phase: elaborate
> the current phase against the real code, run it as a reviewed multi-agent
> workflow, then elaborate the next phase — repeat), or ring-dev-team:running-dev-cycle
> for the full subagent-orchestrated workflow.
> This document is the living source of truth — task elaboration for later
> phases is written back into it during execution.

**Goal:** Standardize Bedatty-Engineering repository metadata, documentation, and reusable maintenance workflows across the selected repositories.

**Architecture:** Extend the existing `modules-hub` repository routine with an optional, idempotent repository-description update authenticated as `bedatty-bot`; keep labels declarative in each consumer's `.github/labels.yml`. After the central capability is merged and promoted, use thin consumer workflows pinned to a tier and update repository metadata and documentation in scoped PRs.

**Tech Stack:** GitHub Actions reusable workflows, GitHub CLI/API, YAML, Markdown, existing Node contract tests in `modules-hub`.

## Phase Overview

| Phase | Milestone | Epics | Status |
|-------|-----------|-------|--------|
| 1 | The central routine can safely maintain a repository description and labels | 1.1 | Detailed |
| 2 | Organization descriptions, labels, and tier-pinned maintenance callers are aligned | 2.1, 2.2 | Epic-level |
| 3 | Selected repositories follow the README and AGENTS.md standard | 3.1 | Epic-level |

---

## Phase 1 — Central workflow

### Epic 1.1: Add repository description management to the routine

**Goal:** A reusable `modules-hub` routine can update a caller repository's description through the `REPOSITORY_OPERATOR` bot token while preserving the existing label-sync and maintenance behavior.
**Scope:** `.github/workflows/routine.yml`, `docs/routine.md`, `tests/routine-workflow.test.js`, and this plan.
**Dependencies:** none
**Done when:** The workflow accepts an optional description, skips the update when it is empty, validates the description length and bot identity before writing, and updates idempotently through the GitHub API; contract tests and workflow lint pass; documentation describes the input and token requirement; the PR is merged and the capability is available on the intended tier ref.
**Status:** Doing

#### Task 1.1.1: Extend workflow contract

Add an optional string input for the desired repository description. Add an isolated job that runs only for a non-empty value, uses `REPOSITORY_OPERATOR`, confirms that the token authenticates as `bedatty-bot`, rejects descriptions beyond GitHub's 350-character limit, and applies the description with the GitHub API. Keep the job least-privileged and avoid exposing the secret in command arguments or logs.

#### Task 1.1.2: Cover behavior and document callers

Extend `tests/routine-workflow.test.js` to assert the input contract, conditional job, bot check, and update request. Update `docs/routine.md` with the optional input and a tier-pinned caller example. Preserve all existing routine defaults and label behavior.

#### Task 1.1.3: Validate and deliver the central change

Run the modules-hub Node contract suite and the workflow/YAML linters required by its repository instructions. Review the diff, create a PR against the repository's detected base, and merge after required checks and approvals. Promote the merged stable release through the required tier gates before consumer adoption.

## Phase 2 — Organization metadata and maintenance callers

### Epic 2.1: Align repository descriptions and labels

**Goal:** Every active organization repository has a concise description and the agreed baseline labels, while repository-specific labels are preserved.
**Scope:** Organization repository settings and per-repository `.github/labels.yml` files.
**Dependencies:** Phase 1
**Done when:** Missing descriptions are added, existing descriptions are trimmed or clarified only where needed, baseline labels are synchronized with deletion disabled, and the resulting metadata is verified through the GitHub API.
**Status:** Pending

### Epic 2.2: Adopt tier-pinned maintenance workflows

**Goal:** The selected repositories run the shared maintenance routines from `modules-hub` through an approved tier ref.
**Scope:** `.github/workflows/self-routine.yml` and related existing routine callers in the selected repositories.
**Dependencies:** Epic 2.1
**Done when:** Each caller is thin, its schedule/manual/config-change triggers are appropriate, repository-specific descriptions are passed declaratively where configured, and the GitHub Actions runs complete successfully.
**Status:** Pending

## Phase 3 — Repository documentation

### Epic 3.1: Standardize README.md and AGENTS.md

**Goal:** Each selected repository has a useful, repository-specific README and agent instructions that follow the agreed documentation standard.
**Scope:** Root `README.md` and `AGENTS.md` files in the selected repositories, with diagrams where they clarify architecture or usage.
**Dependencies:** Phase 2
**Done when:** READMEs explain purpose, current capabilities, install/build/use, and development; Mermaid diagrams use clear labels and emojis where suitable; AGENTS.md states the project's constraints and the shared README rules; existing repository guidance is preserved and accurate.
**Status:** Pending
