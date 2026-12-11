# Governance

MaintainerKit is an open-source project licensed under the MIT License.

## Project Ownership & Maintainers

MaintainerKit is currently maintained by its repository owner(s) following a lightweight maintainer model appropriate for an early-stage (`0.1.0`) open-source project. No external steering committee or separate governance board has been established yet.

## Maintainer Responsibilities

- Triaging bug reports, feature proposals, and security disclosures.
- Reviewing pull requests for correctness, security boundaries, test coverage, and documentation accuracy.
- Maintaining CI workflows, dependency updates, and deterministic release artifacts.
- Upholding the [Code of Conduct](CODE_OF_CONDUCT.md).

## Decision-Making

- Routine bug fixes, documentation improvements, and new non-breaking checks are reviewed and merged by maintainers via pull requests.
- Breaking changes to CLI flags, exit codes, JSON report schemas (`schemaVersion`), or `CheckRegistry` plugin interfaces require clear justification, migration notes, and discussion in an issue or pull request before merging.

## Contribution Review

All contributions—including changes from maintainers—should pass:

- Formatting (`npm run format:check`)
- Linting and strict typechecking (`npm run lint`, `npm run typecheck`)
- Automated tests (`npm run test`)
- Build verification (`npm run build`)

## Release Management

- MaintainerKit follows [Semantic Versioning](https://semver.org/).
- Pre-1.0 releases (`0.x.y`) follow a documented release checklist and tag-based verification via `.github/workflows/release.yml`.
- Publishing to npm is an explicit, manual maintainer decision and is never triggered automatically by repository workflows.

## Adding Maintainers

Contributors who consistently submit well-tested, high-quality pull requests, help triage issues, and demonstrate sound judgment around MaintainerKit's local-first security principles may be invited by existing maintainers to become co-maintainers with triage or write access.
