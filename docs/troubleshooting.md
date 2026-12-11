# Troubleshooting

This guide covers common issues when installing, running, or integrating MaintainerKit locally and in CI.

## Missing Build Artifacts (`ERR_MODULE_NOT_FOUND`)

**Symptom:** Running `node ./apps/cli/dist/index.js` or importing workspace packages fails with module-not-found errors.

**Cause:** MaintainerKit compiles workspace packages into `packages/*/dist` and `apps/*/dist`, which are excluded from Git.

**Resolution:** Build all workspace packages and entrypoints before invoking compiled outputs:

```bash
npm run build:packages
```

Or run the full build (packages, CLI, GitHub Action, and local workbench):

```bash
npm run build
```

For development without compiling first, run via `tsx`:

```bash
npm run cli -- scan --path .
```

## `npm ci` Fails Without a Lockfile

**Symptom:** `npm ci` fails in CI or locally with `The npm ci command can only install with an existing package-lock.json`.

**Resolution:** Ensure `package-lock.json` is committed at the repository root and up to date with `package.json`:

```bash
npm install --package-lock-only --ignore-scripts
```

## Color Codes or Formatting Issues in CI Logs

**Symptom:** ANSI escape codes clutter CI logs, or color output is unexpectedly missing.

**Resolution:**

- Pass `--no-color` to force plain output (`node ./apps/cli/dist/index.js scan --no-color`).
- Set `NO_COLOR=1` in your environment; MaintainerKit respects `NO_COLOR` and non-TTY streams automatically.
- Use `--quiet` to suppress informational progress lines or `--format json` / `--format markdown` for machine-readable output.

## `maintainerkit changelog` or Git Tag Checks Fail

**Symptom:** `changelog` exits with an error, or `release-check` skips Git tag validation.

**Cause:** The target directory is not a Git repository (no `.git` directory), has no commit history yet, or `git` is not available on `PATH`.

**Resolution:** Verify Git is installed and initialize/commit history in the target repository before running `changelog`. Read-only `scan`, `check`, and `report` commands work even outside a Git repository.

## `--audit` / `dep.audit.optional` Skipped or Fails Offline

**Symptom:** `dep.audit.optional` is skipped by default, or fails when `--audit` is passed in an air-gapped environment.

**Cause:** MaintainerKit stays offline by default. When `--audit` (or `ecosystems.runPackageAudit: true`) is enabled, it executes `npm audit --json --ignore-scripts` only if a `package-lock.json` exists and network access to the npm advisory registry is available.

**Resolution:** Omit `--audit` in offline CI environments or ensure a valid `package-lock.json` and registry connectivity are present.

## Symlinks or Oversized Files Skipped During Scan

**Symptom:** Certain files or directories appear in `skippedEntries` inside JSON reports.

**Cause:** For safety and resource protection, MaintainerKit:

- Skips symlinks pointing outside the repository root or creating directory cycles (`resolveContainedPath`).
- Skips files larger than `scanner.maxFileSizeBytes` (default `524288` bytes) or containing null bytes (binary detection).
- Stops traversal after `scanner.maxFiles` (default `15000`).

**Resolution:** Adjust `scanner.maxFileSizeBytes`, `scanner.maxFiles`, or `excludePaths` in `maintainerkit.config.json` when inspecting unusually large repositories. See [configuration.md](./configuration.md).

## Exit Code `1` vs `2` vs `3` in CI

- Exit `0`: All checks completed with zero blocking failures and score at or above `scoring.failThreshold`.
- Exit `1`: Scan succeeded, but blocking findings or threshold failure occurred. Inspect blocking findings in the output or set `--fail-threshold` / `fail-on` appropriately.
- Exit `2`: Invalid CLI arguments, missing target path, or invalid `maintainerkit.config.json` schema. Validate your config against [configuration.md](./configuration.md).
- Exit `3`: Unexpected runtime failure.

## TypeScript 7 and ESLint Note

MaintainerKit targets TypeScript `7.0.2`. Because `typescript-eslint@8.x` does not yet support TypeScript 7 AST parsing, ESLint checks `.js`/`.mjs` scripts while strict TypeScript validation runs through `npm run typecheck` and `npm run lint`. See [limitations.md](./limitations.md) for details.
