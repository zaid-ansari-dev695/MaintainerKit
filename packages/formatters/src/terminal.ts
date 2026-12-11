import type {
  CheckResult,
  CheckRuleMetadata,
  ReleaseReadinessReport,
  ScanReport,
} from '@maintainerkit/shared';

export interface TerminalFormatOptions {
  color?: boolean;
  quiet?: boolean;
  verbose?: boolean;
}

interface Palette {
  bold: (s: string) => string;
  dim: (s: string) => string;
  green: (s: string) => string;
  yellow: (s: string) => string;
  red: (s: string) => string;
  cyan: (s: string) => string;
}

export function shouldUseColor(explicitColor?: boolean): boolean {
  if (process.env.NO_COLOR !== undefined && process.env.NO_COLOR !== '') {
    return false;
  }
  if (explicitColor === false) return false;
  if (explicitColor === true) return true;
  return Boolean(process.stdout.isTTY);
}

function createPalette(useColor: boolean): Palette {
  if (!useColor) {
    const id = (s: string) => s;
    return { bold: id, dim: id, green: id, yellow: id, red: id, cyan: id };
  }
  return {
    bold: (s) => `\x1b[1m${s}\x1b[0m`,
    dim: (s) => `\x1b[2m${s}\x1b[0m`,
    green: (s) => `\x1b[32m${s}\x1b[0m`,
    yellow: (s) => `\x1b[33m${s}\x1b[0m`,
    red: (s) => `\x1b[31m${s}\x1b[0m`,
    cyan: (s) => `\x1b[36m${s}\x1b[0m`,
  };
}

function formatFindingBlock(check: CheckResult, p: Palette, verbose: boolean): string[] {
  const tag =
    check.status === 'fail'
      ? p.red(`[FAIL${check.blocking ? ':blocking' : ''}]`)
      : check.status === 'warning'
        ? p.yellow('[WARN]')
        : check.status === 'skipped'
          ? p.dim('[SKIP]')
          : p.green('[PASS]');

  const lines = [`  ${tag} ${p.bold(check.title)} ${p.dim(`(${check.id}, ${check.severity})`)}`];
  lines.push(`         ${check.explanation}`);

  if (check.evidence.length > 0 && (verbose || check.status !== 'pass')) {
    const items = verbose ? check.evidence : check.evidence.slice(0, 3);
    for (const ev of items) {
      const loc = ev.path ? `${ev.path}${ev.line ? `:${ev.line}` : ''} — ` : '';
      lines.push(`         ${p.dim(`• ${loc}${ev.detail}`)}`);
    }
    if (!verbose && check.evidence.length > 3) {
      lines.push(`         ${p.dim(`• ...and ${check.evidence.length - 3} more`)}`);
    }
  }

  if (check.status === 'fail' || check.status === 'warning') {
    lines.push(`         ${p.cyan('Fix:')} ${check.remediation}`);
  }
  return lines;
}

