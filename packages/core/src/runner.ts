import {
  redactText,
  safeReadTextFile,
  type CheckCategory,
  type CheckContext,
  type CheckResult,
  type RepositoryScan,
  type ScanReport,
} from '@maintainerkit/shared';
import type { MaintainerKitConfig } from '@maintainerkit/config';
import type { CheckRegistry } from './plugins.js';
import { computeScore } from './scoring.js';

export const TOOL_VERSION = '0.1.0';

export const STANDARD_LIMITATIONS = [
  'Static checks evaluate repository structure, metadata, and patterns; they do not execute repository code or prove runtime correctness.',
  'Workflow analysis inspects local YAML syntax and common security pitfalls; it cannot verify external action source code or organization runner settings.',
  'Local secret heuristic scanning detects common token formats only and may miss custom credentials or produce false positives on test fixtures.',
  'Dependency vulnerability audits are not run unless explicitly enabled and supported by a locally installed package manager.',
];

export interface RunEngineOptions {
  scan: RepositoryScan;
  config: MaintainerKitConfig;
  registry: CheckRegistry;
  categories?: CheckCategory[];
  checkIds?: string[];
  runPackageAudit?: boolean;
}

export async function runChecks(options: RunEngineOptions): Promise<ScanReport> {
  const { scan, config, registry, categories, checkIds } = options;

  const checkContext: CheckContext = {
    scan,
    readFile: (relativePath, maxBytes) =>
      safeReadTextFile(scan.rootPath, relativePath, maxBytes ?? config.scanner.maxFileSizeBytes),
    runPackageAudit: options.runPackageAudit ?? config.ecosystems.runPackageAudit,
    pinnedActionsMode: config.ecosystems.pinnedActionsMode,
    requireLockfile: config.ecosystems.requireLockfile,
  };

  let definitions = registry.getAll();

  if (categories && categories.length > 0) {
    const catSet = new Set(categories);
    definitions = definitions.filter((d) => catSet.has(d.category));
  }

  if (checkIds && checkIds.length > 0) {
    const idSet = new Set(checkIds);
    definitions = definitions.filter((d) => idSet.has(d.id));
  }

  if (config.enabledChecks.length > 0) {
    const enabledSet = new Set(config.enabledChecks);
    definitions = definitions.filter((d) => enabledSet.has(d.id));
  }

  if (config.disabledChecks.length > 0) {
    const disabledSet = new Set(config.disabledChecks);
    definitions = definitions.filter((d) => !disabledSet.has(d.id));
  }

  const results: CheckResult[] = [];

  for (const def of definitions) {
    const overriddenSeverity = config.severityOverrides[def.id] ?? def.defaultSeverity;

    if (def.ecosystems !== 'all' && !def.ecosystems.some((eco) => scan.ecosystems.includes(eco))) {
      results.push({
        id: def.id,
        title: def.title,
        description: def.description,
        category: def.category,
        status: 'skipped',
        severity: overriddenSeverity,
        blocking: false,
        weight: def.weight,
        explanation: `Skipped because detected ecosystems (${scan.ecosystems.join(', ')}) do not include ${def.ecosystems.join(' or ')}.`,
        evidence: [],
        remediation: 'No action needed for this ecosystem.',
        docsUrl: def.docsUrl,
      });
      continue;
    }

    try {
      const outcome = await def.run(checkContext);
      const severity = config.severityOverrides[def.id] ?? outcome.severity ?? def.defaultSeverity;
      const blocking =
        outcome.status === 'fail' ? (outcome.blocking ?? def.blockingByDefault) : false;

      results.push({
        id: def.id,
        title: def.title,
        description: def.description,
        category: def.category,
        status: outcome.status,
        severity,
        blocking,
        weight: def.weight,
        explanation: redactText(outcome.explanation),
        evidence: outcome.evidence.map((item) => ({
          ...item,
          detail: redactText(item.detail),
        })),
        remediation: redactText(outcome.remediation),
        docsUrl: def.docsUrl,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      results.push({
        id: def.id,
        title: def.title,
        description: def.description,
        category: def.category,
        status: 'warning',
        severity: 'low',
        blocking: false,
        weight: def.weight,
        explanation: `Check encountered an internal error and could not complete: ${redactText(msg)}`,
        evidence: [],
        remediation:
          'Verify repository file permissions and malformed manifests, then re-run MaintainerKit.',
        docsUrl: def.docsUrl,
      });
    }
  }

  const { categories: categorySummaries, score } = computeScore(results, config);
  const warnings = results.filter((r) => r.status === 'warning');
  const failures = results.filter((r) => r.status === 'fail');
  const passed = results.filter((r) => r.status === 'pass').length;
  const skipped = results.filter((r) => r.status === 'skipped').length;
  const blockingFailures = failures.filter((f) => f.blocking).length;

  const recommendedFixes = [...failures, ...warnings]
    .sort((a, b) => Number(b.blocking) - Number(a.blocking))
    .map((item) => ({
      checkId: item.id,
      title: item.title,
      severity: item.severity,
      blocking: item.blocking,
      remediation: item.remediation,
    }));

  const limitations = [...STANDARD_LIMITATIONS];
  if (scan.limitsReached) {
    limitations.push(
      `Repository scan stopped after reaching maxFiles (${config.scanner.maxFiles}); some files were not inspected.`,
    );
  }
  if (scan.skippedEntries.length > 0) {
    limitations.push(
      `${scan.skippedEntries.length} file/directory entry(ies) were skipped due to symlinks, permissions, or read limits.`,
    );
  }

  return {
    schemaVersion: '1.0.0',
    tool: {
      name: 'MaintainerKit',
      version: TOOL_VERSION,
    },
    timestamp: new Date().toISOString(),
    repository: {
      name: scan.repositoryName,
      rootPath: scan.rootPath,
      isGitRepo: scan.isGitRepo,
      gitBranch: scan.gitBranch,
      primaryEcosystem: scan.primaryEcosystem,
      ecosystems: scan.ecosystems,
      filesScanned: scan.files.length,
      ignoredCount: scan.ignoredCount,
    },
    score,
    summary: {
      total: results.length,
      applicable: results.length - skipped,
      passed,
      warnings: warnings.length,
      failed: failures.length,
      skipped,
      blockingFailures,
    },
    categories: categorySummaries,
    checks: results,
    warnings,
    failures,
    recommendedFixes,
    limitations,
  };
}
