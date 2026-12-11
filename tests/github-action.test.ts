import fs from 'node:fs';
import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { runAction, type ActionAdapter } from '@maintainerkit/github-action';

const tempDirs: string[] = [];

async function makeTempDir(prefix = 'mk-act-'): Promise<string> {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await fsp.rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

function createMockAdapter(inputs: Record<string, string>) {
  const outputs: Record<string, string> = {};
  const failures: string[] = [];
  const warnings: string[] = [];
  const summaries: string[] = [];

  const adapter: ActionAdapter = {
    getInput: (name) => inputs[name] ?? '',
    setOutput: (name, value) => {
      outputs[name] = value;
    },
    setFailed: (msg) => {
      failures.push(msg);
    },
    info: () => {},
    warning: (msg) => {
      warnings.push(msg);
    },
    writeSummary: async (md) => {
      summaries.push(md);
    },
  };

  return { adapter, outputs, failures, warnings, summaries };
}

describe('GitHub Action Runner', () => {
  it('sets outputs, writes JSON report and Markdown summary for healthy repository', async () => {
    const tmp = await makeTempDir();
    const healthySrc = path.resolve(process.cwd(), 'examples/healthy-ts-lib');
    await fsp.cp(healthySrc, tmp, { recursive: true });

    const mock = createMockAdapter({
      path: tmp,
      'fail-on': 'blocking',
      'write-summary': 'true',
      'json-output-path': 'mk-report.json',
    });

    const report = await runAction(mock.adapter);
    expect(report).not.toBeNull();
    expect(mock.failures).toHaveLength(0);
    expect(Number(mock.outputs.score)).toBeGreaterThanOrEqual(80);
    expect(mock.outputs['blocking-count']).toBe('0');
    expect(mock.summaries[0]).toContain('# MaintainerKit Report');
    expect(fs.existsSync(path.join(tmp, 'mk-report.json'))).toBe(true);
  });

  it('respects fail-on=blocking vs fail-on=none on risky repository', async () => {
    const riskyPath = path.resolve(process.cwd(), 'examples/risky-node-app');

    const failMock = createMockAdapter({
      path: riskyPath,
      'fail-on': 'blocking',
      'write-summary': 'false',
    });
    await runAction(failMock.adapter);
    expect(failMock.failures.length).toBe(1);
    expect(Number(failMock.outputs['blocking-count'])).toBeGreaterThan(0);

    const passMock = createMockAdapter({
      path: riskyPath,
      'fail-on': 'none',
      'write-summary': 'false',
    });
    await runAction(passMock.adapter);
    expect(passMock.failures).toHaveLength(0);
  });
});
