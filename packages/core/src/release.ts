import { execFileSync } from 'node:child_process';
import {
  safeReadTextFile,
  type ReleaseReadinessReport,
  type ReleaseRequirement,
  type RepositoryScan,
  type ScanReport,
} from '@maintainerkit/shared';

function getLatestGitTag(rootPath: string): string | undefined {
  try {
    const out = execFileSync('git', ['describe', '--tags', '--abbrev=0'], {
      cwd: rootPath,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
    }).trim();
    return out || undefined;
  } catch {
    return undefined;
  }
}

export async function evaluateReleaseReadiness(
  scan: RepositoryScan,
  scanReport: ScanReport,
): Promise<ReleaseReadinessReport> {
  const requirements: ReleaseRequirement[] = [];
  const primaryManifest = scan.packageMetadata[0];
  const version = primaryManifest?.version;
  const latestGitTag = scan.isGitRepo ? getLatestGitTag(scan.rootPath) : undefined;

  // 1. Version metadata
  if (version) {
    requirements.push({
      id: 'rel.version.present',
      title: 'Project version metadata is defined',
      status: 'pass',
      blocking: false,
      explanation: `Found version "${version}" in ${primaryManifest?.manifestPath}.`,
      evidence: [{ path: primaryManifest?.manifestPath, detail: `version=${version}` }],
    });
  } else {
    requirements.push({
      id: 'rel.version.present',
      title: 'Project version metadata is defined',
      status: 'fail',
      blocking: true,
      explanation: 'No version field was detected in a primary package manifest.',
      evidence: scan.manifests.map((m) => ({ path: m, detail: 'Missing version metadata' })),
      remediation:
        'Add a semantic version (e.g. "0.1.0") to package.json, pyproject.toml, Cargo.toml, or equivalent manifest.',
    });
  }

  // 2. License
  const licenseCheck = scanReport.checks.find((c) => c.id === 'std.license.exists');
  if (scan.licenseFiles.length > 0 || Boolean(primaryManifest?.license)) {
    requirements.push({
      id: 'rel.license.present',
      title: 'License is present',
      status: 'pass',
      blocking: false,
      explanation:
        licenseCheck?.explanation ??
        `License metadata found (${primaryManifest?.license ?? scan.licenseFiles.join(', ')}).`,
      evidence: scan.licenseFiles.map((f) => ({ path: f, detail: 'License file present' })),
    });
  } else {
    requirements.push({
      id: 'rel.license.present',
      title: 'License is present',
      status: 'fail',
      blocking: true,
      explanation: 'No LICENSE file or manifest license field was detected.',
      evidence: [],
      remediation: 'Add an OSI-approved LICENSE file before distributing a release.',
    });
  }

  // 3. Changelog & version entry
  const changelogFile = scan.files.find((f) => f.relativePath.toLowerCase() === 'changelog.md');
  if (!changelogFile) {
    requirements.push({
      id: 'rel.changelog.present',
      title: 'Changelog exists and documents current version',
      status: 'warning',
      blocking: false,
      explanation: 'No CHANGELOG.md found at repository root.',
      evidence: [],
      remediation: 'Generate a draft with `maintainerkit changelog` and save it to CHANGELOG.md.',
    });
  } else {
    const content =
      (await safeReadTextFile(scan.rootPath, changelogFile.relativePath)).content ?? '';
    if (version && content.includes(version)) {
      requirements.push({
        id: 'rel.changelog.present',
        title: 'Changelog exists and documents current version',
        status: 'pass',
        blocking: false,
        explanation: `CHANGELOG.md references current version ${version}.`,
        evidence: [{ path: changelogFile.relativePath, detail: `Mentions ${version}` }],
      });
    } else {
      requirements.push({
        id: 'rel.changelog.present',
        title: 'Changelog exists and documents current version',
        status: 'warning',
        blocking: false,
        explanation: version
          ? `CHANGELOG.md exists, but version ${version} was not found in it.`
          : 'CHANGELOG.md exists.',
        evidence: [{ path: changelogFile.relativePath, detail: 'Changelog found' }],
        remediation: version
          ? `Add release notes for ${version} to CHANGELOG.md before tagging.`
          : 'Keep CHANGELOG.md updated for each release.',
      });
    }
  }

  // 4. Build & Test instructions / scripts
  const readmeFile = scan.documentationFiles.find((f) => f.toLowerCase().startsWith('readme'));
  const readmeContent = readmeFile
    ? ((await safeReadTextFile(scan.rootPath, readmeFile)).content ?? '').toLowerCase()
    : '';

  const hasTests = scan.testFiles.length > 0 || Boolean(primaryManifest?.hasTestScript);
  requirements.push({
    id: 'rel.tests.present',
    title: 'Automated tests or test script configured',
    status: hasTests ? 'pass' : 'fail',
    blocking: !hasTests,
    explanation: hasTests
      ? `Detected ${scan.testFiles.length} test file(s)${primaryManifest?.hasTestScript ? ' and a test script' : ''}.`
      : 'No test files or working test script were detected.',
    evidence: scan.testFiles.slice(0, 5).map((t) => ({ path: t, detail: 'Test file' })),
    remediation: hasTests
      ? undefined
      : 'Add automated tests and configure a test command before releasing.',
  });

  const hasBuildGuidance =
    Boolean(primaryManifest?.hasBuildScript) ||
    readmeContent.includes('build') ||
    readmeContent.includes('install');
  requirements.push({
    id: 'rel.build-and-install.docs',
    title: 'Build or installation guidance available',
    status: hasBuildGuidance ? 'pass' : 'warning',
    blocking: false,
    explanation: hasBuildGuidance
      ? 'Build script or installation documentation was found.'
      : 'No clear build script or installation/distribution instructions were detected.',
    evidence: readmeFile ? [{ path: readmeFile, detail: 'Inspected README' }] : [],
    remediation: hasBuildGuidance
      ? undefined
      : 'Document build, installation, and distribution steps in README.md.',
  });

  // 5. CI & Release workflows
  const hasCi = scan.workflowFiles.length > 0;
  requirements.push({
    id: 'rel.ci.workflow',
    title: 'CI workflow configured',
    status: hasCi ? 'pass' : 'warning',
    blocking: false,
    explanation: hasCi
      ? `Detected ${scan.workflowFiles.length} GitHub workflow file(s).`
      : 'No .github/workflows/*.yml files were found.',
    evidence: scan.workflowFiles.map((w) => ({ path: w, detail: 'Workflow file' })),
    remediation: hasCi
      ? undefined
      : 'Add a CI workflow to validate builds and tests before release.',
  });

  const releaseWorkflows: string[] = [];
  for (const wf of scan.workflowFiles) {
    const wfLower = wf.toLowerCase();
    const wfText = ((await safeReadTextFile(scan.rootPath, wf)).content ?? '').toLowerCase();
    if (
      wfLower.includes('release') ||
      wfLower.includes('publish') ||
      wfText.includes('tags:') ||
      wfText.includes('workflow_dispatch')
    ) {
      releaseWorkflows.push(wf);
    }
  }
  requirements.push({
    id: 'rel.release.workflow',
    title: 'Release workflow or tag-based automation',
    status: releaseWorkflows.length > 0 ? 'pass' : 'warning',
    blocking: false,
    explanation:
      releaseWorkflows.length > 0
        ? `Detected release-oriented workflow(s): ${releaseWorkflows.join(', ')}.`
        : 'No dedicated release or publish workflow was detected.',
    evidence: releaseWorkflows.map((w) => ({ path: w, detail: 'Release workflow candidate' })),
    remediation:
      releaseWorkflows.length > 0
        ? undefined
        : 'Consider adding a manual or tag-triggered release workflow for reproducible publishing.',
  });

  // 6. Git tag/version consistency
  if (scan.isGitRepo && latestGitTag && version) {
    const normalizedTag = latestGitTag.replace(/^v/i, '');
    const normalizedVersion = version.replace(/^v/i, '');
    const matches = normalizedTag === normalizedVersion;
    requirements.push({
      id: 'rel.tag.consistency',
      title: 'Latest Git tag vs manifest version',
      status: matches ? 'pass' : 'warning',
      blocking: false,
      explanation: matches
        ? `Latest Git tag (${latestGitTag}) matches manifest version (${version}).`
        : `Latest Git tag (${latestGitTag}) differs from manifest version (${version}) — expected if preparing a new bump, verify before tagging.`,
      evidence: [{ detail: `latestTag=${latestGitTag}, manifestVersion=${version}` }],
      remediation: matches
        ? undefined
        : `Ensure you intend to tag v${normalizedVersion} once release preparation is complete.`,
    });
  } else {
    requirements.push({
      id: 'rel.tag.consistency',
      title: 'Latest Git tag vs manifest version',
      status: 'skipped',
      blocking: false,
      explanation: !scan.isGitRepo
        ? 'Skipped because target is not a Git repository.'
        : !latestGitTag
          ? 'Skipped because no existing Git tags were found.'
          : 'Skipped because no manifest version was found.',
      evidence: [],
    });
  }

  // 7. Package metadata completeness
  if (primaryManifest) {
    const missingFields: string[] = [];
    if (!primaryManifest.name) missingFields.push('name');
    if (!primaryManifest.description) missingFields.push('description');
    if (!primaryManifest.repository && primaryManifest.ecosystem === 'node') {
      missingFields.push('repository');
    }
    requirements.push({
      id: 'rel.package.metadata',
      title: 'Distribution package metadata completeness',
      status: missingFields.length === 0 ? 'pass' : 'warning',
      blocking: false,
      explanation:
        missingFields.length === 0
          ? `Manifest ${primaryManifest.manifestPath} includes name, description, and distribution metadata.`
          : `Manifest ${primaryManifest.manifestPath} is missing: ${missingFields.join(', ')}.`,
      evidence: [
        {
          path: primaryManifest.manifestPath,
          detail: `missing: ${missingFields.join(', ') || 'none'}`,
        },
      ],
      remediation:
        missingFields.length === 0
          ? undefined
          : `Populate ${missingFields.join(', ')} in ${primaryManifest.manifestPath}.`,
    });
  }

  // 8. Secret check gate
  const secretCheck = scanReport.checks.find((c) => c.id === 'sec.secrets.heuristic');
  if (secretCheck && secretCheck.status === 'fail') {
    requirements.push({
      id: 'rel.secrets.clean',
      title: 'No secret-like patterns detected in repository files',
      status: 'fail',
      blocking: true,
      explanation: secretCheck.explanation,
      evidence: secretCheck.evidence,
      remediation: secretCheck.remediation,
    });
  }

  const passedRequirements = requirements.filter((r) => r.status === 'pass');
  const warnings = requirements.filter((r) => r.status === 'warning');
  const blockingIssues = requirements.filter((r) => r.status === 'fail' && r.blocking);
  const skipped = requirements.filter((r) => r.status === 'skipped');

  const status: ReleaseReadinessReport['status'] =
    blockingIssues.length > 0
      ? 'blocked'
      : warnings.length > 0
        ? 'needs-attention'
        : 'ready-for-review';

  const recommendedNextSteps = [
    ...blockingIssues.map((b) => `[Blocking] ${b.remediation ?? b.title}`),
    ...warnings.map((w) => `[Recommended] ${w.remediation ?? w.title}`),
  ];

  if (recommendedNextSteps.length === 0) {
    recommendedNextSteps.push(
      'Review generated changelog, run full test suite locally, and verify release artifacts manually before publishing.',
    );
  }

  return {
    schemaVersion: '1.0.0',
    timestamp: new Date().toISOString(),
    repositoryName: scan.repositoryName,
    version,
    latestGitTag,
    status,
    summary: {
      passed: passedRequirements.length,
      warnings: warnings.length,
      blocking: blockingIssues.length,
      skipped: skipped.length,
    },
    passedRequirements,
    warnings,
    blockingIssues,
    recommendedNextSteps,
    disclaimer:
      'Passing release-readiness checks confirms baseline metadata and artifacts only; human maintainer review and runtime verification are still required before publishing.',
  };
}
