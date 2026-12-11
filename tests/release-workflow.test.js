import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { load } from "js-yaml";

const repositoryRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function readYaml(relativePath) {
  const absolutePath = path.join(repositoryRoot, relativePath);
  return load(readFileSync(absolutePath, "utf8"), { filename: relativePath });
}

function actionFiles(directory) {
  return readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
    const entryPath = path.join(directory, entry.name);
    if (entry.isDirectory()) return actionFiles(entryPath);
    return entry.name === "action.yml" ? [entryPath] : [];
  });
}

test("Go release workflow has a typed, documented reusable contract", () => {
  const workflow = readYaml(".github/workflows/go-release.yml");
  const contract = workflow.on.workflow_call;

  assert.match(workflow.name, /\[Reusable\]$/);
  assert.equal(contract.inputs.initial_version.default, "0.0.0");
  assert.equal(contract.inputs.go_version_file.default, "go.mod");
  assert.equal(contract.inputs.dry_run.type, "boolean");
  assert.equal(contract.inputs.dry_run.default, false);
  assert.equal(contract.secrets.repository_operator.required, true);
  assert.ok(contract.outputs.new_tag.value.includes("jobs.tag.outputs.new_tag"));
  assert.ok(existsSync(path.join(repositoryRoot, "docs/go-release.md")));
});

test("Go release creates a tag before conditionally publishing its binaries", () => {
  const workflow = readYaml(".github/workflows/go-release.yml");
  const tag = workflow.jobs.tag;
  const publish = workflow.jobs.publish;

  assert.match(tag.uses, /go-binary-tag\.yml@tier-1$/);
  assert.equal(tag.secrets.repository_operator, "${{ secrets.repository_operator }}");
  assert.equal(publish.needs, "tag");
  assert.equal(publish.if, "needs.tag.outputs.has_release == 'true'");
  assert.match(publish.uses, /go-binary-release\.yml@tier-1$/);
  assert.equal(publish.with.release_tag, "${{ needs.tag.outputs.new_tag }}");
  assert.equal(publish.secrets.repository_operator, "${{ secrets.repository_operator }}");
});

test("binary publisher keeps the old default and can build the calculated tag", () => {
  const workflow = readYaml(".github/workflows/go-binary-release.yml");
  const contract = workflow.on.workflow_call;
  const checkout = workflow.jobs.release.steps.find((step) => step.name === "Checkout caller repository");

  assert.equal(contract.inputs.release_tag.default, "");
  assert.match(checkout.with.ref, /inputs\.release_tag/);
  assert.match(checkout.with.ref, /inputs\.dry_run/);
});

test("stable changelog workflow updates the published release body", () => {
  const workflow = readYaml(".github/workflows/update-changelog.yml");
  const contract = workflow.on.workflow_call;
  const steps = workflow.jobs.update.steps;
  const action = steps.find((step) => step.name === "Generate changelog entry");
  const releaseNotes = steps.find((step) => step.name === "Update published release notes");

  assert.ok(action, "expected the shared changelog formatter");
  assert.equal(contract.inputs.release_url.required, false);
  assert.equal(contract.inputs.release_date.required, false);
  assert.ok(releaseNotes, "expected the published GitHub release body to be updated");
  assert.equal(action.with["github-token"], "${{ secrets.REPOSITORY_OPERATOR }}");
  assert.equal(releaseNotes.env.RELEASE_NOTES, "${{ steps.changelog.outputs.release_notes }}");
  assert.match(releaseNotes.run, /releases\/tags\/\$RELEASE_TAG/);
  assert.match(releaseNotes.run, /jq -n --rawfile body .*\{body: \$body\}/);
  assert.match(releaseNotes.run, /gh api --method PATCH[\s\\]*[\s\S]*release_id[\s\\]*[\s\S]*--input/);
  assert.doesNotMatch(releaseNotes.run, /gh release edit/);
});

test("stable changelog workflow can repair a published release by manual dispatch", () => {
  const workflow = readYaml(".github/workflows/update-changelog.yml");
  const dispatch = workflow.on.workflow_dispatch;
  const resolveRelease = workflow.jobs.update.steps.find(
    (step) => step.name === "Resolve release details when omitted",
  );

  assert.equal(dispatch.inputs.release_tag.required, true);
  assert.equal(dispatch.inputs.release_tag.type, "string");
  assert.match(resolveRelease.if, /github\.event_name == 'workflow_dispatch'/);
  assert.match(resolveRelease.run, /releases\/tags\/\$RELEASE_TAG/);
  assert.match(resolveRelease.run, /published_at/);
  assert.match(resolveRelease.run, /\.body \/\/ ""/);
});

