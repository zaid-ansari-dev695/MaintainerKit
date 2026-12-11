# Security & Privacy Model

MaintainerKit is designed around strict local-first and least-privilege principles.

## Guarantees & Safeguards

1. **Zero Network Uploads**: MaintainerKit never uploads source code, manifests, or scan reports to any external service.
2. **Zero Telemetry**: No analytics, usage beacons, or crash reports are collected.
3. **No Repository Code Execution**: MaintainerKit never runs `postinstall`, `npm test`, `setup.py`, or arbitrary scripts inside scanned repositories. Optional package audits (`--audit`) pass `--ignore-scripts`.
4. **Secret Redaction**: Any secret-like pattern matched by `sec.secrets.heuristic` (or appearing in check explanations/evidence) is masked using `redactSecretValue` / `redactText` before reaching terminal output, Markdown, or JSON reports.
5. **Path Containment & Symlink Protection**:
   - File reads resolve real paths and verify containment within the repository root (`resolveContainedPath`).
   - Symlinks escaping the repository root or creating directory cycles are skipped and recorded in `skippedEntries`.
6. **Safe Parsing**:
   - YAML workflows are parsed with `yaml` using its core schema without custom code-execution tags.
   - Git commands (`git log`, `git describe`) use `execFileSync` with argument arrays and `--` / option-prefix validation rather than shell string interpolation.
7. **Resource Bounds**: Large files (`maxFileSizeBytes`, default 512 KB), binary files (null-byte check), and oversized directories (`maxFiles`, default 15,000) are bounded safely.
8. **Read-Only by Default**: `scan`, `check`, `report`, `release-check`, and `rules` never write to target repositories. `init` and `changelog` default to preview mode and refuse to overwrite existing files without `--force`.

## Recommended GitHub Repository Security Settings

> **Status:** These GitHub UI/repository settings are documented recommendations for maintainers when hosting the project on GitHub. They have **not** been applied remotely because no GitHub repository has been provisioned from this local workspace.

Once a GitHub repository is created and pushed, maintainers should enable:

1. **Private Vulnerability Reporting**: Enable GitHub Private Vulnerability Reporting under _Settings -> Code security_ so reporters can disclose issues privately in alignment with [SECURITY.md](../SECURITY.md).
2. **Dependency Graph**: Enable the Dependency Graph to track workspace and root npm dependencies.
3. **Dependabot Alerts & Security Updates**: Enable Dependabot alerts and automated security updates (paired with [.github/dependabot.yml](../.github/dependabot.yml)).
4. **Secret Scanning & Push Protection**: Enable GitHub secret scanning and push protection to block accidental commits containing tokens or private keys.
5. **Branch Protection on `main`**:
   - Require pull requests before merging.
   - Require at least 1 approving review from a maintainer (dismiss stale approvals on new commits).
   - Require status checks to pass before merging (all matrix jobs in [.github/workflows/ci.yml](../.github/workflows/ci.yml)).
   - Restrict force pushes and branch deletions on `main`.
6. **Signed Commits & Release Tags**: Recommend signed commits (`git commit -S`) and signed annotated release tags (`git tag -s vX.Y.Z`) paired with the `SHA256SUMS.txt` checksums produced by [.github/workflows/release.yml](../.github/workflows/release.yml).
7. **Minimal Workflow Permissions**: Keep repository-wide default `GITHUB_TOKEN` permissions set to `read-only` (`contents: read`), granting `contents: write` strictly to the tag-triggered release job.
