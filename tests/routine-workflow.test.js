import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import yaml from "js-yaml";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readYaml(relativePath) {
  return yaml.load(readFileSync(path.join(repositoryRoot, relativePath), "utf8"), { filename: relativePath });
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
  assert.equal(contract.inputs.is_schedule.default, false);
  assert.equal(contract.secrets.REPOSITORY_OPERATOR.required, false);
  assert.ok(existsSync(path.join(repositoryRoot, "docs/routine.md")));
});

test("routine delegates cleanup to the public reusable workflows with least-privilege jobs", () => {
  const workflow = readYaml(".github/workflows/routine.yml");

  assert.match(workflow.jobs["stale-branches"].uses, /shared-workflows-public\/\.github\/workflows\/branch-cleanup\.yml@[a-f0-9]{40}$/);
  assert.deepEqual(workflow.jobs["stale-branches"].permissions, {
    contents: "write",
    "pull-requests": "read",
  });
  assert.match(workflow.jobs["stale-prs"].uses, /shared-workflows-public\/\.github\/workflows\/stale-pr\.yml@[a-f0-9]{40}$/);
  assert.equal(workflow.jobs["stale-prs"].secrets.MANAGE_TOKEN, "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.match(workflow.jobs["stale-issues"].uses, /shared-workflows-public\/\.github\/workflows\/stale-issue\.yml@[a-f0-9]{40}$/);
  assert.equal(workflow.jobs["stale-issues"].secrets.MANAGE_TOKEN, "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.match(workflow.jobs["workflow-runs"].uses, /shared-workflows-public\/\.github\/workflows\/workflow-runs-cleanup\.yml@[a-f0-9]{40}$/);
  assert.doesNotMatch(JSON.stringify(workflow), /labels-sync|issue-card/);
  assert.equal(workflow.jobs["merged-branch"].if, "inputs.merged_branch != ''");
  assert.match(workflow.jobs["stale-branches"].if, /inputs\.merged_branch == ''/);
  assert.doesNotMatch(JSON.stringify(workflow.jobs), /github\.event_name/);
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

  assert.ok(routine.on.schedule);
  assert.ok(routine.on.pull_request);
  assert.ok(routine.on.workflow_dispatch);
  assert.equal(routine.on.workflow_dispatch.inputs.dry_run.default, true);
  assert.match(routine.jobs.routine.uses, /^\.\/\.github\/workflows\/routine\.yml$/);
  assert.equal(routine.jobs["resolve-merged-branch"].outputs.merged_branch, "${{ steps.branch.outputs.name }}");
  assert.equal(routine.jobs["resolve-merged-branch"].steps[0].env.SOURCE_BRANCH, "${{ github.event.pull_request.head.ref }}");
  assert.match(routine.jobs["merged-branch"].uses, /shared-workflows-public\/\.github\/workflows\/branch-cleanup\.yml@[a-f0-9]{40}$/);
  assert.equal(routine.jobs["merged-branch"].needs, "resolve-merged-branch");
  assert.equal(routine.jobs["merged-branch"].if, "always() && needs.resolve-merged-branch.result == 'success'");
  assert.equal(routine.jobs["merged-branch"].secrets, undefined);
  assert.equal(routine.jobs["merged-branch"].with.merged_branch, "${{ needs.resolve-merged-branch.outputs.merged_branch }}");
  assert.equal(routine.jobs.routine.with.is_schedule, "${{ github.event_name == 'schedule' }}");
  assert.ok(approval.on.workflow_run);
  assert.match(approval.jobs.approve.uses, /^\.\/\.github\/workflows\/auto-approve\.yml$/);
});
