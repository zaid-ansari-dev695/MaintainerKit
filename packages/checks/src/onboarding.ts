import type { CheckDefinition, CheckEvidence } from '@maintainerkit/shared';

export const onboardingChecks: CheckDefinition[] = [
  {
    id: 'onb.dev-setup.instructions',
    title: 'Development setup and test instructions documented',
    description:
      'Checks README and CONTRIBUTING for local development setup and test execution instructions.',
    category: 'onboarding',
    ecosystems: 'all',
    defaultSeverity: 'low',
    blockingByDefault: false,
    weight: 3,
    docsUrl: 'docs/checks.md#onbdev-setupinstructions',
    run: async ({ scan, readFile }) => {
      const candidateDocs = scan.documentationFiles.filter((f) => {
        const lower = f.toLowerCase();
        return (
          lower === 'readme.md' ||
          lower === 'contributing.md' ||
          lower === '.github/contributing.md' ||
          lower === 'docs/development.md'
        );
      });

      let hasSetup = false;
      let hasTestInstructions = false;
      const evidence: CheckEvidence[] = [];

      for (const doc of candidateDocs) {
        const { content } = await readFile(doc);
        if (!content) continue;
        const lower = content.toLowerCase();
        if (
          lower.includes('development') ||
          lower.includes('local setup') ||
          lower.includes('getting started') ||
          lower.includes('prerequisites') ||
          lower.includes('clone')
        ) {
          hasSetup = true;
          evidence.push({ path: doc, detail: 'Contains development setup guidance' });
        }
        if (
          lower.includes('npm test') ||
          lower.includes('npm run test') ||
          lower.includes('pnpm test') ||
          lower.includes('yarn test') ||
          lower.includes('bun test') ||
          lower.includes('vitest') ||
          lower.includes('jest') ||
          lower.includes('pytest') ||
          lower.includes('cargo test') ||
          lower.includes('go test') ||
          lower.includes('dotnet test') ||
          lower.includes('run tests') ||
          lower.includes('testing')
        ) {
          hasTestInstructions = true;
          evidence.push({ path: doc, detail: 'Documents how to run tests' });
        }
      }

      if (hasSetup && hasTestInstructions) {
        return {
          status: 'pass',
          explanation:
            'Development setup and test execution instructions are documented for contributors.',
          evidence,
          remediation: 'No action needed.',
        };
      }

      if (hasSetup || hasTestInstructions) {
        return {
          status: 'warning',
          explanation: hasSetup
            ? 'Development setup guidance found, but explicit test execution instructions were not clearly detected.'
            : 'Test instructions found, but local development setup steps were not clearly detected.',
          evidence,
          remediation:
            'Document both local environment setup and the exact test command in README.md or CONTRIBUTING.md.',
        };
      }

      return {
        status: 'warning',
        explanation:
          'Could not find clear local development setup or test instructions in README.md or CONTRIBUTING.md.',
        evidence: [],
        remediation:
          'Add a "Development" section explaining prerequisites, install steps, and how to run tests.',
      };
    },
  },
  {
    id: 'onb.formatting.tooling',
    title: 'Code formatting or linting configuration exists',
    description:
      'Checks for .editorconfig, formatter configs, or linter configuration to guide contributor style.',
    category: 'onboarding',
    ecosystems: 'all',
    defaultSeverity: 'info',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#onbformattingtooling',
    run: async ({ scan }) => {
      const configPatterns = [
        '.editorconfig',
        '.prettierrc',
        '.prettierrc.json',
        '.prettierrc.js',
        '.prettierrc.cjs',
        'prettier.config.js',
        'prettier.config.mjs',
        'eslint.config.js',
        'eslint.config.mjs',
        '.eslintrc.json',
        '.eslintrc.js',
        'ruff.toml',
        '.ruff.toml',
        'rustfmt.toml',
        '.golangci.yml',
        '.clang-format',
      ];

      const found = configPatterns.filter((p) => scan.fileSet.has(p));
      const hasLintScript = scan.packageMetadata.some((m) => m.hasLintScript);

      if (found.length > 0 || hasLintScript) {
        const evidence: CheckEvidence[] = found.map((f) => ({
          path: f,
          detail: 'Formatting/linting config',
        }));
        if (hasLintScript) evidence.push({ detail: 'Manifest defines a lint script' });
        return {
          status: 'pass',
          explanation: `Detected formatting/linting configuration (${found.join(', ') || 'lint script'}).`,
          evidence,
          remediation: 'No action needed.',
        };
      }

      return {
        status: 'warning',
        explanation: 'No formatter or linter configuration was detected.',
        evidence: [],
        remediation:
          'Add .editorconfig and a formatter/linter config so contributors match project conventions automatically.',
      };
    },
  },
  {
    id: 'onb.support.guidance',
    title: 'Maintainer contact or support guidance exists',
    description:
      'Checks for SUPPORT.md, SECURITY.md, issue links, or maintainer contact instructions.',
    category: 'onboarding',
    ecosystems: 'all',
    defaultSeverity: 'info',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#onbsupportguidance',
    run: async ({ scan, readFile }) => {
      const evidence: CheckEvidence[] = [];
      for (const candidate of [
        'SUPPORT.md',
        '.github/SUPPORT.md',
        'SECURITY.md',
        '.github/SECURITY.md',
      ]) {
        if (scan.fileSet.has(candidate)) {
          evidence.push({ path: candidate, detail: 'Support or security contact file' });
        }
      }

      for (const meta of scan.packageMetadata) {
        if (meta.bugs || meta.homepage) {
          evidence.push({ path: meta.manifestPath, detail: 'Declares bugs or homepage URL' });
        }
      }

      const readme = scan.documentationFiles.find((f) => f.toLowerCase() === 'readme.md');
      if (readme) {
        const { content } = await readFile(readme);
        if (content && /\b(support|contact|issues|discussions|maintainer)\b/i.test(content)) {
          evidence.push({
            path: readme,
            detail: 'Mentions support, issues, or maintainer contact',
          });
        }
      }

      if (evidence.length > 0) {
        return {
          status: 'pass',
          explanation: 'Found maintainer support, issue tracker, or contact guidance.',
          evidence,
          remediation: 'No action needed.',
        };
      }

      return {
        status: 'warning',
        explanation: 'No explicit support or maintainer contact guidance was found.',
        evidence: [],
        remediation:
          'Add a Support section in README.md or SUPPORT.md explaining where users should ask questions or report bugs.',
      };
    },
  },
];
