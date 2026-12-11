# GitHub Action Guide

MaintainerKit ships a standalone Node 20 GitHub Action defined in [action.yml](../action.yml) and bundled into `apps/github-action/dist/index.cjs`.

## Recommended Workflow

```yaml
name: MaintainerKit Check

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  maintainerkit:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - name: Checkout repository
        uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2

      - name: Run MaintainerKit
        id: mk
        uses: ./
        with:
          fail-on: blocking
          warning-threshold: '70'
          write-summary: 'true'
          json-output-path: '.maintainerkit-report.json'

      - name: Upload JSON report artifact
        if: always()
        uses: actions/upload-artifact@ea165f8d65b6e2aeb5e640a8a63850b67e65f2b8 # v4.6.2
        with:
          name: maintainerkit-report
          path: .maintainerkit-report.json
          retention-days: 14
```

## Inputs

| Input               | Default    | Description                                                                    |
| ------------------- | ---------- | ------------------------------------------------------------------------------ |
| `path`              | `.`        | Relative directory inside `GITHUB_WORKSPACE` to scan                           |
| `config`            | `""`       | Path to `maintainerkit.config.json`                                            |
| `categories`        | `""`       | Comma-separated categories filter                                              |
| `fail-on`           | `blocking` | `blocking`, `failures`, `threshold`, or `none`                                 |
| `fail-threshold`    | `""`       | Minimum score (`0-100`) enforced under `threshold` or `blocking` when provided |
| `warning-threshold` | `70`       | Emits a workflow warning annotation below this score                           |
| `write-summary`     | `true`     | Writes Markdown summary to `GITHUB_STEP_SUMMARY`                               |
| `json-output-path`  | `""`       | Optional relative path for JSON report output                                  |
| `run-audit`         | `false`    | Explicitly enable `npm audit --ignore-scripts`                                 |

## Outputs

`score`, `passed-count`, `warning-count`, `failed-count`, `skipped-count`, `blocking-count`, `report-path`.

## Updating Pinned Dependencies & Bundle

When updating third-party actions (such as `actions/checkout`), resolve the release tag's full 40-character commit SHA and update the `# vX.Y.Z` comment alongside the SHA. Rebuild `apps/github-action/dist/index.cjs` via `npm run build:packages` whenever Action code changes.

Tag-based releases (`vX.Y.Z`) are packaged via [.github/workflows/release.yml](../.github/workflows/release.yml). If you run into CI log formatting or exit-code questions, see [troubleshooting.md](./troubleshooting.md).