test("changelog preset stays compatible with the installed release-notes writer", () => {
  const packageJson = JSON.parse(readFileSync(path.join(repositoryRoot, "package.json"), "utf8"));
  const dependabot = readYaml(".github/dependabot.yml");
  const npmUpdates = dependabot.updates.find((update) => update["package-ecosystem"] === "npm");

  assert.match(packageJson.devDependencies["conventional-changelog-conventionalcommits"], /^\^9\./);
  assert.ok(
    npmUpdates.ignore.some((rule) =>
      rule["dependency-name"] === "conventional-changelog-conventionalcommits" &&
      rule["update-types"].includes("version-update:semver-major"),
    ),
  );
});

test("changelog composite exposes the styled release notes", () => {
  const action = readYaml("composite/config/update-changelog/action.yml");

  assert.ok(action.outputs.release_notes);
  assert.equal(action.inputs["github-token"].required, false);
  assert.equal(action.inputs["github-token"].default, "");
  assert.match(action.outputs.release_notes.value, /steps\.generate\.outputs\.release_notes/);
  assert.match(action.runs.steps[0].run, /release_notes<<\{delimiter\}/);
  assert.match(action.runs.steps[0].run, /find_commit_author\(sha\)/);
  assert.match(action.runs.steps[0].run, /commits\/\{sha\}/);
  assert.match(action.runs.steps[0].run, /rendered \+= f" — by \{names\}"/);
  assert.match(action.runs.steps[0].run, /replace\("&#64;", "@"\)/);
  assert.match(action.runs.steps[0].run, /authors\|contributors\|new contributors/);
  assert.match(action.runs.steps[0].run, /"bug fixes": "🐛 Fixes"/);
  assert.match(action.runs.steps[0].run, /✨ Features/);
  assert.match(action.runs.steps[0].run, /🧹 Maintenance/);
});

