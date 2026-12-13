import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readYaml(relativePath) {
  return load(readFileSync(path.join(repositoryRoot, relativePath), "utf8"), { filename: relativePath });
}

test("repository routine exposes documented maintenance inputs and bot secret", () => {
  const workflow = readYaml(".github/workflows/routine.yml");
  const contract = workflow.on.workflow_call;

  assert.match(workflow.name, /\[Reusable\]$/);
  assert.equal(contract.inputs.routine.default, "all");
  assert.equal(contract.inputs.dry_run.type, "boolean");
  assert.equal(contract.inputs.dry_run.default, true);
  assert.equal(contract.inputs.branch_stale_days.default, 20);
  assert.equal(contract.inputs.pr_days_before_stale.default, 20);
  assert.equal(contract.inputs.issue_days_before_stale.default, 30);
  assert.equal(contract.inputs.workflow_runs_retention_days.default, 45);
  assert.equal(contract.inputs.labels_sync_skip_delete.default, true);
  assert.equal(contract.inputs.is_schedule.default, false);
  assert.equal(contract.inputs.repository_description.type, "string");
  assert.equal(contract.inputs.repository_description.default, "");
  assert.equal(contract.secrets.REPOSITORY_OPERATOR.required, true);
  assert.ok(existsSync(path.join(repositoryRoot, "docs/routine.md")));
  assert.ok(existsSync(path.join(repositoryRoot, ".github/labels.yml")));
});

