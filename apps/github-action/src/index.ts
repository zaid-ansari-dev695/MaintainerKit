import fsp from 'node:fs/promises';
import path from 'node:path';
import * as core from '@actions/core';
import { resolveContainedPath, type CheckCategory, type ScanReport } from '@maintainerkit/shared';
import { loadConfig } from '@maintainerkit/config';
import { CheckRegistry, runChecks, scanRepository } from '@maintainerkit/core';
import { BUILTIN_CHECKS } from '@maintainerkit/checks';
import { formatJsonReport, formatScanMarkdown } from '@maintainerkit/formatters';

export interface ActionInputs {
  path: string;
  config?: string;
  categories?: CheckCategory[];
  failOn: 'blocking' | 'failures' | 'threshold' | 'none';
  failThreshold?: number;
  warningThreshold?: number;
  writeSummary: boolean;
  jsonOutputPath?: string;
  runAudit: boolean;
}

export interface ActionAdapter {
  getInput: (name: string) => string;
  setOutput: (name: string, value: string) => void;
  setFailed: (message: string) => void;
  info: (message: string) => void;
  warning: (message: string) => void;
  writeSummary: (markdown: string) => Promise<void>;
}

const VALID_CATEGORIES = new Set<CheckCategory>([
  'documentation',
  'standards',
  'workflows',
  'dependencies',
  'onboarding',
  'security',
]);

function createDefaultAdapter(): ActionAdapter {
  return {
    getInput: (name) => core.getInput(name),
    setOutput: (name, value) => core.setOutput(name, value),
    setFailed: (message) => core.setFailed(message),
    info: (message) => core.info(message),
    warning: (message) => core.warning(message),
    writeSummary: async (markdown) => {
      await core.summary.addRaw(markdown).write();
    },
  };
}

export function parseActionInputs(adapter: Pick<ActionAdapter, 'getInput'>): ActionInputs {
  const workspace = process.env.GITHUB_WORKSPACE || process.cwd();
  const rawPath = adapter.getInput('path').trim() || '.';
  const targetPath = path.isAbsolute(rawPath)
    ? path.resolve(rawPath)
    : resolveContainedPath(workspace, rawPath);

  const rawConfig = adapter.getInput('config').trim() || undefined;
  const rawCats = adapter.getInput('categories').trim();
  let categories: CheckCategory[] | undefined;
  if (rawCats) {
    const parsed = rawCats
      .split(',')
      .map((s) => s.trim().toLowerCase())
      .filter(Boolean);
    for (const c of parsed) {
      if (!VALID_CATEGORIES.has(c as CheckCategory)) {
        throw new Error(`Invalid GitHub Action input "categories": "${c}"`);
      }
    }
    categories = parsed as CheckCategory[];
  }

  const rawFailOn = (adapter.getInput('fail-on').trim().toLowerCase() ||
    'blocking') as ActionInputs['failOn'];
  if (!['blocking', 'failures', 'threshold', 'none'].includes(rawFailOn)) {
    throw new Error(
      `Invalid "fail-on" value "${rawFailOn}". Expected blocking, failures, threshold, or none.`,
    );
  }

  const rawFailThreshold = adapter.getInput('fail-threshold').trim();
  const failThreshold = rawFailThreshold ? Number(rawFailThreshold) : undefined;
  if (
    failThreshold !== undefined &&
    (!Number.isFinite(failThreshold) || failThreshold < 0 || failThreshold > 100)
  ) {
    throw new Error(`Invalid "fail-threshold" value "${rawFailThreshold}".`);
  }

  const rawWarnThreshold = adapter.getInput('warning-threshold').trim();
  const warningThreshold = rawWarnThreshold ? Number(rawWarnThreshold) : undefined;
  if (
    warningThreshold !== undefined &&
    (!Number.isFinite(warningThreshold) || warningThreshold < 0 || warningThreshold > 100)
  ) {
    throw new Error(`Invalid "warning-threshold" value "${rawWarnThreshold}".`);
  }

  const writeSummaryRaw = adapter.getInput('write-summary').trim().toLowerCase();
  const writeSummary = writeSummaryRaw === '' ? true : writeSummaryRaw === 'true';

  const jsonOutputPath = adapter.getInput('json-output-path').trim() || undefined;
  const runAudit = adapter.getInput('run-audit').trim().toLowerCase() === 'true';

  return {
    path: targetPath,
    config: rawConfig,
    categories,
    failOn: rawFailOn,
    failThreshold,
    warningThreshold,
    writeSummary,
    jsonOutputPath,
    runAudit,
  };
}

