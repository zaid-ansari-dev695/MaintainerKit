# Built-in Checks Catalog

Each check returns a stable `id`, `status` (`pass`, `warning`, `fail`, `skipped`), `severity`, `blocking` flag, `explanation`, `evidence`, and `remediation`.

## Documentation

- `std.readme.exists`: Root README file exists (`README.md`, `README.rst`, etc.).
- `std.readme.description`: Uses `marked` Markdown lexer to verify descriptive prose exists beyond headings/badges.
- `std.readme.usage`: Inspects headings and code blocks for installation/usage guidance.
- `std.docs.links`: Validates Markdown links in README and `docs/*.md` for malformed URLs or missing local targets.
- `std.contributing.exists`: Checks for `CONTRIBUTING.md`.
- `std.changelog.exists`: Checks for `CHANGELOG.md`, `HISTORY.md`, or `RELEASES.md`.

## Repository Standards

- `std.license.exists`: Checks for a root LICENSE file (`LICENSE`, `LICENSE.md`, `LICENSE.txt`, `COPYING`).
- `std.license.identified`: Identifies common SPDX licenses (MIT, Apache-2.0, GPL, BSD, ISC, MPL-2.0) and checks consistency with manifest metadata.
- `std.code-of-conduct.exists`: Checks for `CODE_OF_CONDUCT.md` (optional community file).
- `std.security.exists`: Checks for `SECURITY.md` (documentation improvement, not a vulnerability).
- `std.gitignore.exists`: Checks for `.gitignore`.
- `std.editorconfig.exists`: Checks for `.editorconfig`.
- `std.tests.exists`: Checks for test files or configured manifest test scripts.
- `std.ci.exists`: Checks for CI configuration (GitHub Actions, GitLab CI, CircleCI, etc.).
- `std.package.metadata`: Verifies name, version, description, and license metadata in ecosystem manifests.

## GitHub Workflows

- `gh.workflows.present`: Checks `.github/workflows/` for workflow YAML files.
- `gh.workflows.valid-yaml`: Safely parses each workflow with `yaml`.
- `gh.workflows.metadata`: Checks for workflow `name:` and `on:` triggers.
- `gh.workflows.permissions`: Flags `permissions: write-all` (blocking) or omitted explicit `permissions` (warning).
- `gh.workflows.pinned-actions`: Flags mutable branch refs (`@main`/`@master`) as blocking and unpinned version tags (`@v4`) vs 40-char commit SHAs.
- `gh.workflows.pull-request-target`: Flags `pull_request_target` combined with PR head checkout (critical blocking) and warns on other uses.
- `gh.workflows.script-interpolation`: Flags untrusted `${{ github.event.* }}` interpolation inside `run:` scripts.
- `gh.workflows.hardening`: Recommends `timeout-minutes` on jobs and top-level `concurrency` controls.

## Dependencies

- `dep.manifest.present`: Verifies ecosystem dependency manifests.
- `dep.lockfile.present`: Checks for lockfiles when dependencies are declared.
- `dep.manifest.consistency`: Flags parse errors, wildcard `*`/`latest` ranges, and `package-lock.json` name mismatches.
- `dep.audit.optional`: Runs `npm audit --json --ignore-scripts` only when explicitly enabled.

## Contributor Onboarding

- `std.github.issue-templates`: Checks `.github/ISSUE_TEMPLATE/`.
- `std.github.pr-template`: Checks `.github/PULL_REQUEST_TEMPLATE.md`.
- `onb.dev-setup.instructions`: Checks README/CONTRIBUTING for setup and test commands.
- `onb.formatting.tooling`: Checks for formatter/linter configuration.
- `onb.support.guidance`: Checks for `SUPPORT.md`, `SECURITY.md`, issue tracker links, or support guidance.

## Security Hygiene

- `sec.secrets.heuristic`: Local heuristic pattern scan across non-ignored text files. Matched values are always redacted in output and JSON reports.
