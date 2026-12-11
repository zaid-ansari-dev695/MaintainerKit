# Changelog

All notable changes to MaintainerKit will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added

- Workspace monorepo architecture (`packages/shared`, `packages/config`, `packages/core`, `packages/checks`, `packages/formatters`, `apps/cli`, `apps/github-action`).
- Local-first repository scanner supporting Node.js, TypeScript, JavaScript, Python, Rust, Go, .NET, Java, and generic repositories with symlink containment and size/file limits.
- Built-in repository standards, `marked`-based README/documentation link validation, contributor onboarding checks, and redacted local secret-pattern heuristics.
- Safe `yaml`-based GitHub Actions workflow analyzer (`permissions`, pinned SHAs, `pull_request_target`, `run:` script interpolation, `timeout-minutes`, `concurrency`).
- Ecosystem-aware dependency manifest/lockfile checks and opt-in `--audit` (`npm audit --json --ignore-scripts`).
- Release readiness evaluator (`release-check`), Conventional Commit changelog preview (`changelog`), and dry-run-first starter generator (`init`).
- CLI with terminal (`NO_COLOR`-aware), Markdown, and JSON (`schemaVersion: 1.0.0`) outputs and documented exit codes (`0`, `1`, `2`, `3`).
- Standalone Node 20 GitHub Action (`action.yml`) and `CheckRegistry` plugin interface with example custom check.
- Local browser workbench (`server.ts` + `src/`), automated Vitest test suite, and project documentation.