test("changelog normalizes conventional-changelog notes and resolves duplicate credits", () => {
  const action = readYaml("composite/config/update-changelog/action.yml");
  const run = action.runs.steps[0].run;
  const python = run.match(/python3 - <<'PY'\n([\s\S]*?)\nPY\n?$/);
  assert.ok(python, "expected the composite's embedded Python formatter");

  const temporaryDirectory = mkdtempSync(path.join(os.tmpdir(), "modules-hub-changelog-"));
  try {
    const binDirectory = path.join(temporaryDirectory, "bin");
    const outputPath = path.join(temporaryDirectory, "github-output");
    const fakeGh = path.join(binDirectory, "gh");
    const workDirectory = path.join(temporaryDirectory, "work");
    const body = [
      "## What's Changed",
      "",
      "## [v1.0.3](https://github.com/Bedatty-Engineering/amatoken/compare/v1.0.2...v1.0.3) (2026-12-11)",
      "",
      "### Bug Fixes",
      "",
      "* **release:** align with shared release workflow ([915433e](https://github.com/Bedatty-Engineering/amatoken/commit/915433e3c7d52a6095c28004e4c2e57d8e2a1ac2))",
      "* **release:** align with shared release workflow ([#45](https://github.com/Bedatty-Engineering/amatoken/issues/45)) ([9171620](https://github.com/Bedatty-Engineering/amatoken/commit/9171620c6e307f8ca7492df60d57fc5e7822d110))",
      "",
      "### Authors",
      "",
      "* @bedatty",
    ].join("\n");
    const pullAuthor = "#!/bin/sh\nprintf '%s\\n' 'bedatty'\n";

    mkdirSync(binDirectory);
    mkdirSync(workDirectory);
    writeFileSync(fakeGh, pullAuthor);
    chmodSync(fakeGh, 0o755);

    const result = spawnSync("python3", ["-c", python[1]], {
      cwd: workDirectory,
      encoding: "utf8",
      env: {
        ...process.env,
        GH_REPO: "Bedatty-Engineering/amatoken",
        GH_TOKEN: "test-token",
        GITHUB_OUTPUT: outputPath,
        PATH: `${binDirectory}${path.delimiter}${process.env.PATH}`,
        RELEASE_BODY: body,
        RELEASE_DATE: "2026-12-11T20:20:41Z",
        RELEASE_TAG: "v1.0.3",
        RELEASE_URL: "https://github.com/Bedatty-Engineering/amatoken/releases/tag/v1.0.3",
      },
    });

    assert.equal(result.status, 0, result.stderr);
    const output = readFileSync(outputPath, "utf8");
    assert.match(output, /## \[v1\.0\.3\]\(https:\/\/github\.com\/Bedatty-Engineering\/amatoken\/compare\/v1\.0\.2\.\.\.v1\.0\.3\) \(2026-12-11\)/);
    assert.match(output, /### 🐛 Fixes/);
    assert.match(output, /\* \*\*release:\*\* align with shared release workflow \(\[#45\]\(https:\/\/github\.com\/Bedatty-Engineering\/amatoken\/issues\/45\)\) — by @bedatty/);
    assert.equal((output.match(/\* \*\*release:\*\*/g) || []).length, 1);
    assert.doesNotMatch(output, /Bug Fixes|Authors|&#64;bedatty/);
  } finally {
    rmSync(temporaryDirectory, { recursive: true, force: true });
  }
});

test("semantic release credits use literal usernames for the shared formatter", () => {
  const config = readFileSync(path.join(repositoryRoot, "release.config.js"), "utf8");

  assert.match(config, /by @\$\{login\}/);
  assert.doesNotMatch(config, /by &#64;/);
});

test("modules-hub release notes omit commit hashes and deduplicate merge commits", async () => {
  const config = (await import("../release.config.js")).default;
  const generator = config.plugins.find(
    ([name]) => name === "@semantic-release/release-notes-generator",
  );
  const writerOpts = generator[1].writerOpts;
  const context = {
    commitGroups: [
      {
        commits: [
          {
            scope: "release",
            subject: "normalize conventional release notes — by @bedatty",
          },
          {
            scope: "release",
            subject:
              "normalize conventional release notes ([#185](https://github.com/Bedatty-Engineering/modules-hub/issues/185)) — by @bedatty",
          },
        ],
      },
    ],
  };

  writerOpts.finalizeContext(context);

  assert.doesNotMatch(writerOpts.commitPartial, /shortHash|commitUrlFormat/);
  assert.equal(context.commitGroups[0].commits.length, 1);
  assert.match(context.commitGroups[0].commits[0].subject, /\[#185\]/);
});

test("semantic release optionally builds the caller before creating a tag", () => {
  const workflow = readYaml(".github/workflows/release.yml");
  const contract = workflow.on.workflow_call;
  const build = workflow.jobs.build;
  const release = workflow.jobs.release;

  assert.equal(contract.inputs.enable_node_build.type, "boolean");
  assert.equal(contract.inputs.enable_node_build.default, false);
  assert.equal(contract.inputs.node_version.default, "lts/*");
  assert.equal(build.if.includes("inputs.enable_node_build"), true);
  assert.equal(build.permissions.contents, "read");
  assert.equal(build.steps.find((step) => step.name === "Checkout release commit").with["persist-credentials"], false);
  assert.match(build.steps.find((step) => step.name === "🟢 Set up Node.js").uses, /actions\/setup-node@[0-9a-f]{40}$/);
  assert.equal(build.steps.find((step) => step.name === "📦 Install dependencies").run, "npm ci");
  assert.equal(build.steps.find((step) => step.name === "🏗️ Build project").run, "npm run build");
  assert.equal(release.needs, "build");
  assert.match(release.if, /needs\.build\.result == 'success'/);
  assert.match(release.if, /needs\.build\.result == 'skipped'/);
  assert.match(release.if, /"main","stg","dev"/);
});

test("modules-hub self releases use dev alpha and main stable only", () => {
  const config = readFileSync(path.join(repositoryRoot, "release.config.js"), "utf8");
  const release = readYaml(".github/workflows/self-release.yml");
  const validate = readYaml(".github/workflows/self-validate.yml");

  assert.match(config, /branches:\s*\[\s*\{ name: "main", channel: "latest" \},\s*\{ name: "dev", prerelease: "alpha" \},?\s*\]/);
  assert.deepEqual(release.on.push.branches, ["main", "dev"]);
  assert.deepEqual(validate.on.pull_request.branches, ["main", "dev"]);
});

test("CodeQL filter suppresses only approved first-party floating refs", () => {
  const action = readYaml("composite/hub/filter-codeql-sarif/action.yml");
  const pattern = new RegExp(action.inputs["message-pattern"].default);

  assert.match(
    "uses reusable workflow 'Bedatty-Engineering/modules-hub/.github/workflows/go-binary-tag.yml' with ref 'tier-1', not a pinned commit hash",
    pattern,
  );
  assert.match("Bedatty-Engineering/modules-hub/composite/hub/action@v1", pattern);
  assert.doesNotMatch(
    "uses reusable workflow 'Bedatty-Engineering/modules-hub/.github/workflows/go-binary-tag.yml' with ref 'main', not a pinned commit hash",
    pattern,
  );
  assert.doesNotMatch(
    "uses action 'actions/checkout' with ref 'v4', not a pinned commit hash",
    pattern,
  );
});

test("every composite has metadata, steps, and its companion README", async (t) => {
  const files = actionFiles(path.join(repositoryRoot, "composite"));
  assert.ok(files.length > 0, "expected composite action.yml files");

  for (const absolutePath of files) {
    const relativePath = path.relative(repositoryRoot, absolutePath);
    await t.test(relativePath, () => {
      const action = load(readFileSync(absolutePath, "utf8"), { filename: relativePath });
      assert.match(action.name, /\[composite\]$/);
      assert.equal(action.runs.using, "composite");
      assert.ok(Array.isArray(action.runs.steps) && action.runs.steps.length > 0);
      assert.ok(existsSync(path.join(path.dirname(absolutePath), "README.md")));
    });
  }
});
