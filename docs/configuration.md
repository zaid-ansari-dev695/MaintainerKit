# Configuration Reference

MaintainerKit looks for `maintainerkit.config.json` in the target repository root, or at the path passed via `--config <file>`. All fields are validated with Zod (`@maintainerkit/config`). Invalid configurations fail fast with exit code `2`.

Never store API keys, tokens, or credentials in `maintainerkit.config.json`.

## Example Configuration

See [maintainerkit.config.example.json](../maintainerkit.config.example.json):

```json
{
  "excludePaths": ["fixtures/**", "vendor/**", "examples/**"],
  "enabledChecks": [],
  "disabledChecks": [],
  "severityOverrides": {
    "std.editorconfig.exists": "info",
    "gh.workflows.pinned-actions": "medium"
  },
  "scoring": {
    "weights": {
      "documentation": 20,
      "standards": 20,
      "workflows": 20,
      "dependencies": 15,
      "onboarding": 10,
      "security": 15
    },
    "failThreshold": 0,
    "warningThreshold": 70
  },
  "output": {
    "format": "terminal",
    "color": true,
    "verbose": false
  },
  "ecosystems": {
    "runPackageAudit": false,
    "requireLockfile": true,
    "pinnedActionsMode": "warn-unpinned"
  }
}
```

## Field Reference

- `excludePaths`: Relative glob patterns (`*`, `**`) ignored during scanning.
- `enabledChecks`: When non-empty, restricts execution to the listed check IDs.
- `disabledChecks`: Check IDs excluded from execution.
- `severityOverrides`: Map of `<checkId>` to `info | low | medium | high | critical`.
- `scoring.weights`: Per-category weights (`documentation`, `standards`, `workflows`, `dependencies`, `onboarding`, `security`).
- `scoring.failThreshold`: Minimum overall score (`0-100`) required to exit `0`.
- `scoring.warningThreshold`: Score threshold below which warnings are surfaced in CI/Action annotations.
- `ecosystems.runPackageAudit`: Defaults to `false`. When `true`, allows running `npm audit --json --ignore-scripts` if `package-lock.json` is present.
- `ecosystems.requireLockfile`: Defaults to `true`.
- `ecosystems.pinnedActionsMode`: `warn-unpinned` (default), `strict-sha` (fail on non-SHA tags), or `ignore`.
- `scanner.maxFileSizeBytes`: Maximum bytes read per text file (default `524288`).
- `scanner.maxFiles`: Maximum files traversed per repository (default `15000`).
