# Architecture

MaintainerKit is organized as a modular TypeScript npm-workspaces monorepo so the core check engine remains decoupled from CLI and GitHub Action adapters.

## Workspace Packages

- `packages/shared` (`@maintainerkit/shared`): Shared TypeScript types, exit codes, `MaintainerKitError`, safe filesystem helpers, and secret redaction.
- `packages/config` (`@maintainerkit/config`): Zod schema (`MaintainerKitConfigSchema`) and `maintainerkit.config.json` loader/validator.
- `packages/core` (`@maintainerkit/core`): Iterative directory scanner, ecosystem detector, manifest parsers, `CheckRegistry` plugin system, check runner, deterministic scoring engine, release readiness evaluator, Conventional Commit changelog generator, and starter template planner.
- `packages/checks` (`@maintainerkit/checks`): Independent built-in checks for Markdown/README (`marked`), repository standards, GitHub Actions (`yaml`), dependencies, contributor onboarding, and local secret heuristics.
- `packages/formatters` (`@maintainerkit/formatters`): Terminal (`NO_COLOR`-aware), Markdown, and JSON (`schemaVersion: 1.0.0`) output formatters.

## Applications

- `apps/cli` (`@maintainerkit/cli`): Commander CLI exposing `scan`, `check`, `report`, `release-check`, `changelog`, `init`, and `rules`.
- `apps/github-action` (`@maintainerkit/github-action`): Standalone Node 20 GitHub Action bundle invoked by `action.yml`.
- `server.ts` + `src/`: Local-only browser workbench UI for interactive inspection and report export.
