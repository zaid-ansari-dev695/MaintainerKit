import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  EXIT_CODES,
  isPathInside,
  MaintainerKitError,
  normalizeRelativePath,
  safeReadTextFile,
  type RepositoryScan,
  type ScannedFileEntry,
  type SkippedScanEntry,
} from '@maintainerkit/shared';
import type { MaintainerKitConfig } from '@maintainerkit/config';
import { detectEcosystems, parsePackageManifests } from './ecosystems.js';

export const DEFAULT_IGNORED_DIRS = new Set([
  '.git',
  'node_modules',
  'dist',
  'build',
  'coverage',
  'bin',
  'obj',
  'vendor',
  '.venv',
  'venv',
  '__pycache__',
  '.next',
  '.nuxt',
  '.turbo',
  '.cache',
  'target',
  '.pytest_cache',
  '.mypy_cache',
  '.gradle',
  '.idea',
  '.vs',
  '.playwright-cli',
]);

function matchesExcludePattern(relativePath: string, patterns: string[]): boolean {
  for (const rawPattern of patterns) {
    const pattern = rawPattern.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/+$/, '');
    if (!pattern) continue;

    // Convert simple glob (*, **) to regex safely
    const escaped = pattern
      .replace(/[.+^${}()|[\]\\]/g, '\\$&')
      .replace(/\*\*/g, '::DOUBLE_STAR::')
      .replace(/\*/g, '[^/]*')
      .replace(/::DOUBLE_STAR::/g, '.*');

    const regex = new RegExp(`^${escaped}(?:/.*)?$`);
    if (regex.test(relativePath)) {
      return true;
    }
  }
  return false;
}

function isManifestFile(relPath: string): boolean {
  const base = path.posix.basename(relPath).toLowerCase();
  if (
    base === 'package.json' ||
    base === 'pyproject.toml' ||
    base === 'setup.py' ||
    base === 'cargo.toml' ||
    base === 'go.mod' ||
    base === 'pom.xml' ||
    base === 'build.gradle' ||
    base === 'build.gradle.kts'
  ) {
    return true;
  }
  if (/^requirements.*\.txt$/i.test(base)) return true;
  if (base.endsWith('.csproj') || base.endsWith('.fsproj')) return true;
  return false;
}

function isLockfile(relPath: string): boolean {
  const base = path.posix.basename(relPath).toLowerCase();
  return (
    base === 'package-lock.json' ||
    base === 'yarn.lock' ||
    base === 'pnpm-lock.yaml' ||
    base === 'bun.lock' ||
    base === 'bun.lockb' ||
    base === 'poetry.lock' ||
    base === 'pipfile.lock' ||
    base === 'uv.lock' ||
    base === 'cargo.lock' ||
    base === 'go.sum' ||
    base === 'packages.lock.json'
  );
}

function isDocumentationFile(relPath: string): boolean {
  const lower = relPath.toLowerCase();
  const base = path.posix.basename(lower);
  return (
    base.startsWith('readme') ||
    base.startsWith('contributing') ||
    base.startsWith('code_of_conduct') ||
    base.startsWith('security') ||
    base.startsWith('changelog') ||
    base.startsWith('support') ||
    lower.startsWith('docs/') ||
    lower.endsWith('.md') ||
    lower.endsWith('.mdx')
  );
}

function isTestFile(relPath: string): boolean {
  const lower = relPath.toLowerCase();
  const base = path.posix.basename(lower);
  return (
    lower.includes('/__tests__/') ||
    lower.startsWith('tests/') ||
    lower.startsWith('test/') ||
    lower.includes('.test.') ||
    lower.includes('.spec.') ||
    base.startsWith('test_') ||
    base.endsWith('_test.go') ||
    base.endsWith('_test.py') ||
    base.startsWith('vitest.config.') ||
    base.startsWith('jest.config.') ||
    base === 'pytest.ini'
  );
}

function isWorkflowFile(relPath: string): boolean {
  const lower = relPath.toLowerCase();
  return (
    lower.startsWith('.github/workflows/') && (lower.endsWith('.yml') || lower.endsWith('.yaml'))
  );
}

function isLicenseFile(relPath: string): boolean {
  const base = path.posix.basename(relPath).toLowerCase();
  return (
    base === 'license' || base === 'license.md' || base === 'license.txt' || base === 'copying'
  );
}

async function detectGitInfo(
  rootPath: string,
): Promise<{ isGitRepo: boolean; gitBranch?: string }> {
  const gitDir = path.join(rootPath, '.git');
  try {
    const stat = await fsp.lstat(gitDir);
    if (!stat.isDirectory() && !stat.isFile()) {
      return { isGitRepo: false };
    }
    const headPath = path.join(gitDir, 'HEAD');
    if (fs.existsSync(headPath)) {
      const head = (await fsp.readFile(headPath, 'utf8')).trim();
      const refMatch = head.match(/^ref:\s+refs\/heads\/(.+)$/);
      return {
        isGitRepo: true,
        gitBranch: refMatch?.[1] ?? (head ? head.slice(0, 7) : undefined),
      };
    }
    return { isGitRepo: true };
  } catch {
    return { isGitRepo: false };
  }
}

