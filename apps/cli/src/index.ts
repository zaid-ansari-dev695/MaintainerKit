import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Command, CommanderError } from 'commander';
import {
  EXIT_CODES,
  MaintainerKitError,
  type CheckCategory,
  type ExitCode,
  type ScanReport,
  type StarterTemplateKind,
} from '@maintainerkit/shared';
import { loadConfig } from '@maintainerkit/config';
import {
  ALL_TEMPLATE_KINDS,
  CheckRegistry,
  evaluateReleaseReadiness,
  generateChangelog,
  generateStarterTemplates,
  runChecks,
  scanRepository,
  TOOL_VERSION,
} from '@maintainerkit/core';
import { BUILTIN_CHECKS } from '@maintainerkit/checks';
import {
  formatJsonReport,
  formatReleaseMarkdown,
  formatReleaseTerminal,
  formatRulesTerminal,
  formatScanMarkdown,
  formatScanTerminal,
} from '@maintainerkit/formatters';

const VALID_CATEGORIES = new Set<CheckCategory>([
  'documentation',
  'standards',
  'workflows',
  'dependencies',
  'onboarding',
  'security',
]);

const VALID_FORMATS = new Set(['terminal', 'markdown', 'json']);

export interface CliIo {
  stdout: (text: string) => void;
  stderr: (text: string) => void;
}

const DEFAULT_IO: CliIo = {
  stdout: (text) => process.stdout.write(text.endsWith('\n') ? text : `${text}\n`),
  stderr: (text) => process.stderr.write(text.endsWith('\n') ? text : `${text}\n`),
};

function createBuiltinRegistry(): CheckRegistry {
  const registry = new CheckRegistry();
  registry.registerChecks(BUILTIN_CHECKS, 'builtin');
  return registry;
}

function validateFormat(format: string, allowed = VALID_FORMATS): string {
  const normalized = format.trim().toLowerCase();
  if (!allowed.has(normalized)) {
    throw new MaintainerKitError(
      `Invalid --format "${format}". Expected one of: ${[...allowed].join(', ')}.`,
      EXIT_CODES.INVALID_ARGS,
      'INVALID_FORMAT',
    );
  }
  return normalized;
}

function parseCategories(raw?: string[]): CheckCategory[] | undefined {
  if (!raw || raw.length === 0) return undefined;
  const parts = raw
    .flatMap((v) => v.split(','))
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  for (const cat of parts) {
    if (!VALID_CATEGORIES.has(cat as CheckCategory)) {
      throw new MaintainerKitError(
        `Invalid --category "${cat}". Valid categories: ${[...VALID_CATEGORIES].join(', ')}.`,
        EXIT_CODES.INVALID_ARGS,
        'INVALID_CATEGORY',
      );
    }
  }
  return parts as CheckCategory[];
}

function parseTemplateKinds(raw?: string[]): StarterTemplateKind[] | undefined {
  if (!raw || raw.length === 0) return undefined;
  const parts = raw
    .flatMap((v) => v.split(','))
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const valid = new Set<string>(ALL_TEMPLATE_KINDS);
  for (const k of parts) {
    if (!valid.has(k)) {
      throw new MaintainerKitError(
        `Invalid template kind "${k}". Valid templates: ${ALL_TEMPLATE_KINDS.join(', ')}.`,
        EXIT_CODES.INVALID_ARGS,
        'INVALID_TEMPLATE',
      );
    }
  }
  return parts as StarterTemplateKind[];
}

async function writeReportFile(outputPath: string, content: string): Promise<string> {
  const resolved = path.resolve(outputPath);
  await fsp.mkdir(path.dirname(resolved), { recursive: true });
  await fsp.writeFile(resolved, content, 'utf8');
  return resolved;
}

async function executeScanPipeline(opts: {
  path?: string;
  config?: string;
  category?: string[];
  rule?: string[];
  audit?: boolean;
  failThreshold?: string;
}): Promise<{ report: ScanReport; colorConfig: boolean }> {
  const targetDir = path.resolve(opts.path ?? '.');
  const { config } = await loadConfig(targetDir, opts.config);

  if (opts.failThreshold !== undefined) {
    const parsed = Number(opts.failThreshold);
    if (!Number.isFinite(parsed) || parsed < 0 || parsed > 100) {
      throw new MaintainerKitError(
        `Invalid --fail-threshold "${opts.failThreshold}". Expected a number between 0 and 100.`,
        EXIT_CODES.INVALID_ARGS,
        'INVALID_THRESHOLD',
      );
    }
    config.scoring.failThreshold = parsed;
  }

  const categories = parseCategories(opts.category);
  const scan = await scanRepository(targetDir, config);
  const registry = createBuiltinRegistry();
  const report = await runChecks({
    scan,
    config,
    registry,
    categories,
    checkIds: opts.rule,
    runPackageAudit: Boolean(opts.audit) || config.ecosystems.runPackageAudit,
  });

  return { report, colorConfig: config.output.color };
}

