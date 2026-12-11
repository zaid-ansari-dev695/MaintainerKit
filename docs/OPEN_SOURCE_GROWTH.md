# Open-Source Growth & Sustainability Plan

This document outlines a practical, transparent adoption strategy for MaintainerKit as an open-source developer toolkit. All metrics below are **forward-looking targets** to guide maintenance priorities—not claims of current adoption.

## 1. Honest Positioning & Program Disclaimer

MaintainerKit is early-stage (`0.1.0`, pre-release) local-first tooling designed for maintainers who want deterministic repository hygiene checks without uploading source code or adding paid SaaS dependencies.

> **Important Note on External Programs (e.g., Claude for Open Source):**
> Clean documentation, CI hygiene, security practices, and open-source governance help MaintainerKit serve users responsibly, **but they do not guarantee acceptance into Anthropic's Claude for Open Source program or any other third-party grant, sponsorship, or accelerator**. Program eligibility, evaluation, and approval are determined solely by the administering organization.

## 2. Practical Adoption Strategy

### Reaching Real Maintainers

- **Solve immediate pain points:** Focus tutorials and examples on high-signal problems maintainers hit before tagging a release: missing GitHub Actions `permissions`, unsafe `pull_request_target` patterns, broken README links, and incomplete `CHANGELOG.md` / `SECURITY.md` coverage.
- **Zero-lock-in CI integration:** Keep the GitHub Action runnable in under a minute on `ubuntu-latest`, `macos-latest`, and `windows-latest` with a clean `GITHUB_STEP_SUMMARY` report and no required account or API key.
- **Concrete example repositories:** Maintain realistic fixtures (`examples/healthy-ts-lib`, `examples/minimal-python-app`, `examples/risky-node-app`) so users can verify MaintainerKit's behavior offline before adding it to their own repositories.

### Documentation & Tutorials

- Keep [README.md](../README.md), [usage.md](./usage.md), [github-action.md](./github-action.md), and [troubleshooting.md](./troubleshooting.md) synchronized with actual implemented CLI flags and check IDs.
- Publish concise walkthroughs (e.g., "Hardening GitHub Actions workflows in 5 minutes", "Writing a custom MaintainerKit rule in TypeScript") tied strictly to tested, shipped features.

### Contributor Welcoming & Feedback Loops

- Use structured GitHub issue forms ([bug_report.yml](../.github/ISSUE_TEMPLATE/bug_report.yml), [feature_request.yml](../.github/ISSUE_TEMPLATE/feature_request.yml)) and clear [CONTRIBUTING.md](../CONTRIBUTING.md) steps so new contributors can run `npm test` and add a single check module without touching the core engine.
- Curate clearly scoped `good first issue` tasks (such as new documentation checks, manifest field parsers, or example fixtures) once an active public issue tracker is hosted.
- Triage false positives promptly: every rule false positive reported by users should result in a regression test fixture alongside the fix.

### Ecosystem Collaboration & Release Cadence

- Collaborate respectfully with existing open-source ecosystems (TypeScript/Node.js, Python, Rust, Go) by focusing on cross-cutting repository standards rather than duplicating language-specific compilers or linters.
- Maintain predictable semantic versioning (`0.x` minor/patch releases documented in [CHANGELOG.md](../CHANGELOG.md)) and publish reproducible release tarballs with `SHA256SUMS.txt` via `.github/workflows/release.yml`.

## 3. Target Success Metrics (Goals Only)

The following **target** milestones represent healthy organic progress over the first 6–12 months **after** initial `0.1.0` public repository and npm publication:

| Metric                                 | 3-Month Target                         | 12-Month Target                               | How It Is Measured                                   |
| -------------------------------------- | -------------------------------------- | --------------------------------------------- | ---------------------------------------------------- |
| **GitHub stars**                       | 50+                                    | 300+                                          | Public GitHub repository star count                  |
| **Repository forks**                   | 10+                                    | 50+                                           | Public GitHub forks                                  |
| **External contributors / merged PRs** | 3+ external PRs                        | 15+ external PRs                              | Merged PRs from non-founding maintainers             |
| **npm package downloads**              | 250+/month                             | 2,000+/month                                  | Public npm registry stats after `0.1.0` publish      |
| **Downstream dependents / CI users**   | 10+ public repos                       | 75+ public repos                              | Public repos referencing MaintainerKit Action or CLI |
| **Issue resolution responsiveness**    | < 7 days median triage                 | < 5 days median triage                        | GitHub issue triage & closure history                |
| **Release cadence**                    | Monthly patch/minor releases as needed | Predictable minor releases + security patches | Tagged GitHub Releases with `CHANGELOG.md` notes     |
| **Qualitative maintainer feedback**    | 5+ real-world bug/check reports        | Documented case studies & rule refinements    | Issues, Discussions, and user feedback threads       |

## 4. Anti-Gaming & Integrity Policy

MaintainerKit strictly forbids artificial growth tactics:

- **No fake stars, paid engagement, or bot traffic.**
- **No automated download inflation** or CI loops designed to pad npm download counters.
- **No fabricated contributor lists, inflated benchmarks, or unverified adoption claims.**
- **No unsolicited spam** in unrelated repositories' issues or pull requests.

Growth should reflect genuine maintainer utility, honest limitation reporting ([limitations.md](./limitations.md)), and reliable software engineering.
