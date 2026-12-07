// semantic-release configuration.
//
// The composite at composite/config/semantic-release sets SR_PRERELEASE=true
// for releases that target a pre-release branch (anything other than the
// stable ref). When that flag is on, the changelog and git plugins are
// omitted so pre-releases only publish a tag and a GitHub Release.

const isPrerelease = process.env.SR_PRERELEASE === "true";

const changelogTypes = [
  { type: "feat", section: "✨ Features" },
  { type: "feature", section: "✨ Features" },
  { type: "fix", section: "🐛 Fixes" },
  { type: "perf", section: "⚡ Performance" },
  { type: "revert", section: "↩️ Reverts" },
  { type: "docs", section: "📚 Documentation" },
  { type: "style", section: "🎨 Styling", hidden: true },
  { type: "chore", section: "🧹 Maintenance", hidden: true },
  { type: "refactor", section: "♻️ Refactoring" },
  { type: "test", section: "🧪 Tests" },
  { type: "build", section: "📦 Build" },
  { type: "ci", section: "⚙️ CI & Tooling" },
];

function deduplicateCommitGroups(context) {
  context.commitGroups = context.commitGroups
    .map((group) => {
      const byChange = new Map();
      for (const commit of group.commits) {
        const key = `${commit.scope || ""}:${(commit.subject || "")
          .replace(/\s*\(\[#\d+\]\([^)]*\)\)\s*$/, "")
          .replace(/\s*\(#\d+\)\s*$/, "")
          .toLowerCase()
          .replace(/\s+/g, " ")
          .trim()}`;
        const current = byChange.get(key);
        const hasPRLink = /\[#\d+\]\(/.test(commit.subject || "");
        const currentHasPRLink = /\[#\d+\]\(/.test(current?.subject || "");
        if (!current || (hasPRLink && !currentHasPRLink)) {
          byChange.set(key, commit);
        }
      }
      return { ...group, commits: [...byChange.values()] };
    })
    .filter((group) => group.commits.length > 0);
  return context;
}

const commitAnalyzer = [
  "@semantic-release/commit-analyzer",
  {
    preset: "conventionalcommits",
    releaseRules: [
      { type: "feat", release: "minor" },
      { type: "fix", release: "patch" },
      { type: "perf", release: "patch" },
      { type: "refactor", release: "patch" },
      { type: "docs", release: false },
      { type: "style", release: false },
      { type: "test", release: false },
      { type: "chore", release: false },
      { type: "ci", release: false },
      { breaking: true, release: "major" },
    ],
  },
];

const releaseNotesGenerator = [
  "@semantic-release/release-notes-generator",
  {
    preset: "conventionalcommits",
    presetConfig: { types: changelogTypes },
    writerOpts: {
      finalizeContext: deduplicateCommitGroups,
    },
  },
];

const changelogPlugin = [
  "@semantic-release/changelog",
  { changelogFile: "CHANGELOG.md" },
];

const gitPlugin = [
  "@semantic-release/git",
  {
    assets: ["CHANGELOG.md"],
    message:
      "chore(release): ${nextRelease.version} [changelog] [skip ci]\n\n${nextRelease.notes}",
  },
];

const githubPlugin = "@semantic-release/github";

export default {
  branches: [
    { name: "main", channel: "latest" },
    { name: "stg", prerelease: "beta" },
    { name: "dev", prerelease: "alpha" },
  ],
  plugins: [
    commitAnalyzer,
    releaseNotesGenerator,
    ...(isPrerelease ? [] : [changelogPlugin, gitPlugin]),
    githubPlugin,
  ],
};
