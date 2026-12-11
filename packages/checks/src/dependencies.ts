import { execFileSync } from 'node:child_process';
import type { CheckDefinition, CheckEvidence } from '@maintainerkit/shared';

export const dependencyChecks: CheckDefinition[] = [
  {
    id: 'dep.manifest.present',
    title: 'Dependency manifest exists',
    description: 'Verifies that ecosystem-appropriate dependency manifests exist where applicable.',
    category: 'dependencies',
    ecosystems: ['node', 'typescript', 'javascript', 'python', 'rust', 'go', 'dotnet', 'java'],
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 3,
    docsUrl: 'docs/checks.md#depmanifestpresent',
    run: async ({ scan }) => {
      if (scan.manifests.length > 0) {
        return {
          status: 'pass',
          explanation: `Found ${scan.manifests.length} dependency manifest(s): ${scan.manifests.join(', ')}.`,
          evidence: scan.manifests.map((m) => ({ path: m, detail: 'Dependency manifest' })),
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'warning',
        explanation: `Detected ecosystem(s) (${scan.ecosystems.join(', ')}) without a standard package manifest.`,
        evidence: [],
        remediation:
          'Add the standard dependency manifest for your ecosystem (e.g. package.json, pyproject.toml, Cargo.toml, go.mod).',
      };
    },
  },
  {
    id: 'dep.lockfile.present',
    title: 'Dependency lockfile exists',
    description:
      'Checks for a lockfile to enable reproducible installs when dependencies are declared.',
    category: 'dependencies',
    ecosystems: ['node', 'typescript', 'javascript', 'python', 'rust', 'go', 'dotnet'],
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 3,
    docsUrl: 'docs/checks.md#deplockfilepresent',
    run: async ({ scan, requireLockfile }) => {
      if (!requireLockfile) {
        return {
          status: 'skipped',
          explanation: 'Skipped because ecosystems.requireLockfile is disabled in configuration.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }

      const totalDeclaredDeps = scan.packageMetadata.reduce(
        (sum, m) => sum + m.dependenciesCount + m.devDependenciesCount,
        0,
      );

      if (scan.manifests.length === 0) {
        return {
          status: 'skipped',
          explanation: 'Skipped because no dependency manifests were found.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }

      if (totalDeclaredDeps === 0 && scan.lockfiles.length === 0) {
        return {
          status: 'pass',
          explanation: 'Manifest declares zero dependencies; lockfile is optional.',
          evidence: scan.manifests.map((m) => ({ path: m, detail: '0 declared dependencies' })),
          remediation: 'No action needed.',
        };
      }

      if (scan.lockfiles.length > 0) {
        return {
          status: 'pass',
          explanation: `Found lockfile(s): ${scan.lockfiles.join(', ')}.`,
          evidence: scan.lockfiles.map((l) => ({ path: l, detail: 'Lockfile present' })),
          remediation: 'No action needed.',
        };
      }

      return {
        status: 'warning',
        explanation: `Found ${totalDeclaredDeps} declared dependency entries across ${scan.manifests.join(', ')}, but no lockfile was detected.`,
        evidence: scan.manifests.map((m) => ({
          path: m,
          detail: 'Missing corresponding lockfile',
        })),
        remediation:
          'Commit a lockfile (e.g. package-lock.json, pnpm-lock.yaml, Cargo.lock, go.sum, uv.lock) for reproducible builds.',
      };
    },
  },
  {
    id: 'dep.manifest.consistency',
    title: 'Dependency manifests are valid and consistent',
    description:
      'Checks for malformed manifests, wildcard dependency ranges, and lockfile name mismatches.',
    category: 'dependencies',
    ecosystems: ['node', 'typescript', 'javascript', 'python', 'rust', 'go', 'dotnet', 'java'],
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 3,
    docsUrl: 'docs/checks.md#depmanifestconsistency',
    run: async ({ scan, readFile }) => {
      if (scan.manifests.length === 0) {
        return {
          status: 'skipped',
          explanation: 'Skipped because no dependency manifests were found.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }

      const issues: CheckEvidence[] = [];
      let hasBlockingParseError = false;

      for (const meta of scan.packageMetadata) {
        if (meta.parseError) {
          hasBlockingParseError = true;
          issues.push({ path: meta.manifestPath, detail: `Parse error: ${meta.parseError}` });
          continue;
        }

        if (meta.ecosystem === 'node') {
          const { content } = await readFile(meta.manifestPath);
          if (content) {
            try {
              const pkg = JSON.parse(content) as Record<string, unknown>;
              const checkDeps = (section: unknown, label: string) => {
                if (!section || typeof section !== 'object') return;
                for (const [dep, range] of Object.entries(section as Record<string, unknown>)) {
                  if (range === '*' || range === 'latest') {
                    issues.push({
                      path: meta.manifestPath,
                      detail: `${label} "${dep}" uses unpinned range "${String(range)}"`,
                    });
                  }
                }
              };
              checkDeps(pkg.dependencies, 'dependency');
              checkDeps(pkg.devDependencies, 'devDependency');
            } catch {
              // already handled by meta.parseError
            }
          }
        }
      }

      // Check package-lock.json consistency with root package.json
      if (scan.fileSet.has('package.json') && scan.fileSet.has('package-lock.json')) {
        const pkgMeta = scan.packageMetadata.find((m) => m.manifestPath === 'package.json');
        const lockRead = await readFile('package-lock.json', 1024 * 1024);
        if (lockRead.content && pkgMeta?.name) {
          try {
            const lockJson = JSON.parse(lockRead.content) as Record<string, unknown>;
            if (typeof lockJson.name === 'string' && lockJson.name !== pkgMeta.name) {
              issues.push({
                path: 'package-lock.json',
                detail: `Lockfile name "${lockJson.name}" does not match package.json name "${pkgMeta.name}".`,
              });
            }
          } catch {
            issues.push({
              path: 'package-lock.json',
              detail: 'package-lock.json contains invalid JSON.',
            });
          }
        }
      }

      if (hasBlockingParseError) {
        return {
          status: 'fail',
          blocking: true,
          explanation: 'One or more package manifests failed to parse.',
          evidence: issues,
          remediation: 'Fix syntax errors in the affected manifest files.',
        };
      }

      if (issues.length > 0) {
        return {
          status: 'warning',
          explanation: `Found ${issues.length} dependency consistency warning(s).`,
          evidence: issues,
          remediation:
            'Pin wildcard dependency ranges to semver ranges and regenerate stale lockfiles.',
        };
      }

      return {
        status: 'pass',
        explanation: `Validated ${scan.packageMetadata.length} dependency manifest(s) with no syntax or consistency issues.`,
        evidence: scan.packageMetadata.map((m) => ({
          path: m.manifestPath,
          detail: 'Consistent manifest',
        })),
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'dep.audit.optional',
    title: 'Optional package-manager advisory audit',
    description:
      'Runs local package-manager audit (e.g. npm audit --ignore-scripts) only when explicitly enabled.',
    category: 'dependencies',
    ecosystems: ['node', 'typescript', 'javascript'],
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#depauditoptional',
    run: async ({ scan, runPackageAudit }) => {
      if (!runPackageAudit) {
        return {
          status: 'skipped',
          explanation:
            'Skipped: external package-manager audits are disabled by default. Enable `ecosystems.runPackageAudit` or pass `--audit` to run `npm audit --json --ignore-scripts`.',
          evidence: [],
          remediation:
            'Pass `--audit` when online and using npm if you want advisory lookup included.',
        };
      }

      if (!scan.fileSet.has('package-lock.json')) {
        return {
          status: 'skipped',
          explanation: 'Skipped npm audit because package-lock.json is not present.',
          evidence: [],
          remediation: 'Generate package-lock.json if you want to run `npm audit`.',
        };
      }

      try {
        const npmBin = process.platform === 'win32' ? 'npm.cmd' : 'npm';
        const output = execFileSync(npmBin, ['audit', '--json', '--ignore-scripts'], {
          cwd: scan.rootPath,
          encoding: 'utf8',
          stdio: ['ignore', 'pipe', 'pipe'],
          shell: process.platform === 'win32',
          timeout: 15000,
        });
        const parsed = JSON.parse(output) as {
          metadata?: { vulnerabilities?: Record<string, number> };
        };
        const vulns = parsed.metadata?.vulnerabilities ?? {};
        const total =
          (vulns.critical ?? 0) + (vulns.high ?? 0) + (vulns.moderate ?? 0) + (vulns.low ?? 0);
        return {
          status: total > 0 ? 'warning' : 'pass',
          explanation:
            total > 0
              ? `npm audit reported ${total} advisory finding(s) (critical: ${vulns.critical ?? 0}, high: ${vulns.high ?? 0}, moderate: ${vulns.moderate ?? 0}).`
              : 'npm audit reported zero known vulnerabilities.',
          evidence: [{ path: 'package-lock.json', detail: `npm audit total=${total}` }],
          remediation:
            total > 0
              ? 'Review `npm audit` output and upgrade affected packages.'
              : 'No action needed.',
        };
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        return {
          status: 'warning',
          explanation: `Optional npm audit could not complete (offline or registry unavailable): ${msg.slice(0, 160)}`,
          evidence: [],
          remediation: 'Run `npm audit` manually in an environment with registry access.',
        };
      }
    },
  },
];
