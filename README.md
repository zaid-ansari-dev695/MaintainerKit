# MaintainerKit

**Keep your open-source projects healthy.**

MaintainerKit is an open-source toolkit for inspecting, improving, and maintaining software repositories. It provides repository health checks, documentation validation, GitHub Actions analysis, dependency checks, release readiness reports, and reusable developer tooling.

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Node.js >= 20](https://img.shields.io/badge/Node.js-%3E%3D20-339933.svg)](package.json)
[![CI Workflow](https://img.shields.io/badge/CI-GitHub%20Actions-2088FF.svg)](.github/workflows/ci.yml)

[Documentation](docs/usage.md) · [Checks Catalog](docs/checks.md) · [GitHub Action](docs/github-action.md) · [Security](SECURITY.md) · [Contributing](CONTRIBUTING.md) · [Support](SUPPORT.md)

---

## Introduction

Maintainers often rely on ad-hoc scripts, scattered checklists, and manual reviews to remember whether a repository has a valid license, working documentation links, safe GitHub Actions permissions, reproducible lockfiles, or release metadata.

MaintainerKit consolidates these checks into a single **local-first**, **privacy-first** toolkit built with TypeScript and Node.js:

- **For individual maintainers and teams**: Run fast, deterministic repository diagnostics before cutting a release or accepting pull requests.
- **Zero external dependencies at scan time**: Works offline without accounts, API keys, cloud backends, telemetry, or AI providers.
- **Safe by default**: Read-only commands never modify repository files or execute scripts inside target repositories.

## Features

All capabilities listed below are implemented in this repository:

- **Repository Health Scanner**: Detects repository root, Git metadata, ecosystems (`typescript`, `javascript`, `node`, `python`, `rust`, `go`, `dotnet`, `java`, `generic`), manifests, lockfiles, documentation, tests, and CI workflows while safely handling symlinks, permission errors, and large directories.
- **Documentation & Standards**: Parses `README.md` structurally with `marked` (prose, install/usage sections, headings, code blocks), validates Markdown links in `README.md` and `docs/`, identifies SPDX licenses, and checks for `CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`, `.gitignore`, `.editorconfig`, tests, and CI configuration.
- **GitHub Actions Analysis**: Parses `.github/workflows/*.yml` with `yaml` to detect invalid YAML, missing names/triggers, `write-all` or omitted `permissions`, mutable action refs (`@main` or unpinned tags vs 40-character commit SHAs), risky `pull_request_target` head checkouts, unsafe `${{ github.event.* }}` interpolation in `run:` scripts, and missing `timeout-minutes` / `concurrency`.
- **Dependencies**: Checks manifest presence, lockfiles, manifest syntax, wildcard (`*`/`latest`) dependency ranges, and `package-lock.json` consistency. Supports optional `npm audit --json --ignore-scripts` only when explicitly enabled (`--audit`). _(Advisory audits for Python, Rust, and Go are planned, not yet implemented.)_
- **Release Readiness**: Evaluates version metadata, changelog coverage, license presence, tests, build/install documentation, CI/release workflows, and Git tag consistency.
- **Changelog Generation**: Generates Conventional Commit changelog drafts (`feat`, `fix`, `perf`, `refactor`, `docs`, breaking changes) from Git history in preview mode without silently overwriting existing files.
- **Contributor Onboarding**: Inspects contribution guides, GitHub issue/PR templates, development setup/test commands, formatter/linter configs, and support contact guidance; includes a dry-run-first `init` starter template generator.
- **Reports**: Exports terminal text (`NO_COLOR`-aware), Markdown reports, and deterministic JSON (`schemaVersion: 1.0.0`).
- **Custom Checks & Plugins**: Supports explicit extension via `CheckRegistry` and `MaintainerKitPlugin` without loading or running arbitrary code from scanned repositories.

## Installation

> **Note:** MaintainerKit is currently pre-release (`0.1.0`) and has not yet been published to the public npm registry. Run it directly from source or link it locally.

### Prerequisites

- Node.js `>=20.0.0` (tested on Node 22)
- npm `>=10`
- Git (optional, required for `changelog` and Git tag checks in `release-check`)

### Run from Source

```bash
npm ci
npm run build
node ./apps/cli/dist/index.js --version
```

### Local CLI Link (Optional)

```bash
npm run build
npm link
maintainerkit --help
```

See [docs/installation.md](docs/installation.md) and [docs/troubleshooting.md](docs/troubleshooting.md) for details.

## Quick Start

During development or from a built source checkout:

```bash
# Scan the current repository
npm run cli -- scan

# Scan a specific local directory
npm run cli -- scan --path ./examples/healthy-ts-lib

# Run only GitHub workflow or documentation checks
npm run cli -- check --category workflows
npm run cli -- check --category documentation

# Evaluate release readiness
npm run cli -- release-check --path ./examples/healthy-ts-lib

# Generate Markdown or JSON reports
npm run cli -- report --format markdown
npm run cli -- report --format json --output report.json

# Preview a Conventional Commit changelog draft
npm run cli -- changelog --ver 0.1.0

# Preview starter community files (dry-run by default)
npm run cli -- init --path ./my-project

# List all built-in rules
npm run cli -- rules
```

### Exit Codes

| Code | Meaning                                                                             |
| ---- | ----------------------------------------------------------------------------------- |
| `0`  | Execution succeeded with no blocking failures and score at or above `failThreshold` |
| `1`  | Scan or check completed, but blocking findings or threshold failure occurred        |
| `2`  | Invalid CLI arguments, unreadable target path, or invalid configuration             |
| `3`  | Unexpected internal runtime error                                                   |

## Example Output (Illustrative Fixture Scan)

The example below shows actual terminal output captured against the bundled `examples/healthy-ts-lib` fixture repository (not a claim about external projects):

```text
MaintainerKit Repository Health

Repository: healthy-ts-lib
Ecosystem:  typescript (typescript, node)
Files:      13 scanned (0 ignored entries)

Documentation           6/6 passed     (100/100)
Repository standards    8/9 passed     (97/100)
GitHub workflows        8/8 passed     (100/100)
Dependencies            3/3 passed     (100/100)
Contributor onboarding  3/5 passed     (89/100)
Security hygiene        1/1 passed     (100/100)

Overall:  98/100

Warnings: 3
Failures: 0
Passed:   29
Skipped:  1
```

A score of `100/100` reflects passing MaintainerKit's baseline static checks only—never a guarantee of security or production readiness. See [docs/scoring.md](docs/scoring.md).

## GitHub Action Setup

MaintainerKit provides a standalone Node 20 GitHub Action defined in [action.yml](action.yml).

```yaml
name: MaintainerKit

on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  health-check:
    runs-on: ubuntu-latest
    timeout-minutes: 10
    steps:
      - uses: actions/checkout@11bd71901bbe5b1630ceea73d27597364c9af683 # v4.2.2
      - name: Run MaintainerKit
        id: mk
        uses: ./
        with:
          path: '.'
          fail-on: blocking
          warning-threshold: '70'
          write-summary: 'true'
          json-output-path: '.maintainerkit-report.json'
```

- **Inputs**: `path`, `config`, `categories`, `fail-on` (`blocking` | `failures` | `threshold` | `none`), `fail-threshold`, `warning-threshold`, `write-summary`, `json-output-path`, `run-audit`.
- **Outputs**: `score`, `passed-count`, `warning-count`, `failed-count`, `skipped-count`, `blocking-count`, `report-path`.
- **Limitations**: Static analysis in CI cannot inspect external action internals or organization runner settings; see [docs/github-action.md](docs/github-action.md).

## Configuration

Create `maintainerkit.config.json` in your repository root (or pass `--config <file>`). Configuration is strictly validated via Zod (`@maintainerkit/config`). See [maintainerkit.config.example.json](maintainerkit.config.example.json) and [docs/configuration.md](docs/configuration.md).

```json
{
  "excludePaths": ["fixtures/**", "vendor/**", "examples/**"],
  "enabledChecks": [],
  "disabledChecks": [],
  "severityOverrides": {
    "std.editorconfig.exists": "info",
    "gh.workflows.pinned-actions": "medium"
  },
  "scoring": {
    "weights": {
      "documentation": 20,
      "standards": 20,
      "workflows": 20,
      "dependencies": 15,
      "onboarding": 10,
      "security": 15
    },
    "failThreshold": 0,
    "warningThreshold": 70
  },
  "ecosystems": {
    "runPackageAudit": false,
    "requireLockfile": true,
    "pinnedActionsMode": "warn-unpinned"
  }
}
```

## Architecture

MaintainerKit separates repository inspection, rules, formatting, and delivery adapters into workspace packages:

```mermaid
flowchart LR
  CLI["apps/cli"] --> Core["packages/core"]
  Action["apps/github-action"] --> Core
  Workbench["server.ts + src/"] --> Core
  Core --> Shared["packages/shared"]
  Core --> Config["packages/config"]
  Checks["packages/checks"] --> Shared
  Core --> Checks
  CLI --> Formatters["packages/formatters"]
  Action --> Formatters
  Formatters --> Shared
```

- `packages/shared`: Types, exit codes, safe contained filesystem helpers, secret redaction.
- `packages/config`: Zod schema validation and config loader.
- `packages/core`: Scanner, ecosystem detector, scoring engine, `CheckRegistry` plugin API, release readiness, changelog, and starter templates.
- `packages/checks`: Independent check modules (standards, Markdown, workflows, dependencies, onboarding, secret heuristics).
- `packages/formatters`: Terminal, Markdown, and JSON report formatters.
- `apps/cli` & `apps/github-action`: Executable CLI and bundled Node 20 GitHub Action.

See [docs/architecture.md](docs/architecture.md) and [docs/plugin-development.md](docs/plugin-development.md).

## Privacy & Security

- **Local-first**: Inspects files on local disk only; never uploads source code or reports.
- **Zero telemetry**: No analytics, tracking, or network calls during standard scans.
- **No repository script execution**: Never runs target repository lifecycle scripts; optional `--audit` uses `npm audit --json --ignore-scripts`.
- **Secret redaction**: Secret-like matches are masked in explanations, evidence, terminal output, Markdown, and JSON reports.
- **Minimal GitHub permissions**: Requires only `contents: read` in workflows.
- **Honest boundaries**: Heuristic secret scanning and static workflow checks are not substitutes for dedicated SAST/DAST or security audits.

See [docs/security.md](docs/security.md) and [docs/limitations.md](docs/limitations.md).

## Roadmap

- **Implemented**: Core scanner, multi-ecosystem detection, 33 built-in checks, workflow YAML analyzer, release-readiness evaluator, Conventional Commit changelog preview, starter doc generator, CLI, Node 20 GitHub Action, plugin API, local workbench UI, and automated test suite.
- **In Progress**: Pre-release stabilization, GitHub repository setup, and live GitHub Actions runner validation.
- **Planned**: SARIF 2.1.0 output, optional advisory adapters (`pip-audit`, `cargo audit`, `govulncheck`), monorepo workspace aggregation, and local composite action inspection.

See [docs/roadmap.md](docs/roadmap.md) and [docs/OPEN_SOURCE_GROWTH.md](docs/OPEN_SOURCE_GROWTH.md).

## Contributing

Contributions are welcome. Read [CONTRIBUTING.md](CONTRIBUTING.md) for local setup, testing commands, commit conventions, and pull request expectations, and review [GOVERNANCE.md](GOVERNANCE.md) and [CODE_OF_CONDUCT.md](CODE_OF_CONDUCT.md).

## License

MaintainerKit is licensed under the [MIT License](LICENSE).

## Support

For usage help, bug reports, or feature proposals, see [SUPPORT.md](SUPPORT.md) and [docs/troubleshooting.md](docs/troubleshooting.md). For security issues, follow [SECURITY.md](SECURITY.md).
