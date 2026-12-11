import type { ReleaseReadinessReport, ScanReport } from '@maintainerkit/shared';

function escapeMd(text: string): string {
  return text.replace(/\|/g, '\\|').replace(/\n/g, ' ');
}

export function formatScanMarkdown(report: ScanReport): string {
  const lines: string[] = [];

  lines.push(`# MaintainerKit Report — ${report.repository.name}`);
  lines.push('');
  lines.push(`- **Timestamp:** ${report.timestamp}`);
  lines.push(
    `- **Primary Ecosystem:** ${report.repository.primaryEcosystem} (${report.repository.ecosystems.join(', ')})`,
  );
  lines.push(
    `- **Files Scanned:** ${report.repository.filesScanned} (${report.repository.ignoredCount} ignored)`,
  );
  lines.push(`- **Overall Score:** ${report.score.overall}/100`);
  lines.push(
    `- **Totals:** ${report.summary.passed} passed · ${report.summary.warnings} warnings · ${report.summary.failed} failures (${report.summary.blockingFailures} blocking) · ${report.summary.skipped} skipped`,
  );
  lines.push('');
  lines.push(`> ${report.score.disclaimer}`);
  lines.push('');
  lines.push('## Category Breakdown');
  lines.push('');
  lines.push('| Category | Passed | Warnings | Failed | Skipped | Score |');
  lines.push('| --- | ---: | ---: | ---: | ---: | ---: |');

  for (const cat of report.categories) {
    const scoreText = cat.score !== null ? `${cat.score}/100` : 'skipped';
    lines.push(
      `| ${cat.label} | ${cat.passed} | ${cat.warnings} | ${cat.failed} | ${cat.skipped} | ${scoreText} |`,
    );
  }
  lines.push('');

  if (report.failures.length > 0) {
    lines.push('## Failures');
    lines.push('');
    for (const f of report.failures) {
      lines.push(`### ${f.title} (\`${f.id}\`)`);
      lines.push('');
      lines.push(`- **Severity:** ${f.severity}${f.blocking ? ' (blocking)' : ''}`);
      lines.push(`- **Explanation:** ${f.explanation}`);
      if (f.evidence.length > 0) {
        lines.push('- **Evidence:**');
        for (const ev of f.evidence) {
          const loc = ev.path ? `\`${ev.path}${ev.line ? `:${ev.line}` : ''}\`: ` : '';
          lines.push(`  - ${loc}${ev.detail}`);
        }
      }
      lines.push(`- **Recommended Fix:** ${f.remediation}`);
      lines.push('');
    }
  }

  if (report.warnings.length > 0) {
    lines.push('## Warnings');
    lines.push('');
    for (const w of report.warnings) {
      lines.push(`### ${w.title} (\`${w.id}\`)`);
      lines.push('');
      lines.push(`- **Severity:** ${w.severity}`);
      lines.push(`- **Explanation:** ${w.explanation}`);
      if (w.evidence.length > 0) {
        lines.push('- **Evidence:**');
        for (const ev of w.evidence.slice(0, 8)) {
          const loc = ev.path ? `\`${ev.path}${ev.line ? `:${ev.line}` : ''}\`: ` : '';
          lines.push(`  - ${loc}${ev.detail}`);
        }
      }
      lines.push(`- **Recommended Fix:** ${w.remediation}`);
      lines.push('');
    }
  }

  lines.push('## All Checks Summary');
  lines.push('');
  lines.push('| Check ID | Title | Category | Status | Severity |');
  lines.push('| --- | --- | --- | --- | --- |');
  for (const c of report.checks) {
    lines.push(
      `| \`${c.id}\` | ${escapeMd(c.title)} | ${c.category} | ${c.status} | ${c.severity} |`,
    );
  }
  lines.push('');

  lines.push('## Scanner Limitations');
  lines.push('');
  for (const lim of report.limitations) {
    lines.push(`- ${lim}`);
  }
  lines.push('');

  return lines.join('\n');
}

export function formatReleaseMarkdown(report: ReleaseReadinessReport): string {
  const lines: string[] = [];
  lines.push(`# Release Readiness — ${report.repositoryName}`);
  lines.push('');
  lines.push(`- **Status:** ${report.status}`);
  lines.push(`- **Version:** ${report.version ?? 'not detected'}`);
  lines.push(`- **Latest Git Tag:** ${report.latestGitTag ?? 'none'}`);
  lines.push(
    `- **Summary:** ${report.summary.passed} passed · ${report.summary.warnings} warnings · ${report.summary.blocking} blocking · ${report.summary.skipped} skipped`,
  );
  lines.push('');

  if (report.blockingIssues.length > 0) {
    lines.push('## Blocking Issues');
    lines.push('');
    for (const b of report.blockingIssues) {
      lines.push(
        `- **${b.title}**: ${b.explanation}${b.remediation ? ` _Fix: ${b.remediation}_` : ''}`,
      );
    }
    lines.push('');
  }

  if (report.warnings.length > 0) {
    lines.push('## Warnings');
    lines.push('');
    for (const w of report.warnings) {
      lines.push(
        `- **${w.title}**: ${w.explanation}${w.remediation ? ` _Next: ${w.remediation}_` : ''}`,
      );
    }
    lines.push('');
  }

  lines.push('## Recommended Next Steps');
  lines.push('');
  for (const step of report.recommendedNextSteps) {
    lines.push(`1. ${step}`);
  }
  lines.push('');
  lines.push(`> ${report.disclaimer}`);
  lines.push('');
  return lines.join('\n');
}
