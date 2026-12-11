# Known Limitations

MaintainerKit prioritizes honesty and transparency over inflated claims:

1. **Static Analysis Only**: Checks inspect files, manifests, and workflow YAML statically. They cannot prove runtime correctness, test coverage quality, or application security.
2. **GitHub Actions Coverage**: The workflow analyzer catches common high-signal issues (`write-all`, unpinned actions, risky `pull_request_target`, unsafe `run:` interpolations), but cannot evaluate reusable workflow internals or repository runner protections.
3. **Heuristic Secret Detection**: `sec.secrets.heuristic` detects known token prefixes, private key headers, and common assignment patterns. It does not perform entropy-based secret hunting across arbitrary formats and can produce false positives on realistic test fixtures.
4. **Offline Dependency Checks**: By default, dependency checks inspect local manifests and lockfiles only. Vulnerability lookup (`--audit`) requires explicit opt-in, a `package-lock.json`, and an environment where `npm` can reach an advisory registry.
5. **Manifest Parsers**: Python (`pyproject.toml`), Rust (`Cargo.toml`), Go (`go.mod`), .NET (`*.csproj`), and Java (`pom.xml`) parsers extract key metadata via lightweight structural matching rather than executing language build tools.
6. **Changelog History**: `maintainerkit changelog` requires a valid Git repository with accessible commit history (`git` installed on `PATH`).
7. **Tooling Compatibility**: When running on TypeScript 7.x (`typescript@7.0.2`), `typescript-eslint@8.x` does not yet support TS 7 AST parsing, so static TypeScript enforcement relies on `tsc --noEmit` in strict mode (`noUncheckedIndexedAccess`, `noImplicitOverride`, `strict`) while ESLint checks `.mjs`/`.js` scripts.
