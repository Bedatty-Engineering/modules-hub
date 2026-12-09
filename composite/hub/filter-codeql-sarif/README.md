<table><tr>
<td><img src="https://github.com/Bedatty-Engineering.png" alt="Bedatty Engineering" width="80" /></td>
<td><h1>filter-codeql-sarif</h1></td>
</tr></table>

Composite action that filters generated CodeQL SARIF files before upload.

It is intended for narrowly scoped suppressions that should stay active in
CodeQL, while removing first-party composite pin warnings and internal reusable
workflow calls pinned to one of this repository's moving tier branches from the
uploaded SARIF. Other workflow refs and external actions remain reported.

## Usage

```yaml
- name: Filter CodeQL SARIF
  uses: <org>/modules-hub/composite/hub/filter-codeql-sarif@v1
  with:
    sarif-directory: codeql-results
    rule-id: actions/unpinned-tag
    message-pattern: "Bedatty-Engineering/modules-hub/(composite/|\\.github/workflows/[^']+' with ref 'tier-[012]')"
```

## Inputs

| Name | Required | Description |
|---|---|---|
| `sarif-directory` | no | Directory containing CodeQL SARIF files. Defaults to `codeql-results`. |
| `rule-id` | no | CodeQL rule ID to filter. Defaults to `actions/unpinned-tag`. |
| `message-pattern` | no | Regex pattern for findings to suppress. Defaults to first-party composites and internal workflows pinned to `tier-0`, `tier-1`, or `tier-2`. |
