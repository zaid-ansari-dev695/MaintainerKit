import fsp from 'node:fs/promises';
import path from 'node:path';
import { EXIT_CODES, MaintainerKitError, resolveContainedPath } from '@maintainerkit/shared';
import { DEFAULT_CONFIG, MaintainerKitConfigSchema, type MaintainerKitConfig } from './schema.js';

export const DEFAULT_CONFIG_FILENAME = 'maintainerkit.config.json';

export interface LoadedConfigResult {
  config: MaintainerKitConfig;
  configPath: string | null;
  warnings: string[];
}

export function validateConfigObject(raw: unknown): MaintainerKitConfig {
  const parsed = MaintainerKitConfigSchema.safeParse(raw);
  if (!parsed.success) {
    const details = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '<root>'}: ${issue.message}`)
      .join('; ');
    throw new MaintainerKitError(
      `Invalid MaintainerKit configuration: ${details}`,
      EXIT_CODES.INVALID_ARGS,
      'INVALID_CONFIG',
    );
  }
  return parsed.data;
}

export async function loadConfig(
  repoRoot: string,
  explicitConfigPath?: string,
): Promise<LoadedConfigResult> {
  const warnings: string[] = [];
  const resolvedRoot = path.resolve(repoRoot);

  let targetPath: string;
  if (explicitConfigPath) {
    targetPath = path.isAbsolute(explicitConfigPath)
      ? path.resolve(explicitConfigPath)
      : resolveContainedPath(resolvedRoot, explicitConfigPath);

    try {
      await fsp.access(targetPath);
    } catch {
      throw new MaintainerKitError(
        `Configuration file not found: ${explicitConfigPath}`,
        EXIT_CODES.INVALID_ARGS,
        'CONFIG_NOT_FOUND',
      );
    }
  } else {
    targetPath = path.join(resolvedRoot, DEFAULT_CONFIG_FILENAME);
    try {
      await fsp.access(targetPath);
    } catch {
      return {
        config: DEFAULT_CONFIG,
        configPath: null,
        warnings,
      };
    }
  }

  let rawText: string;
  try {
    rawText = await fsp.readFile(targetPath, 'utf8');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new MaintainerKitError(
      `Unable to read configuration file ${targetPath}: ${msg}`,
      EXIT_CODES.INVALID_ARGS,
      'CONFIG_READ_ERROR',
    );
  }

  let parsedJson: unknown;
  try {
    parsedJson = JSON.parse(rawText);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new MaintainerKitError(
      `Invalid JSON in configuration file ${targetPath}: ${msg}`,
      EXIT_CODES.INVALID_ARGS,
      'CONFIG_PARSE_ERROR',
    );
  }

  const config = validateConfigObject(parsedJson);

  if (config.scoring.warningThreshold < config.scoring.failThreshold) {
    warnings.push('scoring.warningThreshold is lower than scoring.failThreshold.');
  }

  return {
    config,
    configPath: targetPath,
    warnings,
  };
}
