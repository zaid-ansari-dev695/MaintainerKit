import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import {
  EXIT_CODES,
  MaintainerKitError,
  resolveContainedPath,
  type ChangelogCommit,
  type ChangelogDraft,
} from '@maintainerkit/shared';

const SECTION_TITLES: Record<string, string> = {
  breaking: 'Breaking Changes',
  feat: 'Features',
  fix: 'Bug Fixes',
  perf: 'Performance Improvements',
  refactor: 'Refactoring',
  docs: 'Documentation',
  test: 'Tests',
  build: 'Build & Dependencies',
  ci: 'CI & Workflows',
  chore: 'Maintenance',
  other: 'Other Changes',
};

const SECTION_ORDER = [
  'breaking',
  'feat',
  'fix',
  'perf',
  'refactor',
  'docs',
  'test',
  'build',
  'ci',
  'chore',
  'other',
];

export interface ChangelogOptions {
  fromRef?: string;
  toRef?: string;
  version?: string;
  date?: string;
  limit?: number;
  outputPath?: string;
  write?: boolean;
  force?: boolean;
}

function parseCommitSubject(
  subject: string,
  body: string,
): {
  type: string;
  scope?: string;
  description: string;
  breaking: boolean;
} {
  const match = subject.match(/^([a-zA-Z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/);
  const hasBreakingBody = /BREAKING CHANGE:/i.test(body);

  if (!match) {
    return {
      type: 'other',
      description: subject.trim(),
      breaking: hasBreakingBody,
    };
  }

  const rawType = (match[1] ?? 'other').toLowerCase();
  const knownType = rawType in SECTION_TITLES ? rawType : 'other';
  return {
    type: knownType,
    scope: match[2]?.trim(),
    description: (match[4] ?? subject).trim(),
    breaking: Boolean(match[3]) || hasBreakingBody,
  };
}

export async function generateChangelog(
  repoRoot: string,
  options: ChangelogOptions = {},
): Promise<ChangelogDraft> {
  const resolvedRoot = path.resolve(repoRoot);
  const toRef = options.toRef?.trim() || 'HEAD';
  const version = options.version?.trim() || 'Unreleased';
  const date = options.date?.trim() || new Date().toISOString().slice(0, 10);
  const limit = options.limit ?? 100;

  // Validate git refs safely (reject option injection starting with '-')
  if (options.fromRef && options.fromRef.startsWith('-')) {
    throw new MaintainerKitError(
      'Invalid Git reference for --from.',
      EXIT_CODES.INVALID_ARGS,
      'INVALID_REF',
    );
  }
  if (toRef.startsWith('-')) {
    throw new MaintainerKitError(
      'Invalid Git reference for --to.',
      EXIT_CODES.INVALID_ARGS,
      'INVALID_REF',
    );
  }

  const rangeArg = options.fromRef ? `${options.fromRef}..${toRef}` : toRef;
  const format = '%H%x1f%h%x1f%ad%x1f%an%x1f%s%x1f%b%x1e';

  let rawLog = '';
  try {
    rawLog = execFileSync(
      'git',
      ['log', rangeArg, `-n`, String(limit), '--date=short', `--pretty=format:${format}`],
      {
        cwd: resolvedRoot,
        encoding: 'utf8',
        stdio: ['ignore', 'pipe', 'pipe'],
        timeout: 5000,
      },
    );
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new MaintainerKitError(
      `Unable to read Git commit history (${rangeArg}): ${msg}`,
      EXIT_CODES.INVALID_ARGS,
      'GIT_LOG_ERROR',
    );
  }

  const commits: ChangelogCommit[] = [];
  const records = rawLog.split('\x1e').filter((r) => r.trim().length > 0);
  for (const record of records) {
    const [hash = '', shortHash = '', commitDate = '', author = '', subject = '', body = ''] =
      record.split('\x1f');
    if (!hash || !subject) continue;
    const parsed = parseCommitSubject(subject, body);
    commits.push({
      hash: hash.trim(),
      shortHash: shortHash.trim(),
      date: commitDate.trim(),
      author: author.trim(),
      subject: subject.trim(),
      type: parsed.type,
      scope: parsed.scope,
      description: parsed.description,
      breaking: parsed.breaking,
    });
  }

  const grouped = new Map<string, ChangelogCommit[]>();
  for (const commit of commits) {
    const bucket = commit.breaking ? 'breaking' : commit.type;
    const existing = grouped.get(bucket) ?? [];
    existing.push(commit);
    grouped.set(bucket, existing);
  }

  const sections: ChangelogDraft['sections'] = [];
  for (const key of SECTION_ORDER) {
    const items = grouped.get(key);
    if (items && items.length > 0) {
      sections.push({
        type: key,
        title: SECTION_TITLES[key] ?? key,
        commits: items,
      });
    }
  }

  const lines: string[] = [];
  lines.push(`## [${version}] - ${date}`);
  lines.push('');

  if (options.fromRef) {
    lines.push(`_Changes from \`${options.fromRef}\` to \`${toRef}\`_`);
    lines.push('');
  }

  if (sections.length === 0) {
    lines.push('_No commits found in the selected range._');
    lines.push('');
  } else {
    for (const section of sections) {
      lines.push(`### ${section.title}`);
      lines.push('');
      for (const commit of section.commits) {
        const scopePrefix = commit.scope ? `**${commit.scope}**: ` : '';
        lines.push(`- ${scopePrefix}${commit.description} (\`${commit.shortHash}\`)`);
      }
      lines.push('');
    }
  }

  const markdown = lines.join('\n');
  const defaultOutput = path.join(resolvedRoot, 'CHANGELOG.md');
  const hasExistingChangelog = fs.existsSync(defaultOutput);

  if (options.write && options.outputPath) {
    const target = resolveContainedPath(resolvedRoot, options.outputPath);
    if (fs.existsSync(target) && !options.force) {
      throw new MaintainerKitError(
        `Refusing to overwrite existing file "${options.outputPath}" without --force.`,
        EXIT_CODES.INVALID_ARGS,
        'FILE_EXISTS',
      );
    }
    await fsp.mkdir(path.dirname(target), { recursive: true });
    await fsp.writeFile(target, `# Changelog\n\n${markdown}`, 'utf8');
  }

  return {
    version,
    date,
    fromRef: options.fromRef,
    toRef,
    commitCount: commits.length,
    sections,
    markdown,
    hasExistingChangelog,
  };
}