export function formatScanTerminal(
  report: ScanReport,
  options: TerminalFormatOptions = {},
): string {
  const p = createPalette(shouldUseColor(options.color));
  const lines: string[] = [];

  lines.push(p.bold('MaintainerKit Repository Health'));
  lines.push('');
  lines.push(`Repository: ${p.bold(report.repository.name)}`);
  lines.push(
    `Ecosystem:  ${report.repository.primaryEcosystem} (${report.repository.ecosystems.join(', ')})`,
  );
  lines.push(
    `Files:      ${report.repository.filesScanned} scanned (${report.repository.ignoredCount} ignored entries)`,
  );
  lines.push('');

  for (const cat of report.categories) {
    if (cat.totalApplicable === 0) {
      lines.push(`${cat.label.padEnd(23)} ${p.dim('skipped')}`);
      continue;
    }
    const scoreStr = cat.score !== null ? `${cat.score}/100` : 'n/a';
    const counts = `${cat.passed}/${cat.totalApplicable} passed`;
    lines.push(`${cat.label.padEnd(23)} ${counts.padEnd(14)} ${p.dim(`(${scoreStr})`)}`);
  }

  lines.push('');
  const scoreColor =
    report.score.overall >= report.score.warningThreshold
      ? p.green
      : report.summary.blockingFailures > 0
        ? p.red
        : p.yellow;
  lines.push(`Overall:  ${scoreColor(p.bold(`${report.score.overall}/100`))}`);
  lines.push('');
  lines.push(`Warnings: ${report.summary.warnings}`);
  lines.push(
    `Failures: ${report.summary.failed}${report.summary.blockingFailures > 0 ? ` (${report.summary.blockingFailures} blocking)` : ''}`,
  );
  lines.push(`Passed:   ${report.summary.passed}`);
  lines.push(`Skipped:  ${report.summary.skipped}`);

  if (!options.quiet) {
    if (report.failures.length > 0) {
      lines.push('');
      lines.push(p.bold('Failures'));
      for (const check of report.failures) {
        lines.push(...formatFindingBlock(check, p, Boolean(options.verbose)));
      }
    }

    if (report.warnings.length > 0) {
      lines.push('');
      lines.push(p.bold('Warnings'));
      for (const check of report.warnings) {
        lines.push(...formatFindingBlock(check, p, Boolean(options.verbose)));
      }
    }

    if (options.verbose) {
      const passed = report.checks.filter((c) => c.status === 'pass');
      if (passed.length > 0) {
        lines.push('');
        lines.push(p.bold('Passed Checks'));
        for (const check of passed) {
          lines.push(...formatFindingBlock(check, p, true));
        }
      }
    }
  }

  lines.push('');
  lines.push(p.dim(`Note: ${report.score.disclaimer}`));

  return lines.join('\n');
}

export function formatReleaseTerminal(
  report: ReleaseReadinessReport,
  options: TerminalFormatOptions = {},
): string {
  const p = createPalette(shouldUseColor(options.color));
  const lines: string[] = [];

  lines.push(p.bold('MaintainerKit Release Readiness'));
  lines.push('');
  lines.push(`Repository: ${p.bold(report.repositoryName)}`);
  lines.push(`Version:    ${report.version ?? 'not detected'}`);
  lines.push(`Latest Tag: ${report.latestGitTag ?? 'none'}`);
  const statusLabel =
    report.status === 'ready-for-review'
      ? p.green('READY FOR REVIEW')
      : report.status === 'blocked'
        ? p.red('BLOCKED')
        : p.yellow('NEEDS ATTENTION');
  lines.push(`Status:     ${statusLabel}`);
  lines.push('');

  if (report.blockingIssues.length > 0) {
    lines.push(p.red(p.bold('Blocking Issues')));
    for (const item of report.blockingIssues) {
      lines.push(`  [BLOCK] ${item.title}: ${item.explanation}`);
      if (item.remediation) lines.push(`          ${p.cyan('Next:')} ${item.remediation}`);
    }
    lines.push('');
  }

  if (report.warnings.length > 0) {
    lines.push(p.yellow(p.bold('Warnings')));
    for (const item of report.warnings) {
      lines.push(`  [WARN]  ${item.title}: ${item.explanation}`);
      if (item.remediation) lines.push(`          ${p.cyan('Next:')} ${item.remediation}`);
    }
    lines.push('');
  }

  lines.push(p.bold(`Passed Requirements (${report.passedRequirements.length})`));
  for (const item of report.passedRequirements) {
    lines.push(`  ${p.green('[PASS]')}  ${item.title}`);
  }

  lines.push('');
  lines.push(p.dim(`Note: ${report.disclaimer}`));
  return lines.join('\n');
}

export function formatRulesTerminal(
  rules: CheckRuleMetadata[],
  options: TerminalFormatOptions = {},
): string {
  const p = createPalette(shouldUseColor(options.color));
  const lines: string[] = [p.bold(`MaintainerKit Rules (${rules.length})`), ''];

  for (const rule of rules) {
    const eco = rule.ecosystems === 'all' ? 'all' : rule.ecosystems.join(',');
    lines.push(
      `  ${p.cyan(rule.id.padEnd(34))} ${rule.category.padEnd(14)} ${rule.defaultSeverity.padEnd(8)} [${eco}]`,
    );
    lines.push(`    ${p.dim(rule.description)}`);
  }

  return lines.join('\n');
}