function renderScanOutput(
  report: ScanReport,
  format: string,
  opts: { color?: boolean; quiet?: boolean; verbose?: boolean },
): string {
  if (format === 'json') return formatJsonReport(report);
  if (format === 'markdown') return formatScanMarkdown(report);
  return formatScanTerminal(report, opts);
}

export async function runCli(argv: string[], io: CliIo = DEFAULT_IO): Promise<ExitCode> {
  let exitCode: ExitCode = EXIT_CODES.SUCCESS;

  const program = new Command();
  program
    .name('maintainerkit')
    .description(
      'Keep your open-source projects healthy. Local-first repository inspector and maintainer toolkit.',
    )
    .version(TOOL_VERSION)
    .showHelpAfterError('(run with --help for usage)')
    .exitOverride();

  program.configureOutput({
    writeOut: (str) => io.stdout(str.replace(/\n$/, '')),
    writeErr: (str) => io.stderr(str.replace(/\n$/, '')),
  });

  program
    .command('scan')
    .description('Scan a repository and report overall health and findings')
    .option('-p, --path <dir>', 'Repository path to scan', '.')
    .option('-c, --config <file>', 'Path to maintainerkit.config.json')
    .option('-f, --format <format>', 'Output format: terminal, markdown, json', 'terminal')
    .option('-o, --output <file>', 'Write output to a file path')
    .option('-q, --quiet', 'Show compact summary only', false)
    .option('-v, --verbose', 'Show detailed evidence including passed checks', false)
    .option('--no-color', 'Disable ANSI colors')
    .option('--audit', 'Run optional package-manager advisory audit where supported', false)
    .option('--fail-threshold <score>', 'Minimum score (0-100) required to exit 0')
    .action(async (opts) => {
      const format = validateFormat(opts.format);
      const { report, colorConfig } = await executeScanPipeline(opts);
      const output = renderScanOutput(report, format, {
        color: opts.color === false ? false : colorConfig,
        quiet: Boolean(opts.quiet),
        verbose: Boolean(opts.verbose),
      });

      if (opts.output) {
        await writeReportFile(opts.output, output);
        if (!opts.quiet) {
          io.stdout(`Report written to ${opts.output}`);
        }
      } else {
        io.stdout(output);
      }

      if (!report.score.thresholdPassed) {
        exitCode = EXIT_CODES.BLOCKING_FAILURE;
      }
    });

  program
    .command('check')
    .description('Run repository checks, optionally filtered by category or rule ID')
    .option('-p, --path <dir>', 'Repository path to check', '.')
    .option('-c, --config <file>', 'Path to maintainerkit.config.json')
    .option(
      '--category <categories...>',
      'Filter by category (documentation, standards, workflows, dependencies, onboarding, security)',
    )
    .option('--rule <ids...>', 'Filter by specific rule ID(s)')
    .option('-f, --format <format>', 'Output format: terminal, markdown, json', 'terminal')
    .option('-o, --output <file>', 'Write output to a file path')
    .option('-q, --quiet', 'Show compact summary only', false)
    .option('-v, --verbose', 'Show detailed evidence including passed checks', false)
    .option('--no-color', 'Disable ANSI colors')
    .option('--audit', 'Run optional package-manager advisory audit where supported', false)
    .action(async (opts) => {
      const format = validateFormat(opts.format);
      const { report, colorConfig } = await executeScanPipeline(opts);
      const output = renderScanOutput(report, format, {
        color: opts.color === false ? false : colorConfig,
        quiet: Boolean(opts.quiet),
        verbose: Boolean(opts.verbose),
      });

      if (opts.output) {
        await writeReportFile(opts.output, output);
        if (!opts.quiet) io.stdout(`Report written to ${opts.output}`);
      } else {
        io.stdout(output);
      }

      if (!report.score.thresholdPassed) {
        exitCode = EXIT_CODES.BLOCKING_FAILURE;
      }
    });

  program
    .command('report')
    .description('Generate a structured repository report in Markdown, JSON, or terminal text')
    .option('-p, --path <dir>', 'Repository path to report on', '.')
    .option('-c, --config <file>', 'Path to maintainerkit.config.json')
    .option('-f, --format <format>', 'Report format: markdown, json, terminal', 'markdown')
    .option('-o, --output <file>', 'Save report to the specified file path')
    .option('--no-color', 'Disable ANSI colors')
    .action(async (opts) => {
      const format = validateFormat(opts.format);
      const { report, colorConfig } = await executeScanPipeline(opts);
      const output = renderScanOutput(report, format, {
        color: opts.color === false ? false : colorConfig,
        verbose: true,
      });

      if (opts.output) {
        const written = await writeReportFile(opts.output, output);
        io.stdout(`Report saved to ${written}`);
      } else {
        io.stdout(output);
      }

      if (!report.score.thresholdPassed) {
        exitCode = EXIT_CODES.BLOCKING_FAILURE;
      }
    });

  program
    .command('release-check')
    .description('Evaluate repository release readiness (version, changelog, license, CI, tags)')
    .option('-p, --path <dir>', 'Repository path to evaluate', '.')
    .option('-c, --config <file>', 'Path to maintainerkit.config.json')
    .option('-f, --format <format>', 'Output format: terminal, markdown, json', 'terminal')
    .option('-o, --output <file>', 'Write release report to a file')
    .option('--no-color', 'Disable ANSI colors')
    .action(async (opts) => {
      const format = validateFormat(opts.format);
      const targetDir = path.resolve(opts.path ?? '.');
      const { config } = await loadConfig(targetDir, opts.config);
      const scan = await scanRepository(targetDir, config);
      const scanReport = await runChecks({ scan, config, registry: createBuiltinRegistry() });
      const release = await evaluateReleaseReadiness(scan, scanReport);

      const output =
        format === 'json'
          ? formatJsonReport(release)
          : format === 'markdown'
            ? formatReleaseMarkdown(release)
            : formatReleaseTerminal(release, {
                color: opts.color === false ? false : config.output.color,
              });

      if (opts.output) {
        const written = await writeReportFile(opts.output, output);
        io.stdout(`Release readiness report saved to ${written}`);
      } else {
        io.stdout(output);
      }

      if (release.status === 'blocked') {
        exitCode = EXIT_CODES.BLOCKING_FAILURE;
      }
    });

  program
    .command('changelog')
    .description('Generate a Conventional Commit changelog draft from Git history')
    .option('-p, --path <dir>', 'Repository path', '.')
    .option('--from <ref>', 'Starting Git ref (tag or commit)')
    .option('--to <ref>', 'Ending Git ref', 'HEAD')
    .option('--ver <version>', 'Version heading label', 'Unreleased')
    .option('--date <date>', 'Release date (YYYY-MM-DD)')
    .option('--limit <count>', 'Maximum commits to inspect', '100')
    .option('-f, --format <format>', 'Output format: markdown, json', 'markdown')
    .option('-o, --output <file>', 'Target file path when used with --write')
    .option('--write', 'Write generated changelog draft to --output (or CHANGELOG.md)', false)
    .option('--force', 'Allow overwriting an existing changelog file when used with --write', false)
    .action(async (opts) => {
      const format = validateFormat(opts.format, new Set(['markdown', 'json']));
      const limit = Number(opts.limit);
      if (!Number.isInteger(limit) || limit <= 0 || limit > 2000) {
        throw new MaintainerKitError(
          `Invalid --limit "${opts.limit}". Expected an integer between 1 and 2000.`,
          EXIT_CODES.INVALID_ARGS,
          'INVALID_LIMIT',
        );
      }
      const targetDir = path.resolve(opts.path ?? '.');
      const outputRel = opts.output ?? (opts.write ? 'CHANGELOG.md' : undefined);
      const draft = await generateChangelog(targetDir, {
        fromRef: opts.from,
        toRef: opts.to,
        version: opts.ver,
        date: opts.date,
        limit,
        outputPath: outputRel,
        write: Boolean(opts.write),
        force: Boolean(opts.force),
      });

      if (format === 'json') {
        io.stdout(formatJsonReport(draft));
      } else {
        io.stdout(draft.markdown);
        if (!opts.write && draft.hasExistingChangelog) {
          io.stdout(
            'Note: CHANGELOG.md already exists. Preview only; pass --write --output <file> (or --force) to save.',
          );
        } else if (opts.write && outputRel) {
          io.stdout(`Changelog written to ${outputRel}`);
        }
      }
    });

  program
    .command('init')
    .description('Preview or generate starter community and configuration templates safely')
    .option('-p, --path <dir>', 'Repository path', '.')
    .option('-c, --config <file>', 'Path to maintainerkit.config.json')
    .option('--only <kinds...>', `Specific template kinds (${ALL_TEMPLATE_KINDS.join(', ')})`)
    .option('--write', 'Write missing template files to disk (defaults to dry-run preview)', false)
    .option('--force', 'Overwrite existing files when used with --write', false)
    .option('-f, --format <format>', 'Output format: terminal, json', 'terminal')
    .action(async (opts) => {
      const format = validateFormat(opts.format, new Set(['terminal', 'json']));
      const kinds = parseTemplateKinds(opts.only);
      const targetDir = path.resolve(opts.path ?? '.');
      const { config } = await loadConfig(targetDir, opts.config);
      const scan = await scanRepository(targetDir, config);
      const result = await generateStarterTemplates(scan, {
        kinds,
        write: Boolean(opts.write),
        force: Boolean(opts.force),
      });

      if (format === 'json') {
        io.stdout(formatJsonReport(result));
        return;
      }

      const lines: string[] = [];
      lines.push(
        result.dryRun
          ? 'MaintainerKit Init Preview (dry-run, no files modified)'
          : 'MaintainerKit Init Results',
      );
      lines.push('');
      for (const item of result.items) {
        const label =
          item.action === 'skip-existing'
            ? '[SKIP existing]'
            : item.action === 'overwrite'
              ? result.dryRun
                ? '[WOULD OVERWRITE]'
                : '[OVERWRITTEN]'
              : result.dryRun
                ? '[WOULD CREATE]'
                : '[CREATED]';
        lines.push(`  ${label.padEnd(18)} ${item.relativePath} (${item.title})`);
      }
      lines.push('');
      if (result.dryRun) {
        lines.push(
          'Pass --write to create missing files. Existing files are never overwritten without --force.',
        );
      }
      lines.push(`Note: ${result.disclaimer}`);
      io.stdout(lines.join('\n'));
    });

  program
    .command('rules')
    .description('List all available built-in check rules and metadata')
    .option('--category <categories...>', 'Filter rules by category')
    .option('-f, --format <format>', 'Output format: terminal, json', 'terminal')
    .option('--no-color', 'Disable ANSI colors')
    .action(async (opts) => {
      const format = validateFormat(opts.format, new Set(['terminal', 'json']));
      const categories = parseCategories(opts.category);
      const registry = createBuiltinRegistry();
      let rules = registry.listMetadata();
      if (categories && categories.length > 0) {
        const set = new Set(categories);
        rules = rules.filter((r) => set.has(r.category));
      }

      if (format === 'json') {
        io.stdout(formatJsonReport(rules));
      } else {
        io.stdout(formatRulesTerminal(rules, { color: opts.color !== false }));
      }
    });

  try {
    await program.parseAsync(argv, { from: 'user' });
    return exitCode;
  } catch (err) {
    if (err instanceof CommanderError) {
      if (err.code === 'commander.helpDisplayed' || err.code === 'commander.version') {
        return EXIT_CODES.SUCCESS;
      }
      return EXIT_CODES.INVALID_ARGS;
    }
    if (err instanceof MaintainerKitError) {
      io.stderr(`Error [${err.code}]: ${err.message}`);
      return err.exitCode;
    }
    const msg = err instanceof Error ? err.message : String(err);
    io.stderr(`Unexpected error: ${msg}`);
    return EXIT_CODES.INTERNAL_ERROR;
  }
}

function isDirectCliExecution(): boolean {
  if (typeof process === 'undefined' || !Array.isArray(process.argv) || !process.argv[1]) {
    return false;
  }
  try {
    const entryPath = fs.realpathSync(process.argv[1]);
    const selfPath = fs.realpathSync(fileURLToPath(import.meta.url));
    const matchesSelf =
      process.platform === 'win32'
        ? entryPath.toLowerCase() === selfPath.toLowerCase()
        : entryPath === selfPath;
    if (matchesSelf) {
      return true;
    }
  } catch {
    // Fallback to normalized suffix checks when argv[1] cannot be realpath-resolved
  }
  const normalizedArg = process.argv[1].replace(/\\/g, '/').toLowerCase();
  return (
    normalizedArg.endsWith('/apps/cli/src/index.ts') ||
    normalizedArg.endsWith('/apps/cli/dist/index.js') ||
    normalizedArg.endsWith('/maintainerkit')
  );
}

if (isDirectCliExecution() && !process.env.VITEST) {
  runCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
  });
}
