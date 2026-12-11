import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EXIT_CODES } from '@maintainerkit/shared';
import { runCli } from '@maintainerkit/cli';

const tempDirs: string[] = [];

async function makeTempDir(prefix = 'mk-cli-'): Promise<string> {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await fsp.rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function captureIo() {
  const out: string[] = [];
  const err: string[] = [];
  return {
    io: {
      stdout: (t: string) => out.push(t),
      stderr: (t: string) => err.push(t),
    },
    get stdout() {
      return out.join('\n');
    },
    get stderr() {
      return err.join('\n');
    },
  };
}

describe('CLI Commands, Exit Codes & Generators', () => {
  it('supports scan, check, report, release-check, and rules with proper exit codes', async () => {
    const healthyPath = path.resolve(process.cwd(), 'examples/healthy-ts-lib');
    const riskyPath = path.resolve(process.cwd(), 'examples/risky-node-app');

    const cap1 = captureIo();
    const code1 = await runCli(['scan', '--path', healthyPath, '--format', 'json'], cap1.io);
    expect(code1).toBe(EXIT_CODES.SUCCESS);
    expect(JSON.parse(cap1.stdout).repository.name).toBe('healthy-ts-lib');

    const cap2 = captureIo();
    const code2 = await runCli(['scan', '--path', riskyPath, '--no-color'], cap2.io);
    expect(code2).toBe(EXIT_CODES.BLOCKING_FAILURE);

    const cap3 = captureIo();
    const code3 = await runCli(
      ['check', '--path', healthyPath, '--category', 'documentation', '--format', 'json'],
      cap3.io,
    );
    expect(code3).toBe(EXIT_CODES.SUCCESS);
    const docReport = JSON.parse(cap3.stdout);
    expect(
      docReport.checks.every((c: { category: string }) => c.category === 'documentation'),
    ).toBe(true);

    const outDir = await makeTempDir('mk-rep-');
    const outFile = path.join(outDir, 'report.md');
    const cap4 = captureIo();
    const code4 = await runCli(
      ['report', '--path', healthyPath, '--format', 'markdown', '--output', outFile],
      cap4.io,
    );
    expect(code4).toBe(EXIT_CODES.SUCCESS);
    expect(fs.existsSync(outFile)).toBe(true);

    const cap5 = captureIo();
    const code5 = await runCli(
      ['release-check', '--path', healthyPath, '--format', 'json'],
      cap5.io,
    );
    expect(code5).toBe(EXIT_CODES.SUCCESS);
    expect(JSON.parse(cap5.stdout).version).toBe('1.2.0');

    const cap6 = captureIo();
    const code6 = await runCli(['rules', '--format', 'json'], cap6.io);
    expect(code6).toBe(EXIT_CODES.SUCCESS);
    expect(JSON.parse(cap6.stdout).length).toBeGreaterThanOrEqual(20);

    // Invalid arguments -> exit code 2
    const capInvalid = captureIo();
    const codeInvalid = await runCli(
      ['scan', '--path', '/nonexistent/mk/path/12345'],
      capInvalid.io,
    );
    expect(codeInvalid).toBe(EXIT_CODES.INVALID_ARGS);
  });

  it('init previews by default and never overwrites existing files without --force', async () => {
    const repo = await makeTempDir('mk-init-');
    await fsp.writeFile(path.join(repo, 'CONTRIBUTING.md'), 'CUSTOM EXISTING CONTENT\n', 'utf8');

    const dryCap = captureIo();
    const dryCode = await runCli(['init', '--path', repo], dryCap.io);
    expect(dryCode).toBe(EXIT_CODES.SUCCESS);
    expect(dryCap.stdout).toContain('dry-run');
    expect(fs.existsSync(path.join(repo, 'SECURITY.md'))).toBe(false);

    const writeCap = captureIo();
    const writeCode = await runCli(
      ['init', '--path', repo, '--only', 'contributing', 'security', '--write'],
      writeCap.io,
    );
    expect(writeCode).toBe(EXIT_CODES.SUCCESS);
    expect(fs.existsSync(path.join(repo, 'SECURITY.md'))).toBe(true);
    // Existing CONTRIBUTING.md preserved
    expect(await fsp.readFile(path.join(repo, 'CONTRIBUTING.md'), 'utf8')).toBe(
      'CUSTOM EXISTING CONTENT\n',
    );
  });

  it('generates Conventional Commit changelog drafts and prevents silent overwrites', async () => {
    const repo = await makeTempDir('mk-git-');
    execFileSync('git', ['init'], { cwd: repo, stdio: 'ignore' });
    execFileSync('git', ['config', 'user.email', 'test@example.com'], { cwd: repo });
    execFileSync('git', ['config', 'user.name', 'Test User'], { cwd: repo });

    await fsp.writeFile(path.join(repo, 'a.txt'), '1', 'utf8');
    execFileSync('git', ['add', '.'], { cwd: repo });
    execFileSync('git', ['commit', '-m', 'feat(cli): add scan command'], {
      cwd: repo,
      stdio: 'ignore',
    });

    await fsp.writeFile(path.join(repo, 'b.txt'), '2', 'utf8');
    execFileSync('git', ['add', '.'], { cwd: repo });
    execFileSync('git', ['commit', '-m', 'fix(core): redact secrets in reports'], {
      cwd: repo,
      stdio: 'ignore',
    });

    const cap = captureIo();
    const code = await runCli(['changelog', '--path', repo, '--ver', '0.2.0'], cap.io);
    expect(code).toBe(EXIT_CODES.SUCCESS);
    expect(cap.stdout).toContain('## [0.2.0]');
    expect(cap.stdout).toContain('### Features');
    expect(cap.stdout).toContain('add scan command');
    expect(cap.stdout).toContain('### Bug Fixes');

    // Existing CHANGELOG.md cannot be overwritten without --force
    await fsp.writeFile(path.join(repo, 'CHANGELOG.md'), '# Existing\n', 'utf8');
    const overwriteCap = captureIo();
    const overwriteCode = await runCli(
      ['changelog', '--path', repo, '--write', '--output', 'CHANGELOG.md'],
      overwriteCap.io,
    );
    expect(overwriteCode).toBe(EXIT_CODES.INVALID_ARGS);
    expect(await fsp.readFile(path.join(repo, 'CHANGELOG.md'), 'utf8')).toBe('# Existing\n');
  });
});
