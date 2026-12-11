/** @type {import('@commitlint/types').UserConfig} */
export default {
  extends: ["@commitlint/config-conventional"],
  rules: {
    // Scope is mandatory — every commit must declare what area it touches.
    "scope-empty": [2, "never"],

    // Allowed scopes map to the repo's domain structure.
    "scope-enum": [
      2,
      "always",
      [
        "terraform", // composite/terraform/** and .github/workflows/terraform/**
        "config",    // composite/config/**
        "hub",       // composite/hub/** and .github/workflows/hub/**
        "modules",   // composite/modules/** and .github/workflows/modules/**
        "release",   // .releaserc.json, package.json, commitlint config
        "backmerge", // automated main → dev synchronization commits
        "deps",      // dependency updates (npm)
        "deps-dev",  // development dependency updates (Dependabot)
        "docs",      // docs/**
      ],
    ],
  },
};
