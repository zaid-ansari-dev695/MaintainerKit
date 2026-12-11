import type { CheckDefinition, CheckEvidence } from '@maintainerkit/shared';

function findAny(fileSet: Set<string>, candidates: string[]): string | undefined {
  for (const c of candidates) {
    if (fileSet.has(c)) return c;
  }
  const lowerMap = new Map<string, string>();
  for (const f of fileSet) {
    lowerMap.set(f.toLowerCase(), f);
  }
  for (const c of candidates) {
    const match = lowerMap.get(c.toLowerCase());
    if (match) return match;
  }
  return undefined;
}

const LICENSE_SIGNATURES: Array<{ id: string; patterns: RegExp[] }> = [
  { id: 'MIT', patterns: [/Permission is hereby granted, free of charge/i, /MIT License/i] },
  {
    id: 'Apache-2.0',
    patterns: [
      /Apache License,\s*Version 2\.0/i,
      /http:\/\/www\.apache\.org\/licenses\/LICENSE-2\.0/i,
    ],
  },
  { id: 'GPL-3.0', patterns: [/GNU GENERAL PUBLIC LICENSE\s*Version 3/i] },
  { id: 'GPL-2.0', patterns: [/GNU GENERAL PUBLIC LICENSE\s*Version 2/i] },
  {
    id: 'BSD-3-Clause',
    patterns: [/Redistribution and use in source and binary forms/i, /Neither the name of/i],
  },
  { id: 'BSD-2-Clause', patterns: [/Redistribution and use in source and binary forms/i] },
  {
    id: 'ISC',
    patterns: [
      /Permission to use, copy, modify, and\/or distribute this software for any purpose with or without fee/i,
    ],
  },
  { id: 'MPL-2.0', patterns: [/Mozilla Public License Version 2\.0/i] },
];

