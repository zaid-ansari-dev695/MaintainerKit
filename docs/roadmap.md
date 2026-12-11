# Roadmap

MaintainerKit separates what is implemented today from planned future enhancements so documentation stays accurate.

## Implemented (`0.1.0` / Unreleased)

- **Core Inspection Engine**: Local iterative repository scanner with path-containment and symlink-cycle safeguards, ecosystem detection (`Node/TS`, `Python`, `Rust`, `Go`, `.NET`, `Java`), and deterministic category-weighted scoring.
- **33 Built-in Checks**: Rules spanning documentation (`marked` structural README & link checks), repository standards, GitHub Actions security/hardening (`yaml`), dependency hygiene, contributor onboarding, and redacted secret heuristics.
- **CLI & GitHub Action**: Full CLI (`scan`, `check`, `report`, `release-check`, `changelog`, `init`, `rules`), standalone Node 20 GitHub Action (`action.yml`), and local-only browser workbench UI.
- **Release & CI Packaging**: Automated cross-platform CI matrix (`ubuntu-latest`, `macos-latest`, `windows-latest` on Node 20 & 22) and tag-triggered release artifact packaging with `SHA256SUMS.txt`.

## In Progress (Pre-Release Readiness)

- **Initial Public Release (`0.1.0`)**: Publishing the first tagged GitHub Release and `@maintainerkit/cli` package to npm once a public repository is initialized.

## Planned

- **SARIF Output Format**: Emit SARIF 2.1.0 reports for native GitHub Code Scanning integration.
- **Expanded Lockfile & Advisory Adapters**: Add optional local advisory checks for `pip-audit`, `cargo audit`, and `govulncheck` when explicitly enabled.
- **Monorepo Workspace Awareness**: Per-package standards and release-readiness aggregation across multi-package repositories.
- **Reusable Workflow Resolution**: Inspect local composite actions (`./.github/actions/...`) referenced by workflows.
- **Optional Plugin Packages**: Community-maintained rule packs distributed as standard npm packages (no dynamic repository code execution).
