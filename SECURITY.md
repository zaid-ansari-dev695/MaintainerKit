# Security Policy

## Supported Versions

MaintainerKit is currently in pre-release (`0.1.0`). Security fixes apply to the `main` development branch and the latest tagged release once published:

| Version                      | Supported |
| ---------------------------- | --------- |
| `main` (pre-release `0.1.0`) | Yes       |

## Reporting a Vulnerability

**Please do not report security vulnerabilities in public GitHub issues, pull requests, or discussions.**

No standalone personal security email address is published in this repository. Once hosted on GitHub, please report suspected vulnerabilities privately using **GitHub Private Vulnerability Reporting** under the repository's **Security -> Advisories -> Report a vulnerability** page.

If Private Vulnerability Reporting has not yet been enabled by the repository owner, open a minimal public request asking a maintainer to establish a private contact channel—**without** including exploit details, secrets, or reproduction steps.

## What to Include in a Private Report

- A clear description of the vulnerability and affected package or command (`apps/cli`, `apps/github-action`, `packages/*`, or `server.ts`).
- Step-by-step reproduction instructions or a minimal sanitized proof of concept.
- Potential impact (for example: path traversal, secret exposure in reports, unsafe shell invocation, or workflow bypass).
- Suggested fix or mitigation, if available.

## Responsible Disclosure Expectations

- Maintainers aim to acknowledge private reports promptly and work with reporters to verify impact and prepare a fix before public disclosure.
- Please allow reasonable time to investigate, patch, and publish an advisory before disclosing details publicly.

See [docs/security.md](docs/security.md) for MaintainerKit's local-first threat model and recommended GitHub repository security settings.
