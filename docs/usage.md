# Usage & CLI Reference

MaintainerKit provides a non-interactive, CI-friendly CLI. Every read-only command (`scan`, `check`, `report`, `release-check`, `rules`) never modifies repository files.

## Commands

### `maintainerkit scan`

Runs all applicable repository checks and computes a health score.

```bash
maintainerkit scan
maintainerkit scan --path ./my-project
maintainerkit scan --quiet --no-color
maintainerkit scan --verbose --format json --output report.json
maintainerkit scan --fail-threshold 80
maintainerkit scan --audit
```

### `maintainerkit check`

Runs checks filtered by category or rule ID.

```bash
maintainerkit check --category documentation
maintainerkit check --category workflows security
maintainerkit check --rule std.license.exists gh.workflows.permissions
```

### `maintainerkit report`

Generates structured reports (defaults to `--format markdown`).

```bash
maintainerkit report --format markdown
maintainerkit report --format json --output report.json
```

### `maintainerkit release-check`

Evaluates release readiness: version metadata, changelog, license, tests, build docs, CI/release workflows, and Git tag consistency.

```bash
maintainerkit release-check --path .
maintainerkit release-check --format json
```

### `maintainerkit changelog`

Generates a Conventional Commit draft from Git history. Preview-only by default.

```bash
maintainerkit changelog
maintainerkit changelog --from v0.1.0 --to HEAD --ver 0.2.0
maintainerkit changelog --ver 0.2.0 --write --output RELEASE_NOTES.md
```

### `maintainerkit init`

Previews starter templates (`CONTRIBUTING.md`, `CODE_OF_CONDUCT.md`, `SECURITY.md`, `CHANGELOG.md`, `.editorconfig`, `.gitignore`, PR/Issue templates, `maintainerkit.config.json`). Defaults to dry-run preview; never overwrites existing files unless `--force` is passed with `--write`.

```bash
maintainerkit init --path ./my-project
maintainerkit init --only contributing security --write
```

### `maintainerkit rules`

Lists all registered check IDs, categories, ecosystems, and default severities.

```bash
maintainerkit rules
maintainerkit rules --category workflows --format json
```

## Exit Code Contract

- `0`: Successful execution with no blocking failures and score at or above `failThreshold`.
- `1`: Scan/check/release-check completed, but blocking findings or threshold failure occurred.
- `2`: Invalid CLI arguments, missing target path, or invalid `maintainerkit.config.json`.
- `3`: Unexpected internal runtime error.