export const standardsChecks: CheckDefinition[] = [
  {
    id: 'std.license.exists',
    title: 'LICENSE file exists',
    description: 'Verifies that the repository contains a license file.',
    category: 'standards',
    ecosystems: 'all',
    defaultSeverity: 'high',
    blockingByDefault: true,
    weight: 4,
    docsUrl: 'docs/checks.md#stdlicenseexists',
    run: async ({ scan }) => {
      if (scan.licenseFiles.length > 0) {
        return {
          status: 'pass',
          explanation: `Found license file(s): ${scan.licenseFiles.join(', ')}.`,
          evidence: scan.licenseFiles.map((f) => ({ path: f, detail: 'License file exists' })),
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'fail',
        explanation: 'No LICENSE file (LICENSE, LICENSE.md, LICENSE.txt, COPYING) was found.',
        evidence: [],
        remediation: 'Add a LICENSE file at the repository root so users know the terms of use.',
      };
    },
  },
  {
    id: 'std.license.identified',
    title: 'License can be identified',
    description: 'Identifies the SPDX license type from the LICENSE file or package manifest.',
    category: 'standards',
    ecosystems: 'all',
    defaultSeverity: 'low',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#stdlicenseidentified',
    run: async ({ scan, readFile }) => {
      const manifestLicense = scan.packageMetadata.find((m) => Boolean(m.license))?.license;
      const licenseFile = scan.licenseFiles[0];

      if (!licenseFile && !manifestLicense) {
        return {
          status: 'fail',
          explanation:
            'Cannot identify license because neither a LICENSE file nor manifest license metadata is present.',
          evidence: [],
          remediation:
            'Add a standard OSI-approved LICENSE file and set the license field in your manifest.',
        };
      }

      let detectedFromFile: string | undefined;
      if (licenseFile) {
        const { content } = await readFile(licenseFile);
        if (content) {
          for (const sig of LICENSE_SIGNATURES) {
            if (sig.patterns.every((re) => re.test(content))) {
              detectedFromFile = sig.id;
              break;
            }
          }
        }
      }

      if (detectedFromFile && manifestLicense) {
        const match = detectedFromFile.toLowerCase() === manifestLicense.toLowerCase();
        return {
          status: match ? 'pass' : 'warning',
          explanation: match
            ? `Identified ${detectedFromFile} license in both ${licenseFile} and manifest metadata.`
            : `Detected ${detectedFromFile} in ${licenseFile}, while manifest declares "${manifestLicense}".`,
          evidence: [
            { path: licenseFile, detail: `Detected: ${detectedFromFile}` },
            { detail: `Manifest license: ${manifestLicense}` },
          ],
          remediation: match
            ? 'No action needed.'
            : 'Ensure the LICENSE file and package manifest license field match.',
        };
      }

      if (detectedFromFile || manifestLicense) {
        const identified = detectedFromFile ?? manifestLicense!;
        return {
          status: 'pass',
          explanation: `Identified license: ${identified}.`,
          evidence: licenseFile
            ? [{ path: licenseFile, detail: `Identified as ${identified}` }]
            : [{ detail: `Manifest license: ${identified}` }],
          remediation: 'No action needed.',
        };
      }

      return {
        status: 'warning',
        explanation: `${licenseFile} exists, but its text did not match a standard license signature.`,
        evidence: [{ path: licenseFile!, detail: 'Unrecognized custom or modified license text' }],
        remediation:
          'Use standard SPDX license text or declare the SPDX identifier in your package manifest.',
      };
    },
  },
  {
    id: 'std.contributing.exists',
    title: 'CONTRIBUTING.md exists',
    description: 'Checks for a contributor guide explaining how to participate in the project.',
    category: 'documentation',
    ecosystems: 'all',
    defaultSeverity: 'low',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#stdcontributingexists',
    run: async ({ scan }) => {
      const found = findAny(scan.fileSet, [
        'CONTRIBUTING.md',
        '.github/CONTRIBUTING.md',
        'docs/CONTRIBUTING.md',
      ]);
      if (found) {
        return {
          status: 'pass',
          explanation: `Found contributor guide at ${found}.`,
          evidence: [{ path: found, detail: 'Contributor guide present' }],
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'warning',
        explanation: 'No CONTRIBUTING.md file was found (optional community file).',
        evidence: [],
        remediation: 'Run `maintainerkit init` or add CONTRIBUTING.md to guide new contributors.',
      };
    },
  },
  {
    id: 'std.code-of-conduct.exists',
    title: 'CODE_OF_CONDUCT.md exists',
    description: 'Checks for a community Code of Conduct document.',
    category: 'standards',
    ecosystems: 'all',
    defaultSeverity: 'info',
    blockingByDefault: false,
    weight: 1,
    docsUrl: 'docs/checks.md#stdcode-of-conductexists',
    run: async ({ scan }) => {
      const found = findAny(scan.fileSet, ['CODE_OF_CONDUCT.md', '.github/CODE_OF_CONDUCT.md']);
      if (found) {
        return {
          status: 'pass',
          explanation: `Found Code of Conduct at ${found}.`,
          evidence: [{ path: found, detail: 'Code of Conduct present' }],
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'warning',
        explanation: 'No CODE_OF_CONDUCT.md found (optional community governance document).',
        evidence: [],
        remediation: 'Consider adding CODE_OF_CONDUCT.md with an active maintainer contact email.',
      };
    },
  },
  {
    id: 'std.security.exists',
    title: 'SECURITY.md reporting policy exists',
    description:
      'Checks whether a SECURITY.md file explains how to report security issues privately.',
    category: 'standards',
    ecosystems: 'all',
    defaultSeverity: 'low',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#stdsecurityexists',
    run: async ({ scan }) => {
      const found = findAny(scan.fileSet, ['SECURITY.md', '.github/SECURITY.md']);
      if (found) {
        return {
          status: 'pass',
          explanation: `Found security reporting instructions at ${found}.`,
          evidence: [{ path: found, detail: 'SECURITY.md present' }],
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'warning',
        explanation:
          'No SECURITY.md file was found. Note: missing documentation is a maintenance gap, not itself a vulnerability.',
        evidence: [],
        remediation:
          'Add SECURITY.md describing supported versions and private vulnerability reporting channels.',
      };
    },
  },
  {
    id: 'std.changelog.exists',
    title: 'CHANGELOG.md exists',
    description: 'Checks for a changelog documenting release history.',
    category: 'documentation',
    ecosystems: 'all',
    defaultSeverity: 'low',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#stdchangelogexists',
    run: async ({ scan }) => {
      const found = findAny(scan.fileSet, ['CHANGELOG.md', 'HISTORY.md', 'RELEASES.md']);
      if (found) {
        return {
          status: 'pass',
          explanation: `Found changelog at ${found}.`,
          evidence: [{ path: found, detail: 'Changelog file present' }],
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'warning',
        explanation: 'No CHANGELOG.md file was found.',
        evidence: [],
        remediation:
          'Run `maintainerkit changelog` to generate an initial changelog draft from Git commits.',
      };
    },
  },
  {
    id: 'std.gitignore.exists',
    title: '.gitignore exists',
    description:
      'Checks that .gitignore exists to prevent committing build artifacts and local secrets.',
    category: 'standards',
    ecosystems: 'all',
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#stdgitignoreexists',
    run: async ({ scan }) => {
      if (scan.fileSet.has('.gitignore')) {
        return {
          status: 'pass',
          explanation: 'Found .gitignore at repository root.',
          evidence: [{ path: '.gitignore', detail: '.gitignore present' }],
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'fail',
        blocking: false,
        explanation: 'No .gitignore file found at repository root.',
        evidence: [],
        remediation:
          'Add a .gitignore tailored to your language/framework to exclude dependencies, build outputs, and .env files.',
      };
    },
  },
  {
    id: 'std.editorconfig.exists',
    title: '.editorconfig exists',
    description:
      'Checks for .editorconfig to standardize indentation and line endings across editors.',
    category: 'standards',
    ecosystems: 'all',
    defaultSeverity: 'info',
    blockingByDefault: false,
    weight: 1,
    docsUrl: 'docs/checks.md#stdeditorconfigexists',
    run: async ({ scan }) => {
      if (scan.fileSet.has('.editorconfig')) {
        return {
          status: 'pass',
          explanation: 'Found .editorconfig at repository root.',
          evidence: [{ path: '.editorconfig', detail: '.editorconfig present' }],
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'warning',
        explanation: 'No .editorconfig file found.',
        evidence: [],
        remediation:
          'Add .editorconfig to keep line endings, charset, and indentation consistent across contributors.',
      };
    },
  },
  {
    id: 'std.tests.exists',
    title: 'Tests or test configuration exist',
    description: 'Verifies that automated tests or a test script are present in the repository.',
    category: 'standards',
    ecosystems: 'all',
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 3,
    docsUrl: 'docs/checks.md#stdtestsexists',
    run: async ({ scan }) => {
      const hasTestScript = scan.packageMetadata.some((m) => m.hasTestScript);
      if (scan.testFiles.length > 0 || hasTestScript) {
        const evidence: CheckEvidence[] = scan.testFiles
          .slice(0, 5)
          .map((t) => ({ path: t, detail: 'Test file/config' }));
        if (hasTestScript) {
          evidence.push({ detail: 'Manifest defines an executable test script' });
        }
        return {
          status: 'pass',
          explanation: `Detected ${scan.testFiles.length} test file(s)/config(s)${hasTestScript ? ' and manifest test script' : ''}.`,
          evidence,
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'fail',
        blocking: false,
        explanation: 'No test files, test configuration, or test scripts were detected.',
        evidence: [],
        remediation: 'Add automated unit or integration tests to verify repository behavior.',
      };
    },
  },
  {
    id: 'std.ci.exists',
    title: 'CI workflow exists',
    description:
      'Checks for continuous integration configuration (GitHub Actions, GitLab CI, CircleCI, etc.).',
    category: 'standards',
    ecosystems: 'all',
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#stdciexists',
    run: async ({ scan }) => {
      const altCi = findAny(scan.fileSet, [
        '.gitlab-ci.yml',
        '.circleci/config.yml',
        'Jenkinsfile',
        'azure-pipelines.yml',
      ]);

      if (scan.workflowFiles.length > 0 || altCi) {
        const evidence: CheckEvidence[] = scan.workflowFiles.map((w) => ({
          path: w,
          detail: 'GitHub Actions workflow',
        }));
        if (altCi) evidence.push({ path: altCi, detail: 'CI configuration' });

        return {
          status: 'pass',
          explanation: `Found CI configuration (${evidence.map((e) => e.path).join(', ')}).`,
          evidence,
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'warning',
        explanation: 'No CI workflow configuration was detected.',
        evidence: [],
        remediation:
          'Add a CI workflow under .github/workflows/ to run tests and checks automatically.',
      };
    },
  },
  {
    id: 'std.package.metadata',
    title: 'Package metadata is complete',
    description: 'Checks ecosystem manifests for name, version, description, and license metadata.',
    category: 'standards',
    ecosystems: ['node', 'typescript', 'javascript', 'python', 'rust', 'go', 'dotnet', 'java'],
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#stdpackagemetadata',
    run: async ({ scan }) => {
      if (scan.packageMetadata.length === 0) {
        return {
          status: 'skipped',
          explanation: 'No package manifest found to inspect metadata.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }

      const primary = scan.packageMetadata[0]!;
      if (primary.parseError) {
        return {
          status: 'fail',
          blocking: true,
          explanation: `Failed to parse ${primary.manifestPath}: ${primary.parseError}`,
          evidence: [{ path: primary.manifestPath, detail: primary.parseError }],
          remediation: `Fix syntax errors in ${primary.manifestPath}.`,
        };
      }

      const missing: string[] = [];
      if (!primary.name) missing.push('name');
      if (!primary.version) missing.push('version');
      if (!primary.description && primary.ecosystem !== 'go') missing.push('description');
      if (!primary.license && scan.licenseFiles.length === 0) missing.push('license');

      if (missing.length > 0) {
        return {
          status: 'warning',
          explanation: `${primary.manifestPath} is missing recommended metadata: ${missing.join(', ')}.`,
          evidence: [{ path: primary.manifestPath, detail: `Missing: ${missing.join(', ')}` }],
          remediation: `Populate ${missing.join(', ')} in ${primary.manifestPath}.`,
        };
      }

      return {
        status: 'pass',
        explanation: `Package manifest ${primary.manifestPath} includes core metadata (${primary.name ?? 'unnamed'}${primary.version ? `@${primary.version}` : ''}).`,
        evidence: [{ path: primary.manifestPath, detail: 'Metadata present' }],
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'std.github.issue-templates',
    title: 'GitHub issue templates exist',
    description: 'Checks for structured issue templates under .github/ISSUE_TEMPLATE.',
    category: 'onboarding',
    ecosystems: 'all',
    defaultSeverity: 'info',
    blockingByDefault: false,
    weight: 1,
    docsUrl: 'docs/checks.md#stdgithubissue-templates',
    run: async ({ scan }) => {
      const templates = [...scan.fileSet].filter((f) =>
        f.toLowerCase().startsWith('.github/issue_template'),
      );
      if (templates.length > 0) {
        return {
          status: 'pass',
          explanation: `Found ${templates.length} GitHub issue template file(s).`,
          evidence: templates.map((t) => ({ path: t, detail: 'Issue template' })),
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'warning',
        explanation: 'No GitHub issue templates found under .github/ISSUE_TEMPLATE/.',
        evidence: [],
        remediation: 'Add bug report and feature request templates under .github/ISSUE_TEMPLATE/.',
      };
    },
  },
  {
    id: 'std.github.pr-template',
    title: 'Pull request template exists',
    description: 'Checks for a pull request template under .github/.',
    category: 'onboarding',
    ecosystems: 'all',
    defaultSeverity: 'info',
    blockingByDefault: false,
    weight: 1,
    docsUrl: 'docs/checks.md#stdgithubpr-template',
    run: async ({ scan }) => {
      const found = findAny(scan.fileSet, [
        '.github/PULL_REQUEST_TEMPLATE.md',
        '.github/pull_request_template.md',
        'PULL_REQUEST_TEMPLATE.md',
      ]);
      if (found) {
        return {
          status: 'pass',
          explanation: `Found pull request template at ${found}.`,
          evidence: [{ path: found, detail: 'PR template present' }],
          remediation: 'No action needed.',
        };
      }
      return {
        status: 'warning',
        explanation: 'No pull request template found.',
        evidence: [],
        remediation:
          'Add .github/PULL_REQUEST_TEMPLATE.md to help contributors provide context and test notes.',
      };
    },
  },
];
