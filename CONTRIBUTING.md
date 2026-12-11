# Contributing to MaintainerKit

Welcome, and thank you for helping improve MaintainerKit.

## Development Environment & Prerequisites

- **Node.js**: `20.0.0` or newer (tested on Node 22)
- **npm**: `10` or newer
- **Git**: Required for changelog generation and release-check tag tests

## Clone & Install

```bash
git clone <repository-url>
cd maintainerkit
npm ci
```

## Build, Test, Format & Lint

Run all verification commands from the repository root:

```bash
# Typecheck all workspace packages, apps, server, and tests
npm run typecheck

# Run ESLint + strict TypeScript checks
npm run lint

# Verify formatting with Prettier
npm run format:check
npm run format

# Run automated unit and integration tests
npm run test

# Build packages, CLI binary, GitHub Action bundle, and workbench UI
npm run build
```

Run the CLI directly from source during development:

```bash
npm run cli -- scan --path .
```

## Branch Naming & Commit Conventions

- **Branch naming**: Use descriptive prefixes such as `feat/<topic>`, `fix/<topic>`, `docs/<topic>`, or `chore/<topic>`.
- **Commit messages**: Use [Conventional Commits](https://www.conventionalcommits.org/) (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`, `chore:`) so changelog generation stays accurate.

## Pull Request Process

1. Fork the repository and create a focused branch from `main`.
2. Implement your change in the appropriate workspace package (`packages/*` or `apps/*`).
3. Add or update tests in `tests/` covering new checks, edge cases, CLI flags, or security boundaries.
4. Update `README.md` or `docs/` whenever user-facing behavior, checks, or configuration options change.
5. Verify `npm run format:check`, `npm run lint`, `npm run typecheck`, `npm run test`, and `npm run build` all pass locally.
6. Open a pull request using the repository pull request template.

## Bug Reporting & Feature Proposals

- **Bug reports**: Open an issue with the Bug Report template, including MaintainerKit version, Node.js version, OS, exact command, expected vs actual behavior, and sanitized logs.
- **Feature proposals**: Open an issue with the Feature Request template explaining the problem, proposed solution, and alternatives.
- **Security vulnerabilities**: Do **not** open a public issue; follow [SECURITY.md](SECURITY.md).
