import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import esbuild from 'esbuild';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');

const workspaceAliasPlugin = {
  name: 'maintainerkit-workspace-aliases',
  setup(build) {
    const map = {
      '@maintainerkit/shared': path.join(rootDir, 'packages/shared/src/index.ts'),
      '@maintainerkit/config': path.join(rootDir, 'packages/config/src/index.ts'),
      '@maintainerkit/core': path.join(rootDir, 'packages/core/src/index.ts'),
      '@maintainerkit/checks': path.join(rootDir, 'packages/checks/src/index.ts'),
      '@maintainerkit/formatters': path.join(rootDir, 'packages/formatters/src/index.ts'),
    };
    build.onResolve({ filter: /^@maintainerkit\// }, (args) => {
      if (map[args.path]) {
        return { path: map[args.path] };
      }
      return undefined;
    });
  },
};

async function buildLibraryPackages() {
  const packages = ['shared', 'config', 'core', 'checks', 'formatters'];
  for (const pkg of packages) {
    const entry = path.join(rootDir, 'packages', pkg, 'src/index.ts');
    const outfile = path.join(rootDir, 'packages', pkg, 'dist/index.js');
    await fs.mkdir(path.dirname(outfile), { recursive: true });
    await esbuild.build({
      entryPoints: [entry],
      outfile,
      bundle: true,
      platform: 'node',
      format: 'esm',
      target: 'node20',
      sourcemap: true,
      packages: 'external',
      plugins: [workspaceAliasPlugin],
    });
  }
}

async function buildCli() {
  const entry = path.join(rootDir, 'apps/cli/src/index.ts');
  const outfile = path.join(rootDir, 'apps/cli/dist/index.js');
  await fs.mkdir(path.dirname(outfile), { recursive: true });
  await esbuild.build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node20',
    sourcemap: true,
    banner: {
      js: '#!/usr/bin/env node\n',
    },
    packages: 'external',
    plugins: [workspaceAliasPlugin],
  });
  await fs.chmod(outfile, 0o755);
}

async function buildGithubAction() {
  const entry = path.join(rootDir, 'apps/github-action/src/index.ts');
  const outfile = path.join(rootDir, 'apps/github-action/dist/index.cjs');
  await fs.mkdir(path.dirname(outfile), { recursive: true });
  await esbuild.build({
    entryPoints: [entry],
    outfile,
    bundle: true,
    platform: 'node',
    format: 'cjs',
    target: 'node20',
    sourcemap: true,
    // Bundle all dependencies into the Action artifact so node20 runs standalone without npm install
    plugins: [workspaceAliasPlugin],
  });
}

async function main() {
  await buildLibraryPackages();
  await buildCli();
  await buildGithubAction();
  console.log('Built @maintainerkit/* packages, CLI binary, and GitHub Action bundle.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