export async function scanRepository(
  targetPath: string,
  config: MaintainerKitConfig,
): Promise<RepositoryScan> {
  const start = Date.now();
  const resolvedInput = path.resolve(targetPath);

  let rootStat: fs.Stats;
  try {
    rootStat = await fsp.stat(resolvedInput);
  } catch {
    throw new MaintainerKitError(
      `Target path does not exist or cannot be accessed: ${targetPath}`,
      EXIT_CODES.INVALID_ARGS,
      'PATH_NOT_FOUND',
    );
  }

  if (!rootStat.isDirectory()) {
    throw new MaintainerKitError(
      `Target path is not a directory: ${targetPath}`,
      EXIT_CODES.INVALID_ARGS,
      'NOT_A_DIRECTORY',
    );
  }

  const toFsKey = (p: string): string => (process.platform === 'win32' ? p.toLowerCase() : p);
  const rootPath = await fsp.realpath(resolvedInput);
  const repositoryName = path.basename(rootPath);
  const gitInfo = await detectGitInfo(rootPath);

  const files: ScannedFileEntry[] = [];
  const fileSet = new Set<string>();
  const skippedEntries: SkippedScanEntry[] = [];
  const visitedRealDirs = new Set<string>([toFsKey(rootPath)]);

  let ignoredCount = 0;
  let limitsReached = false;

  const queue: string[] = [''];

  while (queue.length > 0) {
    const currentRelDir = queue.shift()!;
    const currentAbsDir = currentRelDir ? path.join(rootPath, currentRelDir) : rootPath;

    let dirEntries: fs.Dirent[];
    try {
      dirEntries = await fsp.readdir(currentAbsDir, { withFileTypes: true });
    } catch (err) {
      const nodeErr = err as NodeJS.ErrnoException;
      skippedEntries.push({
        relativePath: currentRelDir || '.',
        reason:
          nodeErr.code === 'EACCES' || nodeErr.code === 'EPERM'
            ? 'permission-denied'
            : 'read-error',
        detail: nodeErr.message,
      });
      continue;
    }

    dirEntries.sort((a, b) => a.name.localeCompare(b.name));

    for (const entry of dirEntries) {
      if (files.length >= config.scanner.maxFiles) {
        limitsReached = true;
        skippedEntries.push({
          relativePath: currentRelDir || '.',
          reason: 'limit-reached',
          detail: `Stopped scanning after reaching maxFiles limit (${config.scanner.maxFiles}).`,
        });
        queue.length = 0;
        break;
      }

      const relPath = normalizeRelativePath(
        currentRelDir ? path.posix.join(currentRelDir, entry.name) : entry.name,
      );
      const absPath = path.join(currentAbsDir, entry.name);

      if (entry.isDirectory()) {
        if (
          DEFAULT_IGNORED_DIRS.has(entry.name) ||
          matchesExcludePattern(relPath, config.excludePaths)
        ) {
          ignoredCount++;
          continue;
        }
        queue.push(relPath);
        continue;
      }

      if (matchesExcludePattern(relPath, config.excludePaths)) {
        ignoredCount++;
        continue;
      }

      if (entry.isSymbolicLink()) {
        try {
          const realTarget = await fsp.realpath(absPath);
          if (!isPathInside(rootPath, realTarget)) {
            skippedEntries.push({
              relativePath: relPath,
              reason: 'symlink-outside-root',
              detail: 'Skipped symbolic link pointing outside repository root.',
            });
            continue;
          }
          const targetStat = await fsp.stat(realTarget);
          if (targetStat.isDirectory()) {
            const realTargetKey = toFsKey(realTarget);
            if (visitedRealDirs.has(realTargetKey)) {
              skippedEntries.push({
                relativePath: relPath,
                reason: 'symlink-loop',
                detail: 'Skipped symbolic link directory cycle.',
              });
              continue;
            }
            visitedRealDirs.add(realTargetKey);
            queue.push(relPath);
            continue;
          }
          if (targetStat.isFile()) {
            files.push({
              relativePath: relPath,
              sizeBytes: targetStat.size,
              isSymlink: true,
              extension: path.posix.extname(entry.name),
            });
            fileSet.add(relPath);
          }
        } catch (err) {
          skippedEntries.push({
            relativePath: relPath,
            reason: 'read-error',
            detail: err instanceof Error ? err.message : 'Broken symbolic link',
          });
        }
        continue;
      }

      if (entry.isFile()) {
        try {
          const st = await fsp.stat(absPath);
          files.push({
            relativePath: relPath,
            sizeBytes: st.size,
            isSymlink: false,
            extension: path.posix.extname(entry.name),
          });
          fileSet.add(relPath);
        } catch (err) {
          const nodeErr = err as NodeJS.ErrnoException;
          skippedEntries.push({
            relativePath: relPath,
            reason:
              nodeErr.code === 'EACCES' || nodeErr.code === 'EPERM'
                ? 'permission-denied'
                : 'read-error',
            detail: nodeErr.message,
          });
        }
      }
    }
  }

  const manifests = files.map((f) => f.relativePath).filter(isManifestFile);
  const lockfiles = files.map((f) => f.relativePath).filter(isLockfile);
  const documentationFiles = files.map((f) => f.relativePath).filter(isDocumentationFile);
  const testFiles = files.map((f) => f.relativePath).filter(isTestFile);
  const workflowFiles = files.map((f) => f.relativePath).filter(isWorkflowFile);
  const licenseFiles = files.map((f) => f.relativePath).filter(isLicenseFile);

  const { ecosystems, primaryEcosystem } = detectEcosystems(files);
  const packageMetadata = await parsePackageManifests(manifests, (rel) =>
    safeReadTextFile(rootPath, rel, config.scanner.maxFileSizeBytes),
  );

  return {
    rootPath,
    repositoryName,
    isGitRepo: gitInfo.isGitRepo,
    gitBranch: gitInfo.gitBranch,
    ecosystems,
    primaryEcosystem,
    manifests,
    lockfiles,
    documentationFiles,
    testFiles,
    workflowFiles,
    licenseFiles,
    packageMetadata,
    files,
    fileSet,
    ignoredCount,
    skippedEntries,
    scanDurationMs: Date.now() - start,
    limitsReached,
  };
}
