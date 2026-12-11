import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  EXIT_CODES,
  MaintainerKitError,
  redactSecretValue,
  redactText,
  resolveContainedPath,
  safeReadTextFile,
} from '@maintainerkit/shared';
import { DEFAULT_CONFIG } from '@maintainerkit/config';
import { CheckRegistry, runChecks, scanRepository } from '@maintainerkit/core';
import { BUILTIN_CHECKS } from '@maintainerkit/checks';
import {
  formatJsonReport,
  formatScanMarkdown,
  formatScanTerminal,
} from '@maintainerkit/formatters';

const tempDirs: string[] = [];

async function makeTempDir(prefix = 'mk-sec-'): Promise<string> {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    const dir = tempDirs.pop()!;
    await fsp.rm(dir, { recursive: true, force: true });
  }
});

describe('Scanner & Security Boundaries', () => {
  it('handles an empty repository cleanly without crashing', async () => {
    const repo = await makeTempDir();
    const scan = await scanRepository(repo, DEFAULT_CONFIG);
    expect(scan.files).toHaveLength(0);
    expect(scan.primaryEcosystem).toBe('generic');

    const registry = new CheckRegistry();
    registry.registerChecks(BUILTIN_CHECKS, 'builtin');
    const report = await runChecks({ scan, config: DEFAULT_CONFIG, registry });

    expect(report.summary.blockingFailures).toBeGreaterThan(0);
    expect(report.score.thresholdPassed).toBe(false);
    expect(report.checks.find((c) => c.id === 'std.readme.exists')?.status).toBe('fail');
  });

  it('rejects path traversal and null bytes in resolveContainedPath', async () => {
    const repo = await makeTempDir();
    expect(() => resolveContainedPath(repo, '../etc/passwd')).toThrow(MaintainerKitError);
    expect(() => resolveContainedPath(repo, 'foo\0bar')).toThrow(MaintainerKitError);
    try {
      resolveContainedPath(repo, '../../outside');
    } catch (err) {
      expect((err as MaintainerKitError).exitCode).toBe(EXIT_CODES.INVALID_ARGS);
    }
  });

  it('skips symlinks pointing outside repository root and directory symlink loops', async () => {
    const repo = await makeTempDir();
    const outside = await makeTempDir('mk-outside-');
    await fsp.writeFile(path.join(outside, 'secret.txt'), 'outside-content', 'utf8');
    await fsp.writeFile(
      path.join(repo, 'README.md'),
      '# Test Repo\n\nA valid description here.',
      'utf8',
    );

    const sub = path.join(repo, 'sub');
    await fsp.mkdir(sub);

    try {
      await fsp.symlink(path.join(outside, 'secret.txt'), path.join(repo, 'escape.txt'));
      await fsp.symlink(repo, path.join(sub, 'loop'));
    } catch {
      // Symlink creation may require privileges on some Windows setups
      return;
    }

    const scan = await scanRepository(repo, DEFAULT_CONFIG);
    expect(scan.fileSet.has('escape.txt')).toBe(false);
    expect(scan.skippedEntries.some((s) => s.reason === 'symlink-outside-root')).toBe(true);
    expect(scan.skippedEntries.some((s) => s.reason === 'symlink-loop')).toBe(true);

    const readEscape = await safeReadTextFile(repo, 'escape.txt');
    expect(readEscape.content).toBeNull();
    expect(readEscape.skippedReason).toBe('symlink-outside-root');
  });

  it('ignores node_modules, dist, .git and custom excludePaths', async () => {
    const repo = await makeTempDir();
    await fsp.mkdir(path.join(repo, 'node_modules/pkg'), { recursive: true });
    await fsp.mkdir(path.join(repo, 'dist'), { recursive: true });
    await fsp.mkdir(path.join(repo, 'fixtures'), { recursive: true });
    await fsp.writeFile(path.join(repo, 'node_modules/pkg/index.js'), 'x', 'utf8');
    await fsp.writeFile(path.join(repo, 'dist/bundle.js'), 'x', 'utf8');
    await fsp.writeFile(path.join(repo, 'fixtures/sample.ts'), 'export const a = 1;', 'utf8');
    await fsp.writeFile(path.join(repo, 'index.ts'), 'export const ok = true;', 'utf8');

    const config = { ...DEFAULT_CONFIG, excludePaths: ['fixtures/**'] };
    const scan = await scanRepository(repo, config);
    expect(scan.fileSet.has('index.ts')).toBe(true);
    expect(scan.fileSet.has('node_modules/pkg/index.js')).toBe(false);
    expect(scan.fileSet.has('dist/bundle.js')).toBe(false);
    expect(scan.fileSet.has('fixtures/sample.ts')).toBe(false);
    expect(scan.ignoredCount).toBeGreaterThanOrEqual(3);
  });

  it('detects secret-like patterns and strictly redacts values across JSON, Markdown, and terminal reports', async () => {
    const repo = await makeTempDir();
    // Build synthetic test token dynamically so static source files never hold raw literal patterns
    const syntheticAws = ['AKIA', 'IOSFODNN7EXAMPLE'].join('');
    const syntheticGh = ['ghp_', '1234567890abcdefghij1234567890'].join('');

    await fsp.writeFile(
      path.join(repo, 'README.md'),
      '# App\n\nA sample project description.',
      'utf8',
    );
    await fsp.writeFile(
      path.join(repo, 'config.ts'),
      `export const aws = "${syntheticAws}";\nexport const gh = "${syntheticGh}";\n`,
      'utf8',
    );

    const scan = await scanRepository(repo, DEFAULT_CONFIG);
    const registry = new CheckRegistry();
    registry.registerChecks(BUILTIN_CHECKS, 'builtin');
    const report = await runChecks({ scan, config: DEFAULT_CONFIG, registry });

    const secretCheck = report.checks.find((c) => c.id === 'sec.secrets.heuristic');
    expect(secretCheck?.status).toBe('fail');
    expect(secretCheck?.blocking).toBe(true);
    expect(secretCheck?.evidence.length).toBeGreaterThanOrEqual(2);

    const jsonText = formatJsonReport(report);
    const mdText = formatScanMarkdown(report);
    const termText = formatScanTerminal(report, { color: false, verbose: true });

    for (const output of [jsonText, mdText, termText]) {
      expect(output).not.toContain(syntheticAws);
      expect(output).not.toContain(syntheticGh);
    }

    expect(redactSecretValue(syntheticAws, 'aws')).not.toContain('IOSFODNN7EXAMPLE');
    expect(redactText(`token=${syntheticGh}`)).not.toContain('abcdefghij');
  });

  it('handles large directories safely by enforcing maxFiles limit', async () => {
    const repo = await makeTempDir();
    for (let i = 0; i < 25; i++) {
      await fsp.writeFile(path.join(repo, `file-${i}.txt`), 'hello', 'utf8');
    }
    const config = {
      ...DEFAULT_CONFIG,
      scanner: { ...DEFAULT_CONFIG.scanner, maxFiles: 12 },
    };
    const scan = await scanRepository(repo, config);
    expect(scan.limitsReached).toBe(true);
    expect(scan.files.length).toBeLessThanOrEqual(12);
  });

  it('handles permission errors safely when unreadable files exist', async () => {
    if (typeof process.getuid === 'function' && process.getuid() === 0) {
      // Root bypasses chmod 000 on Linux containers; verify safeReadTextFile error handling directly
      const repo = await makeTempDir();
      const res = await safeReadTextFile(repo, 'does-not-exist.txt');
      expect(res.content).toBeNull();
      expect(res.skippedReason).toBe('not-found');
      return;
    }

    const repo = await makeTempDir();
    const restricted = path.join(repo, 'restricted.txt');
    await fsp.writeFile(restricted, 'secret', 'utf8');
    await fsp.chmod(restricted, 0o000);

    try {
      const res = await safeReadTextFile(repo, 'restricted.txt');
      expect(res.content).toBeNull();
      expect(res.skippedReason).toBe('permission-denied');
    } finally {
      await fsp.chmod(restricted, 0o600);
      expect(fs.existsSync(restricted)).toBe(true);
    }
  });
});
