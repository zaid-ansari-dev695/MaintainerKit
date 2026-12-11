# Installation

## Requirements

- **Node.js**: Version 20 or newer (tested on Node 20 LTS and Node 22 LTS).
- **Operating Systems**: Linux, macOS, and Windows.
- **Git**: Optional, required only for `changelog` generation and Git tag comparison in `release-check`.

## Local Workspace Setup

MaintainerKit is currently pre-release (`0.1.0`, not yet published to npm). Install and run directly from the source repository:

```bash
npm ci
npm run build
```

For local development when updating dependencies without `npm ci`, use `npm install`.

After building, you can run the compiled CLI directly:

```bash
node ./apps/cli/dist/index.js --help
```

Or invoke via npm script during development:

```bash
npm run cli -- scan --path .
```

## Global / Linked CLI Usage

To test the `maintainerkit` binary globally in your local environment:

```bash
npm link
maintainerkit --version
```

## Troubleshooting

- **Missing build artifacts**: If `node ./apps/cli/dist/index.js` reports module-not-found errors, run `npm run build:packages`.
- **No color in CI logs**: MaintainerKit automatically respects `NO_COLOR` and non-TTY output streams.

For additional solutions, see the [Troubleshooting Guide](./troubleshooting.md).
