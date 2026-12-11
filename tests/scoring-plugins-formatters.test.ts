import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '@maintainerkit/config';
import { CheckRegistry, computeScore, runChecks, scanRepository } from '@maintainerkit/core';
import { BUILTIN_CHECKS } from '@maintainerkit/checks';
import {
  formatJsonReport,
  formatScanMarkdown,
  formatScanTerminal,
} from '@maintainerkit/formatters';
import { nodeEnginesPlugin } from '../examples/custom-plugin-example.js';

describe('Scoring, Plugins & Formatters', () => {
  it('excludes skipped checks from score denominator and includes honest disclaimer', () => {
    const { categories, score } = computeScore(
      [
        {
          id: 'doc.1',
          title: 'Doc 1',
          description: 'd',
          category: 'documentation',
          status: 'pass',
          severity: 'medium',
          blocking: false,
          weight: 4,
          explanation: 'ok',
          evidence: [],
          remediation: 'none',
        },
        {
          id: 'doc.2',
          title: 'Doc 2',
          description: 'd',
          category: 'documentation',
          status: 'skipped',
          severity: 'low',
          blocking: false,
          weight: 10,
          explanation: 'skipped',
          evidence: [],
          remediation: 'none',
        },
      ],
      DEFAULT_CONFIG,
    );

    const docCat = categories.find((c) => c.category === 'documentation');
    expect(docCat?.score).toBe(100);
    expect(score.overall).toBe(100);
    expect(score.disclaimer).toContain('not a guarantee');
  });

  it('registers custom plugins and rejects duplicate check IDs', async () => {
    const registry = new CheckRegistry();
    registry.registerChecks(BUILTIN_CHECKS, 'builtin');
    registry.registerPlugin(nodeEnginesPlugin);

    expect(() => registry.registerPlugin(nodeEnginesPlugin)).toThrow(/Duplicate check ID/);

    const repo = path.resolve(process.cwd(), 'examples/healthy-ts-lib');
    const scan = await scanRepository(repo, DEFAULT_CONFIG);
    const report = await runChecks({ scan, config: DEFAULT_CONFIG, registry });
    const pluginResult = report.checks.find((c) => c.id === 'plugin.node.engines-declared');
    expect(pluginResult?.status).toBe('warning');
  });

  it('produces valid JSON, Markdown, and NO_COLOR terminal output', async () => {
    const repo = path.resolve(process.cwd(), 'examples/healthy-ts-lib');
    const scan = await scanRepository(repo, DEFAULT_CONFIG);
    const registry = new CheckRegistry();
    registry.registerChecks(BUILTIN_CHECKS, 'builtin');
    const report = await runChecks({ scan, config: DEFAULT_CONFIG, registry });

    const parsedJson = JSON.parse(formatJsonReport(report));
    expect(parsedJson.schemaVersion).toBe('1.0.0');
    expect(parsedJson.repository.name).toBe('healthy-ts-lib');

    const md = formatScanMarkdown(report);
    expect(md).toContain('# MaintainerKit Report — healthy-ts-lib');
    expect(md).toContain('## Category Breakdown');

    const prevNoColor = process.env.NO_COLOR;
    process.env.NO_COLOR = '1';
    try {
      const term = formatScanTerminal(report);
      expect(term).not.toMatch(/\x1b\[/);
      expect(term).toContain('MaintainerKit Repository Health');
    } finally {
      if (prevNoColor === undefined) delete process.env.NO_COLOR;
      else process.env.NO_COLOR = prevNoColor;
    }
  });
});
