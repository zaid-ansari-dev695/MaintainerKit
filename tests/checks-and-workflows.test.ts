import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG } from '@maintainerkit/config';
import { CheckRegistry, runChecks, scanRepository } from '@maintainerkit/core';
import { BUILTIN_CHECKS } from '@maintainerkit/checks';

const tempDirs: string[] = [];

async function makeTempDir(prefix = 'mk-chk-'): Promise<string> {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await fsp.rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('Built-in Checks & Workflow Analyzer', () => {
  it('passes baseline checks on examples/healthy-ts-lib', async () => {
    const repo = path.resolve(process.cwd(), 'examples/healthy-ts-lib');
    const scan = await scanRepository(repo, DEFAULT_CONFIG);
    const registry = new CheckRegistry();
    registry.registerChecks(BUILTIN_CHECKS, 'builtin');
    const report = await runChecks({ scan, config: DEFAULT_CONFIG, registry });

    expect(report.summary.blockingFailures).toBe(0);
    expect(report.score.overall).toBeGreaterThanOrEqual(80);
    expect(report.checks.find((c) => c.id === 'std.license.identified')?.status).toBe('pass');
    expect(report.checks.find((c) => c.id === 'gh.workflows.pinned-actions')?.status).toBe('pass');
    expect(report.checks.find((c) => c.id === 'dep.audit.optional')?.status).toBe('skipped');
  });

  it('flags risky workflow issues, malformed package.json, and broken Markdown links', async () => {
    const riskyRepo = path.resolve(process.cwd(), 'examples/risky-node-app');
    const scan = await scanRepository(riskyRepo, DEFAULT_CONFIG);
    const registry = new CheckRegistry();
    registry.registerChecks(BUILTIN_CHECKS, 'builtin');
    const report = await runChecks({ scan, config: DEFAULT_CONFIG, registry });

    expect(report.checks.find((c) => c.id === 'gh.workflows.permissions')?.status).toBe('fail');
    expect(report.checks.find((c) => c.id === 'gh.workflows.pull-request-target')?.status).toBe(
      'fail',
    );
    expect(report.checks.find((c) => c.id === 'gh.workflows.script-interpolation')?.status).toBe(
      'fail',
    );
    expect(report.checks.find((c) => c.id === 'gh.workflows.pinned-actions')?.status).toBe('fail');
    expect(report.checks.find((c) => c.id === 'dep.manifest.consistency')?.status).toBe('warning');

    // Also test invalid YAML and broken markdown links in an isolated fixture
    const temp = await makeTempDir();
    await fsp.mkdir(path.join(temp, '.github/workflows'), { recursive: true });
    await fsp.writeFile(
      path.join(temp, '.github/workflows/broken.yml'),
      'name: Broken\non: [push\njobs:\n',
      'utf8',
    );
    await fsp.writeFile(
      path.join(temp, 'README.md'),
      '# Sample\n\nDescription paragraph for testing links.\n\nSee [Missing](./docs/missing.md) and [Empty]().\n',
      'utf8',
    );
    await fsp.writeFile(path.join(temp, 'package.json'), '{ malformed json', 'utf8');

    const tempScan = await scanRepository(temp, DEFAULT_CONFIG);
    const tempReport = await runChecks({ scan: tempScan, config: DEFAULT_CONFIG, registry });

    expect(tempReport.checks.find((c) => c.id === 'gh.workflows.valid-yaml')?.status).toBe('fail');
    expect(tempReport.checks.find((c) => c.id === 'std.docs.links')?.status).toBe('warning');
    expect(tempReport.checks.find((c) => c.id === 'std.package.metadata')?.status).toBe('fail');
  });

  it('skips irrelevant Node checks on Python-only repo without penalizing score', async () => {
    const pyRepo = path.resolve(process.cwd(), 'examples/minimal-python-app');
    const scan = await scanRepository(pyRepo, DEFAULT_CONFIG);
    const registry = new CheckRegistry();
    registry.registerChecks(BUILTIN_CHECKS, 'builtin');
    const report = await runChecks({ scan, config: DEFAULT_CONFIG, registry });

    expect(report.checks.find((c) => c.id === 'dep.audit.optional')?.status).toBe('skipped');
    expect(report.summary.skipped).toBeGreaterThanOrEqual(1);
  });
});