test("routine verifies the bot operator before any mutation and never falls back to GITHUB_TOKEN", () => {
  const workflow = readYaml(".github/workflows/routine.yml");
  const verify = workflow.jobs["verify-repository-operator"];
  const verifyStep = verify.steps[0];
  const mutationJobs = [
    "merged-branch",
    "stale-branches",
    "stale-prs",
    "stale-issues",
    "labels-sync",
    "repository-description",
    "workflow-runs",
  ];

  assert.equal(verifyStep.env.GH_TOKEN, "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(verifyStep.env.EXPECTED_LOGIN, "bedatty-bot");
  assert.match(verifyStep.run, /if \[\[ -z "\$GH_TOKEN" \]\]/);
  assert.match(verifyStep.run, /gh api user --jq '\.login'/);
  assert.match(verifyStep.run, /REPOSITORY_OPERATOR must authenticate as/);
  for (const jobName of mutationJobs) {
    const needs = workflow.jobs[jobName].needs;
    assert.ok((Array.isArray(needs) ? needs : [needs]).includes("verify-repository-operator"), `${jobName} must wait for bot verification`);
    if (!new Set(["stale-prs", "stale-issues"]).has(jobName)) {
      assert.ok(Object.values(workflow.jobs[jobName].permissions ?? {}).every((permission) => permission !== "write"), `${jobName} must not grant write access to GITHUB_TOKEN`);
    }
  }
  assert.doesNotMatch(JSON.stringify(workflow.jobs), /secrets\.REPOSITORY_OPERATOR\s*\|\|\s*github\.token/);
  assert.doesNotMatch(JSON.stringify(workflow.jobs), /github-token:\s*\$\{\{\s*github\.token\s*\}\}/);
});

test("routine routes all write operations through explicit bot-token inputs", () => {
  const workflow = readYaml(".github/workflows/routine.yml");
  const branchCleanupPattern = /shared-workflows-public\/src\/config\/branch-cleanup@[a-f0-9]{40}$/;
  const workflowRunsPattern = /shared-workflows-public\/src\/config\/workflow-runs-cleanup@[a-f0-9]{40}$/;
  const mergedBranch = workflow.jobs["merged-branch"].steps[0];
  const staleBranches = workflow.jobs["stale-branches"].steps[0];

  assert.match(mergedBranch.uses, branchCleanupPattern);
  assert.equal(mergedBranch.with["github-token"], "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(mergedBranch.with["merged-branch"], "${{ inputs.merged_branch }}");
  assert.match(staleBranches.uses, branchCleanupPattern);
  assert.equal(staleBranches.with["github-token"], "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(staleBranches.with["stale-days"], "${{ inputs.branch_stale_days }}");
  assert.deepEqual(workflow.jobs["stale-branches"].permissions, {
    contents: "read",
    "pull-requests": "read",
  });
  assert.match(workflow.jobs["stale-prs"].uses, /shared-workflows-public\/\.github\/workflows\/stale-pr\.yml@[a-f0-9]{40}$/);
  assert.equal(workflow.jobs["stale-prs"].secrets.MANAGE_TOKEN, "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(workflow.jobs["stale-prs"].permissions["pull-requests"], "write");
  assert.match(workflow.jobs["stale-issues"].uses, /shared-workflows-public\/\.github\/workflows\/stale-issue\.yml@[a-f0-9]{40}$/);
  assert.equal(workflow.jobs["stale-issues"].secrets.MANAGE_TOKEN, "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(workflow.jobs["stale-issues"].permissions.issues, "write");
  const workflowRuns = workflow.jobs["workflow-runs"].steps[0];
  assert.match(workflowRuns.uses, workflowRunsPattern);
  assert.equal(workflowRuns.with["github-token"], "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(workflowRuns.with["retention-days"], "${{ inputs.workflow_runs_retention_days }}");
  assert.match(workflow.jobs["labels-sync"].steps[0].uses, /shared-workflows-public\/src\/config\/labels-sync@[a-f0-9]{40}$/);
  assert.equal(workflow.jobs["labels-sync"].steps[0].with["github-token"], "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(workflow.jobs["labels-sync"].steps[0].with.config, ".github/labels.yml");
  assert.equal(workflow.jobs["labels-sync"].steps[0].with["skip-delete"], "${{ inputs.labels_sync_skip_delete }}");
  assert.equal(workflow.jobs["labels-sync"].permissions.issues, "read");
  assert.match(workflow.jobs["labels-sync"].if, /inputs\.routine == 'labels-sync'/);
  assert.equal(workflow.jobs["repository-description"].if, "inputs.repository_description != ''");
  assert.equal(workflow.jobs["repository-description"].permissions.contents, "read");
  const descriptionSteps = workflow.jobs["repository-description"].steps;
  assert.equal(descriptionSteps[0].env.GH_TOKEN, "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(descriptionSteps[0].env.REPOSITORY_DESCRIPTION, "${{ inputs.repository_description }}");
  assert.match(descriptionSteps[0].run, /gh api user --jq '\.login'/);
  assert.match(descriptionSteps[0].run, /bedatty-bot/);
  assert.match(descriptionSteps[0].run, /350/);
  assert.match(descriptionSteps[0].run, /gh api --method PATCH/);
  assert.match(descriptionSteps[0].run, /already matches/);
  assert.doesNotMatch(JSON.stringify(workflow), /issue-card/);
  assert.equal(workflow.jobs["merged-branch"].if, "inputs.merged_branch != ''");
  assert.match(workflow.jobs["stale-branches"].if, /inputs\.merged_branch == ''/);
  assert.doesNotMatch(JSON.stringify(workflow.jobs), /github\.event_name/);
});

test("backmerge uses the public composite and authenticates as bedatty-bot", () => {
  const workflow = readYaml(".github/workflows/backmerge.yml");
  const contract = workflow.on.workflow_call;
  const flow = workflow.jobs.backmerge.steps.find((step) => step.name === "Check supported branch flow");
  const sync = workflow.jobs.backmerge.steps.find((step) => step.name === "Backmerge main into dev");

  assert.equal(contract.inputs, undefined);
  assert.equal(contract.secrets.REPOSITORY_OPERATOR.required, true);
  assert.match(flow.run, /No dev branch; skipping backmerge/);
  assert.match(sync.uses, /shared-workflows-public\/src\/config\/backmerge-sync@[a-f0-9]{40}$/);
  assert.equal(sync.with["github-token"], "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(sync.with["source-branch"], "main");
  assert.equal(sync.with["target-branch"], "dev");
  assert.equal(sync.with["git-user-name"], "bedatty-bot");
  assert.equal(workflow.jobs.backmerge.steps[2].with.token, "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.ok(existsSync(path.join(repositoryRoot, "docs/backmerge.md")));

  const release = readYaml(".github/workflows/self-release.yml");
  assert.equal(release.jobs["backmerge-stable-to-dev"].with, undefined);
  assert.match(release.jobs["backmerge-stable-to-dev"].if, /new_release_published == 'true'/);
});

test("stable release changelog workflow repairs empty release notes and existing entries", () => {
  const workflow = readYaml(".github/workflows/update-changelog.yml");
  const contract = workflow.on.workflow_call;
  const action = readYaml("composite/config/update-changelog/action.yml");

  assert.equal(contract.inputs.release_tag.required, true);
  assert.equal(contract.inputs.release_url.required, false);
  assert.equal(contract.inputs.release_date.required, false);
  assert.equal(contract.inputs.release_body.required, false);
  assert.equal(contract.secrets.REPOSITORY_OPERATOR.required, true);
  const resolveRelease = workflow.jobs.update.steps.find((step) => step.name === "Resolve release details when omitted");
  assert.match(resolveRelease.run, /releases\/generate-notes/);
  assert.match(workflow.jobs.update.steps[0].uses, /^actions\/checkout@/);
  assert.match(workflow.jobs.update.steps.find((step) => step.name === "Generate changelog entry").uses, /modules-hub\/composite\/config\/update-changelog@v1$/);
  assert.equal(action.outputs.changed.value, "${{ steps.generate.outputs.changed }}");
  assert.match(action.runs.steps[0].run, /already up to date in CHANGELOG\.md/);
  assert.match(action.runs.steps[0].run, /Updated release .* in CHANGELOG\.md/);
  assert.match(action.runs.steps[0].run, /✨ Features/);
  assert.match(action.runs.steps[0].run, /new contributors/);
  assert.ok(existsSync(path.join(repositoryRoot, "composite/config/update-changelog/README.md")));
});

test("repository auto-approval requires successful checks and an allowlisted author", () => {
  const workflow = readYaml(".github/workflows/auto-approve.yml");
  const contract = workflow.on.workflow_call;

  assert.match(workflow.name, /\[Reusable\]$/);
  assert.equal(contract.secrets.REPOSITORY_OPERATOR.required, false);
  assert.match(workflow.jobs.approve.if, /workflow_run\.conclusion == 'success'/);
  const script = workflow.jobs.approve.steps.map((step) => step.run || "").join("\n");
  assert.match(script, /PR_AUTO_APPROVE_USERS/);
  assert.match(script, /All checks passed for this commit and the PR author is allowlisted\./);
  assert.match(workflow.jobs.approve.steps.find((step) => step.name === "Submit approval as bedatty-bot").env.GH_TOKEN, /secrets\.REPOSITORY_OPERATOR/);
  assert.ok(existsSync(path.join(repositoryRoot, "docs/auto-approve.md")));
});

test("self maintenance and auto-approval callers keep triggers outside reusable workflows", () => {
  const routine = readYaml(".github/workflows/self-routine.yml");
  const approval = readYaml(".github/workflows/self-pr-auto-approve.yml");
  const selfValidation = readYaml(".github/workflows/self-validate.yml");
  const commitlintConfig = readFileSync(path.join(repositoryRoot, "commitlint.config.js"), "utf8");

  assert.ok(routine.on.schedule);
  assert.deepEqual(routine.on.push.paths, [".github/labels.yml"]);
  assert.deepEqual(routine.on.pull_request.types, ["closed"]);
  assert.ok(routine.on.workflow_dispatch);
  assert.equal(routine.on.workflow_dispatch.inputs.dry_run.default, true);
  assert.match(routine.jobs.routine.uses, /^\.\/\.github\/workflows\/routine\.yml$/);
  assert.equal(routine.jobs.routine.if, "github.event_name != 'pull_request'");
  assert.equal(routine.jobs["merged-branch"].if, "github.event_name == 'pull_request' && github.event.pull_request.merged == true");
  assert.match(routine.jobs["merged-branch"].uses, /^\.\/\.github\/workflows\/routine\.yml$/);
  assert.equal(routine.jobs["merged-branch"].with.merged_branch, "${{ github.event.pull_request.head.ref }}");
  assert.equal(routine.jobs["merged-branch"].with.dry_run, false);
  assert.equal(routine.jobs["merged-branch"].secrets.REPOSITORY_OPERATOR, "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(existsSync(path.join(repositoryRoot, ".github/workflows/self-merged-branch-cleanup.yml")), false);
  assert.equal(routine.jobs.routine.with.is_schedule, "${{ github.event_name == 'schedule' }}");
  assert.match(routine.jobs.routine.with.routine, /'labels-sync'/);
  assert.ok(approval.on.workflow_run);
  assert.match(approval.jobs.approve.uses, /^\.\/\.github\/workflows\/auto-approve\.yml$/);
  assert.match(commitlintConfig, /"backmerge"/);
  assert.match(selfValidation.jobs.base.with.pr_title_scopes, /backmerge/);
});
