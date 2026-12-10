import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import test from "node:test";
import yaml from "js-yaml";
import { fileURLToPath } from "node:url";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const readYaml = (relativePath) => yaml.load(readFileSync(path.join(repositoryRoot, relativePath), "utf8"));

test("utility release has a typed package contract and bot-only publication", () => {
  const workflow = readYaml(".github/workflows/utility-release.yml");
  const contract = workflow.on.workflow_call;

  assert.match(workflow.name, /\[Reusable\]$/);
  assert.equal(contract.inputs.package_name.required, true);
  assert.equal(contract.inputs.package_files.required, true);
  assert.equal(contract.inputs.archive_format.default, "tar.gz");
  assert.equal(contract.inputs.dry_run.type, "boolean");
  assert.equal(contract.inputs.release_tag.default, "");
  assert.equal(contract.secrets.repository_operator.required, true);
  assert.match(contract.outputs.has_release.value, /jobs\.manual_tag\.outputs\.has_release/);
  assert.match(contract.outputs.new_tag.value, /jobs\.tag\.outputs\.new_tag/);

  const tag = workflow.jobs.tag;
  assert.match(tag.uses, /go-binary-tag\.yml@tier-1$/);
  assert.equal(tag.with.initial_version, "${{ inputs.initial_version }}");
  assert.equal(tag.with.dry_run, "${{ inputs.dry_run }}");

  const manualTag = workflow.jobs.manual_tag;
  assert.match(manualTag.if, /inputs\.release_tag/);
  assert.match(manualTag.steps.find((step) => step.name === "Verify stable release tag").run, /merge-base --is-ancestor/);

  const publish = workflow.jobs.publish;
  assert.deepEqual(publish.needs, ["tag", "manual_tag"]);
  assert.match(publish.if, /!cancelled\(\)/);
  assert.match(publish.if, /needs\.tag\.result == 'success'/);
  assert.match(publish.if, /needs\.manual_tag\.result == 'success'/);
  assert.match(publish.if, /needs\.manual_tag\.outputs\.has_release/);
  assert.match(publish.if, /needs\.tag\.outputs\.has_release/);
  assert.match(publish.if, /inputs\.dry_run/);
  assert.equal(publish.environment, "stable");
  const verify = publish.steps.find((step) => step.name === "Verify release bot credentials");
  assert.match(verify.run, /bedatty-bot/);
  const checkout = publish.steps.find((step) => step.name === "Checkout release tag");
  assert.equal(checkout.with.ref, "${{ needs.manual_tag.outputs.new_tag || needs.tag.outputs.new_tag }}");
  assert.equal(checkout.with.token, "${{ secrets.repository_operator }}");

  const packageStep = publish.steps.find((step) => step.name === "Package tracked utility files");
  assert.match(packageStep.run, /git ls-files --error-unmatch/);
  assert.match(packageStep.run, /sha256sum/);
  const releaseStep = publish.steps.find((step) => step.name === "Publish immutable GitHub release");
  assert.match(releaseStep.run, /gh api --paginate "repos\/\$GH_REPO\/releases\?per_page=100"/);
  assert.match(releaseStep.run, /select\(\.tag_name == \$tag\)/);
  assert.match(releaseStep.run, /--method POST "repos\/\$GH_REPO\/releases"/);
  assert.match(releaseStep.run, /--field generate_release_notes=true/);
  assert.match(releaseStep.run, /--field draft=true/);
  assert.match(releaseStep.run, /gh release upload/);
  assert.match(releaseStep.run, /draft=false/);
  assert.match(releaseStep.run, /already has its package and checksum assets/);
  assert.ok(existsSync(path.join(repositoryRoot, "docs/utility-release.md")));
});
