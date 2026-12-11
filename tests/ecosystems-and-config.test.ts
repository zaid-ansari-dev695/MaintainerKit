import fsp from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EXIT_CODES, MaintainerKitError } from '@maintainerkit/shared';
import { DEFAULT_CONFIG, loadConfig, validateConfigObject } from '@maintainerkit/config';
import { scanRepository } from '@maintainerkit/core';

const tempDirs: string[] = [];

async function makeTempDir(prefix = 'mk-eco-'): Promise<string> {
  const dir = await fsp.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}

afterEach(async () => {
  while (tempDirs.length > 0) {
    await fsp.rm(tempDirs.pop()!, { recursive: true, force: true });
  }
});

describe('Ecosystems & Configuration', () => {
  it('detects Python, Rust, Go, and .NET repositories accurately', async () => {
    const pyDir = await makeTempDir('mk-py-');
    await fsp.writeFile(
      path.join(pyDir, 'pyproject.toml'),
      '[project]\nname="demo"\nversion="0.1.0"\ndependencies=["httpx"]\n',
    );
    await fsp.writeFile(path.join(pyDir, 'main.py'), 'print("hi")\n');
    const pyScan = await scanRepository(pyDir, DEFAULT_CONFIG);
    expect(pyScan.primaryEcosystem).toBe('python');
    expect(pyScan.packageMetadata[0]?.name).toBe('demo');

    const rustDir = await makeTempDir('mk-rs-');
    await fsp.writeFile(
      path.join(rustDir, 'Cargo.toml'),
      '[package]\nname="crate-demo"\nversion="0.2.0"\n[dependencies]\nserde="1.0"\n',
    );
    await fsp.writeFile(path.join(rustDir, 'lib.rs'), 'pub fn a() {}\n');
    const rustScan = await scanRepository(rustDir, DEFAULT_CONFIG);
    expect(rustScan.primaryEcosystem).toBe('rust');
    expect(rustScan.packageMetadata[0]?.dependenciesCount).toBe(1);

    const goDir = await makeTempDir('mk-go-');
    await fsp.writeFile(path.join(goDir, 'go.mod'), 'module example.com/demo\n\ngo 1.22\n');
    await fsp.writeFile(path.join(goDir, 'main.go'), 'package main\n');
    const goScan = await scanRepository(goDir, DEFAULT_CONFIG);
    expect(goScan.primaryEcosystem).toBe('go');
    expect(goScan.packageMetadata[0]?.name).toBe('example.com/demo');

    const dotnetDir = await makeTempDir('mk-net-');
    await fsp.writeFile(
      path.join(dotnetDir, 'App.csproj'),
      '<Project><PropertyGroup><Version>1.0.0</Version><PackageLicenseExpression>MIT</PackageLicenseExpression></PropertyGroup><ItemGroup><PackageReference Include="Serilog" Version="3.0.0" /></ItemGroup></Project>',
    );
    const dotnetScan = await scanRepository(dotnetDir, DEFAULT_CONFIG);
    expect(dotnetScan.primaryEcosystem).toBe('dotnet');
    expect(dotnetScan.packageMetadata[0]?.license).toBe('MIT');
  });

  it('validates valid and invalid configuration files cleanly', async () => {
    const dir = await makeTempDir('mk-cfg-');
    const validPath = path.join(dir, 'maintainerkit.config.json');
    await fsp.writeFile(
      validPath,
      JSON.stringify({
        excludePaths: ['fixtures/**'],
        scoring: { failThreshold: 60, warningThreshold: 80 },
      }),
    );

    const loaded = await loadConfig(dir);
    expect(loaded.configPath).toBe(validPath);
    expect(loaded.config.scoring.failThreshold).toBe(60);

    // Unknown property fails strict schema
    expect(() => validateConfigObject({ unknownKey: true })).toThrow(MaintainerKitError);

    // Invalid JSON fails with INVALID_ARGS exit code
    await fsp.writeFile(validPath, '{ invalid json', 'utf8');
    await expect(loadConfig(dir)).rejects.toMatchObject({
      exitCode: EXIT_CODES.INVALID_ARGS,
    });
  });
});
