import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { EXIT_CODES, MaintainerKitError } from './exit-codes.js';

export function normalizeRelativePath(inputPath: string): string {
  return inputPath.split(path.sep).join('/').replace(/^\.\//, '');
}

export function isPathInside(parentDir: string, candidatePath: string): boolean {
  const resolvedParent = path.resolve(parentDir);
  const resolvedCandidate = path.resolve(candidatePath);
  const isEqual =
    process.platform === 'win32'
      ? resolvedCandidate.toLowerCase() === resolvedParent.toLowerCase()
      : resolvedCandidate === resolvedParent;
  if (isEqual) {
    return true;
  }
  const rel = path.relative(resolvedParent, resolvedCandidate);
  return rel !== '' && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel);
}

export function resolveContainedPath(rootDir: string, targetPath: string): string {
  if (targetPath.includes('\0')) {
    throw new MaintainerKitError(
      'Path contains null bytes.',
      EXIT_CODES.INVALID_ARGS,
      'INVALID_PATH',
    );
  }
  const resolvedRoot = path.resolve(rootDir);
  const resolvedTarget = path.resolve(resolvedRoot, targetPath);
  if (!isPathInside(resolvedRoot, resolvedTarget)) {
    throw new MaintainerKitError(
      `Path escapes repository root: ${targetPath}`,
      EXIT_CODES.INVALID_ARGS,
      'PATH_TRAVERSAL',
    );
  }
  return resolvedTarget;
}

export function isBinaryBuffer(buf: Buffer): boolean {
  const checkLength = Math.min(buf.length, 4096);
  for (let i = 0; i < checkLength; i++) {
    if (buf[i] === 0) {
      return true;
    }
  }
  return false;
}

export interface SafeReadResult {
  content: string | null;
  truncated: boolean;
  error?: string;
  skippedReason?: string;
}

export async function safeReadTextFile(
  rootDir: string,
  relativePath: string,
  maxBytes = 512 * 1024,
): Promise<SafeReadResult> {
  try {
    const resolvedRoot = await fsp.realpath(rootDir);
    const targetPath = resolveContainedPath(resolvedRoot, relativePath);
    const lstat = await fsp.lstat(targetPath);

    if (lstat.isSymbolicLink()) {
      const realTarget = await fsp.realpath(targetPath);
      if (!isPathInside(resolvedRoot, realTarget)) {
        return {
          content: null,
          truncated: false,
          skippedReason: 'symlink-outside-root',
          error: `Symlink points outside repository root: ${relativePath}`,
        };
      }
    }

    const stat = await fsp.stat(targetPath);
    if (!stat.isFile()) {
      return {
        content: null,
        truncated: false,
        skippedReason: 'not-a-file',
      };
    }

    if (stat.size > maxBytes) {
      const handle = await fsp.open(targetPath, 'r');
      try {
        const buffer = Buffer.alloc(maxBytes);
        const { bytesRead } = await handle.read(buffer, 0, maxBytes, 0);
        const slice = buffer.subarray(0, bytesRead);
        if (isBinaryBuffer(slice)) {
          return {
            content: null,
            truncated: true,
            skippedReason: 'binary-file',
          };
        }
        return {
          content: slice.toString('utf8'),
          truncated: true,
          skippedReason: 'too-large',
        };
      } finally {
        await handle.close();
      }
    }

    const buf = await fsp.readFile(targetPath);
    if (isBinaryBuffer(buf)) {
      return {
        content: null,
        truncated: false,
        skippedReason: 'binary-file',
      };
    }

    return {
      content: buf.toString('utf8'),
      truncated: false,
    };
  } catch (err) {
    const nodeErr = err as NodeJS.ErrnoException;
    if (nodeErr.code === 'ENOENT') {
      return { content: null, truncated: false, skippedReason: 'not-found' };
    }
    if (nodeErr.code === 'EACCES' || nodeErr.code === 'EPERM') {
      return {
        content: null,
        truncated: false,
        skippedReason: 'permission-denied',
        error: `Permission denied reading ${relativePath}`,
      };
    }
    if (err instanceof MaintainerKitError) {
      return {
        content: null,
        truncated: false,
        skippedReason: 'invalid-path',
        error: err.message,
      };
    }
    return {
      content: null,
      truncated: false,
      skippedReason: 'read-error',
      error: nodeErr.message ?? 'Unknown read error',
    };
  }
}

export function pathExistsSync(targetPath: string): boolean {
  try {
    fs.lstatSync(targetPath);
    return true;
  } catch {
    return false;
  }
}
