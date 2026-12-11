# Scoring Methodology

MaintainerKit calculates a deterministic, category-weighted repository health score from `0` to `100`.

## Check Scoring

For every **applicable** check (`status !== 'skipped'`):

- `pass`: earns `1.0 * weight`
- `warning`: earns `0.5 * weight`
- `fail`: earns `0.0 * weight`
- `skipped`: excluded from both numerator and denominator so repositories are never penalized for irrelevant ecosystems or disabled optional audits.

Each category score is:

`Math.round((earnedPoints / maxPoints) * 100)`

## Overall Score

The overall score is a weighted average across categories that have at least one applicable check:

| Category               | Default Weight |
| ---------------------- | -------------: |
| Documentation          |             20 |
| Repository standards   |             20 |
| GitHub workflows       |             20 |
| Dependencies           |             15 |
| Contributor onboarding |             10 |
| Security hygiene       |             15 |

## Thresholds & Blocking Failures

- `thresholdPassed` requires **both** `overall >= scoring.failThreshold` and `blockingFailures === 0`.
- Blocking failures come from high-impact issues such as missing `README.md`, missing `LICENSE`, invalid workflow YAML, `permissions: write-all`, `pull_request_target` with PR head checkout, unsafe `run:` interpolation, or secret-like patterns.

## Important Disclaimer

A score of `100/100` reflects passing MaintainerKit's baseline static hygiene checks only. It is **not** proof that a repository is secure, bug-free, compliant, or production-ready.