export async function runAction(
  adapter: ActionAdapter = createDefaultAdapter(),
): Promise<ScanReport | null> {
  try {
    const inputs = parseActionInputs(adapter);
    const { config } = await loadConfig(inputs.path, inputs.config);

    if (inputs.failThreshold !== undefined) {
      config.scoring.failThreshold = inputs.failThreshold;
    }
    if (inputs.warningThreshold !== undefined) {
      config.scoring.warningThreshold = inputs.warningThreshold;
    }

    const scan = await scanRepository(inputs.path, config);
    const registry = new CheckRegistry();
    registry.registerChecks(BUILTIN_CHECKS, 'builtin');

    const report = await runChecks({
      scan,
      config,
      registry,
      categories: inputs.categories,
      runPackageAudit: inputs.runAudit || config.ecosystems.runPackageAudit,
    });

    adapter.setOutput('score', String(report.score.overall));
    adapter.setOutput('passed-count', String(report.summary.passed));
    adapter.setOutput('warning-count', String(report.summary.warnings));
    adapter.setOutput('failed-count', String(report.summary.failed));
    adapter.setOutput('skipped-count', String(report.summary.skipped));
    adapter.setOutput('blocking-count', String(report.summary.blockingFailures));

    let writtenReportPath = '';
    if (inputs.jsonOutputPath) {
      const safeOut = resolveContainedPath(inputs.path, inputs.jsonOutputPath);
      await fsp.mkdir(path.dirname(safeOut), { recursive: true });
      await fsp.writeFile(safeOut, formatJsonReport(report), 'utf8');
      writtenReportPath = safeOut;
      adapter.info(`MaintainerKit JSON report written to ${safeOut}`);
    }
    adapter.setOutput('report-path', writtenReportPath);

    if (inputs.writeSummary) {
      const md = formatScanMarkdown(report);
      await adapter.writeSummary(md);
    }

    if (report.score.overall < config.scoring.warningThreshold) {
      adapter.warning(
        `MaintainerKit overall score (${report.score.overall}/100) is below warning threshold (${config.scoring.warningThreshold}).`,
      );
    }

    let failureReason: string | null = null;
    if (inputs.failOn === 'blocking') {
      if (report.summary.blockingFailures > 0) {
        failureReason = `MaintainerKit found ${report.summary.blockingFailures} blocking failure(s).`;
      } else if (
        inputs.failThreshold !== undefined &&
        report.score.overall < inputs.failThreshold
      ) {
        failureReason = `MaintainerKit score (${report.score.overall}) is below fail-threshold (${inputs.failThreshold}).`;
      }
    } else if (inputs.failOn === 'failures') {
      if (report.summary.failed > 0) {
        failureReason = `MaintainerKit found ${report.summary.failed} failing check(s).`;
      }
    } else if (inputs.failOn === 'threshold') {
      if (report.score.overall < config.scoring.failThreshold) {
        failureReason = `MaintainerKit score (${report.score.overall}) is below fail-threshold (${config.scoring.failThreshold}).`;
      }
    }

    if (failureReason) {
      adapter.setFailed(failureReason);
    } else {
      adapter.info(
        `MaintainerKit scan completed: ${report.score.overall}/100 (${report.summary.passed} passed, ${report.summary.warnings} warnings, ${report.summary.failed} failed).`,
      );
    }

    return report;
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    adapter.setFailed(`MaintainerKit Action failed: ${msg}`);
    return null;
  }
}

const isActionEntry =
  typeof process !== 'undefined' && Boolean(process.env.GITHUB_ACTIONS) && !process.env.VITEST;

if (isActionEntry) {
  void runAction();
}
