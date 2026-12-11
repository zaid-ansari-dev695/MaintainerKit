import YAML from 'yaml';
import type { CheckDefinition, CheckEvidence } from '@maintainerkit/shared';

interface ParsedWorkflow {
  path: string;
  raw: string;
  doc: Record<string, unknown> | null;
  parseError?: string;
}

const DANGEROUS_EXPRESSIONS = [
  'github.event.issue.title',
  'github.event.issue.body',
  'github.event.pull_request.title',
  'github.event.pull_request.body',
  'github.event.comment.body',
  'github.event.review.body',
  'github.event.review_comment.body',
  'github.event.discussion.title',
  'github.event.discussion.body',
  'github.head_ref',
];

const SHA_PIN_REGEX = /^[a-f0-9]{40}$/i;

async function loadWorkflows(
  workflowFiles: string[],
  readFile: (p: string) => Promise<{ content: string | null; error?: string }>,
): Promise<ParsedWorkflow[]> {
  const results: ParsedWorkflow[] = [];
  for (const wfPath of workflowFiles) {
    const { content, error } = await readFile(wfPath);
    if (content === null) {
      results.push({
        path: wfPath,
        raw: '',
        doc: null,
        parseError: error ?? 'Unable to read workflow file',
      });
      continue;
    }
    try {
      const parsed = YAML.parse(content, { schema: 'core' });
      if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
        results.push({
          path: wfPath,
          raw: content,
          doc: null,
          parseError: 'Workflow YAML did not parse to an object.',
        });
      } else {
        results.push({ path: wfPath, raw: content, doc: parsed as Record<string, unknown> });
      }
    } catch (err) {
      results.push({
        path: wfPath,
        raw: content,
        doc: null,
        parseError: err instanceof Error ? err.message : 'Invalid YAML syntax',
      });
    }
  }
  return results;
}

function getJobs(doc: Record<string, unknown>): Array<[string, Record<string, unknown>]> {
  const jobs = doc.jobs;
  if (!jobs || typeof jobs !== 'object' || Array.isArray(jobs)) return [];
  return Object.entries(jobs as Record<string, unknown>).filter(
    (entry): entry is [string, Record<string, unknown>] =>
      Boolean(entry[1]) && typeof entry[1] === 'object' && !Array.isArray(entry[1]),
  );
}

export const workflowChecks: CheckDefinition[] = [
  {
    id: 'gh.workflows.present',
    title: 'GitHub Actions workflow files exist',
    description: 'Checks whether workflow files exist under .github/workflows/.',
    category: 'workflows',
    ecosystems: 'all',
    defaultSeverity: 'low',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#ghworkflowspresent',
    run: async ({ scan }) => {
      if (scan.workflowFiles.length === 0) {
        return {
          status: 'warning',
          explanation: 'No workflow files found under .github/workflows/.',
          evidence: [],
          remediation: 'Add a CI workflow (e.g. .github/workflows/ci.yml) if using GitHub Actions.',
        };
      }
      return {
        status: 'pass',
        explanation: `Found ${scan.workflowFiles.length} GitHub Actions workflow file(s).`,
        evidence: scan.workflowFiles.map((w) => ({ path: w, detail: 'Workflow file' })),
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'gh.workflows.valid-yaml',
    title: 'Workflow files contain valid YAML',
    description: 'Parses every .github/workflows/*.yml file using a safe YAML parser.',
    category: 'workflows',
    ecosystems: 'all',
    defaultSeverity: 'high',
    blockingByDefault: true,
    weight: 4,
    docsUrl: 'docs/checks.md#ghworkflowsvalid-yaml',
    run: async ({ scan, readFile }) => {
      if (scan.workflowFiles.length === 0) {
        return {
          status: 'skipped',
          explanation: 'Skipped because no .github/workflows files exist.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }
      const workflows = await loadWorkflows(scan.workflowFiles, readFile);
      const invalid = workflows.filter((w) => w.parseError);
      if (invalid.length > 0) {
        return {
          status: 'fail',
          blocking: true,
          explanation: `${invalid.length} workflow file(s) contain invalid YAML.`,
          evidence: invalid.map((w) => ({ path: w.path, detail: w.parseError ?? 'Invalid YAML' })),
          remediation: 'Fix YAML syntax errors in the reported workflow files.',
        };
      }
      return {
        status: 'pass',
        explanation: `All ${workflows.length} workflow file(s) parsed as valid YAML.`,
        evidence: workflows.map((w) => ({ path: w.path, detail: 'Valid YAML' })),
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'gh.workflows.metadata',
    title: 'Workflows define name and triggers',
    description: 'Checks that each workflow defines a descriptive name and event triggers (on).',
    category: 'workflows',
    ecosystems: 'all',
    defaultSeverity: 'low',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#ghworkflowsmetadata',
    run: async ({ scan, readFile }) => {
      if (scan.workflowFiles.length === 0) {
        return {
          status: 'skipped',
          explanation: 'Skipped because no .github/workflows files exist.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }
      const workflows = await loadWorkflows(scan.workflowFiles, readFile);
      const issues: CheckEvidence[] = [];

      for (const wf of workflows) {
        if (!wf.doc) continue;
        if (typeof wf.doc.name !== 'string' || !wf.doc.name.trim()) {
          issues.push({ path: wf.path, detail: 'Missing top-level workflow "name"' });
        }
        const triggers = wf.doc.on ?? wf.doc.true;
        if (!triggers) {
          issues.push({ path: wf.path, detail: 'Missing top-level "on" trigger configuration' });
        }
      }

      if (issues.length > 0) {
        return {
          status: 'warning',
          explanation: `Found ${issues.length} missing workflow name or trigger declaration(s).`,
          evidence: issues,
          remediation: 'Ensure every workflow defines a clear `name:` and explicit `on:` triggers.',
        };
      }

      return {
        status: 'pass',
        explanation: 'All workflows define explicit names and triggers.',
        evidence: workflows.map((w) => ({
          path: w.path,
          detail: `name=${String(w.doc?.name ?? '')}`,
        })),
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'gh.workflows.permissions',
    title: 'Workflow permissions follow least privilege',
    description:
      'Detects overly broad permissions (write-all) or omitted explicit workflow permissions.',
    category: 'workflows',
    ecosystems: 'all',
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 3,
    docsUrl: 'docs/checks.md#ghworkflowspermissions',
    run: async ({ scan, readFile }) => {
      if (scan.workflowFiles.length === 0) {
        return {
          status: 'skipped',
          explanation: 'Skipped because no .github/workflows files exist.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }
      const workflows = await loadWorkflows(scan.workflowFiles, readFile);
      const criticalIssues: CheckEvidence[] = [];
      const warnings: CheckEvidence[] = [];

      for (const wf of workflows) {
        if (!wf.doc) continue;
        const topPerm = wf.doc.permissions;
        if (topPerm === 'write-all') {
          criticalIssues.push({
            path: wf.path,
            detail: 'Workflow grants `permissions: write-all` to GITHUB_TOKEN.',
          });
          continue;
        }
        if (topPerm === undefined) {
          const jobs = getJobs(wf.doc);
          const allJobsHavePerms =
            jobs.length > 0 && jobs.every(([, job]) => job.permissions !== undefined);
          if (!allJobsHavePerms) {
            warnings.push({
              path: wf.path,
              detail:
                'Top-level `permissions` is omitted; defaulting to repository token defaults.',
            });
          }
        }
      }

      if (criticalIssues.length > 0) {
        return {
          status: 'fail',
          severity: 'high',
          blocking: true,
          explanation:
            'One or more workflows grant excessive `write-all` permissions. Note: static permission checks do not guarantee workflow security.',
          evidence: [...criticalIssues, ...warnings],
          remediation:
            'Set explicit minimal permissions at the workflow top level (for example `permissions: { contents: read }`).',
        };
      }

      if (warnings.length > 0) {
        return {
          status: 'warning',
          explanation: `${warnings.length} workflow(s) do not explicitly declare top-level least-privilege \`permissions\`.`,
          evidence: warnings,
          remediation:
            'Add explicit `permissions: contents: read` (plus only needed write scopes per job).',
        };
      }

      return {
        status: 'pass',
        explanation:
          'All workflows define explicit non-write-all permissions. Note: static analysis cannot verify runtime token usage.',
        evidence: workflows.map((w) => ({
          path: w.path,
          detail: 'Explicit permissions configured',
        })),
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'gh.workflows.pinned-actions',
    title: 'Third-party actions are pinned to commit SHAs',
    description:
      'Inspects `uses:` references in workflows for unpinned branch or mutable version tags.',
    category: 'workflows',
    ecosystems: 'all',
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 3,
    docsUrl: 'docs/checks.md#ghworkflowspinned-actions',
    run: async ({ scan, readFile, pinnedActionsMode }) => {
      if (scan.workflowFiles.length === 0 || pinnedActionsMode === 'ignore') {
        return {
          status: 'skipped',
          explanation:
            scan.workflowFiles.length === 0
              ? 'Skipped because no .github/workflows files exist.'
              : 'Skipped because ecosystems.pinnedActionsMode is set to ignore.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }

      const workflows = await loadWorkflows(scan.workflowFiles, readFile);
      const unpinned: CheckEvidence[] = [];
      const mutableBranches: CheckEvidence[] = [];
      let totalUses = 0;

      for (const wf of workflows) {
        if (!wf.doc) continue;
        for (const [jobName, job] of getJobs(wf.doc)) {
          const steps = Array.isArray(job.steps) ? job.steps : [];
          for (const step of steps) {
            if (!step || typeof step !== 'object') continue;
            const uses = (step as Record<string, unknown>).uses;
            if (typeof uses !== 'string') continue;
            if (uses.startsWith('./') || uses.startsWith('docker://')) continue;

            totalUses++;
            const atIndex = uses.lastIndexOf('@');
            if (atIndex === -1) {
              mutableBranches.push({
                path: wf.path,
                detail: `Job "${jobName}": "${uses}" has no version/ref`,
              });
              continue;
            }
            const ref = uses.slice(atIndex + 1).trim();
            if (!SHA_PIN_REGEX.test(ref)) {
              if (/^(main|master|dev|latest|head)$/i.test(ref)) {
                mutableBranches.push({
                  path: wf.path,
                  detail: `Job "${jobName}": "${uses}" points to mutable branch "${ref}"`,
                });
              } else {
                unpinned.push({
                  path: wf.path,
                  detail: `Job "${jobName}": "${uses}" uses tag "${ref}" instead of a 40-char commit SHA`,
                });
              }
            }
          }
        }
      }

      if (mutableBranches.length > 0) {
        return {
          status: 'fail',
          severity: 'high',
          blocking: true,
          explanation: `Found ${mutableBranches.length} action reference(s) pointing to mutable branches (such as @main/@master).`,
          evidence: [...mutableBranches, ...unpinned].slice(0, 15),
          remediation:
            'Pin GitHub Actions to full 40-character commit SHAs (with a version comment like `# v4.2.2`).',
        };
      }

      if (unpinned.length > 0) {
        const strict = pinnedActionsMode === 'strict-sha';
        return {
          status: strict ? 'fail' : 'warning',
          blocking: strict,
          explanation: `Found ${unpinned.length} action reference(s) using mutable tags instead of full commit SHAs (out of ${totalUses} inspected).`,
          evidence: unpinned.slice(0, 15),
          remediation:
            'Pin third-party actions to full 40-character commit SHAs to prevent upstream tag re-pointing.',
        };
      }

      return {
        status: 'pass',
        explanation: `All ${totalUses} external action reference(s) are pinned to commit SHAs.`,
        evidence: [{ detail: `${totalUses} action uses verified` }],
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'gh.workflows.pull-request-target',
    title: 'Safe pull_request_target trigger usage',
    description:
      'Detects risky pull_request_target triggers, especially when checking out untrusted PR head code.',
    category: 'workflows',
    ecosystems: 'all',
    defaultSeverity: 'high',
    blockingByDefault: true,
    weight: 4,
    docsUrl: 'docs/checks.md#ghworkflowspull-request-target',
    run: async ({ scan, readFile }) => {
      if (scan.workflowFiles.length === 0) {
        return {
          status: 'skipped',
          explanation: 'Skipped because no .github/workflows files exist.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }
      const workflows = await loadWorkflows(scan.workflowFiles, readFile);
      const dangerous: CheckEvidence[] = [];
      const warnings: CheckEvidence[] = [];

      for (const wf of workflows) {
        if (!wf.doc) continue;
        const triggers = wf.doc.on ?? wf.doc.true;
        const hasPrTarget =
          triggers === 'pull_request_target' ||
          (Array.isArray(triggers) && triggers.includes('pull_request_target')) ||
          (Boolean(triggers) &&
            typeof triggers === 'object' &&
            'pull_request_target' in (triggers as Record<string, unknown>));

        if (!hasPrTarget) continue;

        const checksOutPrHead =
          wf.raw.includes('github.event.pull_request.head.sha') ||
          wf.raw.includes('github.event.pull_request.head.ref') ||
          wf.raw.includes('pull/${{ github.event.pull_request.number }}/head');

        if (checksOutPrHead) {
          dangerous.push({
            path: wf.path,
            detail: 'Uses `pull_request_target` while checking out untrusted PR head code.',
          });
        } else {
          warnings.push({
            path: wf.path,
            detail:
              'Uses `pull_request_target`; ensure no untrusted PR code or artifacts are executed.',
          });
        }
      }

      if (dangerous.length > 0) {
        return {
          status: 'fail',
          severity: 'critical',
          blocking: true,
          explanation:
            'Detected `pull_request_target` combined with PR head checkout, which can expose repository secrets and write tokens to untrusted PR code.',
          evidence: dangerous,
          remediation:
            'Switch to `pull_request` or split privileged steps into a separate `workflow_run` workflow without executing untrusted PR code.',
        };
      }

      if (warnings.length > 0) {
        return {
          status: 'warning',
          severity: 'medium',
          blocking: false,
          explanation:
            'Detected `pull_request_target` trigger. Static analysis cannot confirm all downstream steps are safe.',
          evidence: warnings,
          remediation:
            'Verify `pull_request_target` is strictly required and never checks out or runs code from the PR head.',
        };
      }

      return {
        status: 'pass',
        explanation: 'No `pull_request_target` triggers detected.',
        evidence: workflows.map((w) => ({
          path: w.path,
          detail: 'No pull_request_target trigger',
        })),
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'gh.workflows.script-interpolation',
    title: 'No unsafe expression interpolation in run scripts',
    description:
      'Detects untrusted GitHub event context expressions interpolated directly inside `run:` shell commands.',
    category: 'workflows',
    ecosystems: 'all',
    defaultSeverity: 'high',
    blockingByDefault: true,
    weight: 4,
    docsUrl: 'docs/checks.md#ghworkflowsscript-interpolation',
    run: async ({ scan, readFile }) => {
      if (scan.workflowFiles.length === 0) {
        return {
          status: 'skipped',
          explanation: 'Skipped because no .github/workflows files exist.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }
      const workflows = await loadWorkflows(scan.workflowFiles, readFile);
      const findings: CheckEvidence[] = [];

      for (const wf of workflows) {
        if (!wf.doc) continue;
        for (const [jobName, job] of getJobs(wf.doc)) {
          const steps = Array.isArray(job.steps) ? job.steps : [];
          for (const step of steps) {
            if (!step || typeof step !== 'object') continue;
            const runScript = (step as Record<string, unknown>).run;
            if (typeof runScript !== 'string') continue;

            for (const expr of DANGEROUS_EXPRESSIONS) {
              if (runScript.includes(expr)) {
                findings.push({
                  path: wf.path,
                  detail: `Job "${jobName}" interpolates "${expr}" inside a \`run:\` script.`,
                });
              }
            }
          }
        }
      }

      if (findings.length > 0) {
        return {
          status: 'fail',
          blocking: true,
          explanation: `Found ${findings.length} potentially unsafe expression interpolation(s) inside workflow \`run:\` blocks.`,
          evidence: findings,
          remediation:
            'Pass untrusted event values via `env:` variables and quote them safely (`"$VAR"`) instead of inline `${{ ... }}` interpolation.',
        };
      }

      return {
        status: 'pass',
        explanation:
          'No common untrusted `${{ github.event.* }}` interpolations detected inside `run:` blocks. Note: static checks can miss other injection paths.',
        evidence: workflows.map((w) => ({ path: w.path, detail: 'Run scripts checked' })),
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'gh.workflows.hardening',
    title: 'Workflows configure timeouts and concurrency controls',
    description:
      'Checks that workflow jobs specify `timeout-minutes` and workflows define `concurrency` where useful.',
    category: 'workflows',
    ecosystems: 'all',
    defaultSeverity: 'low',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#ghworkflowshardening',
    run: async ({ scan, readFile }) => {
      if (scan.workflowFiles.length === 0) {
        return {
          status: 'skipped',
          explanation: 'Skipped because no .github/workflows files exist.',
          evidence: [],
          remediation: 'No action needed.',
        };
      }
      const workflows = await loadWorkflows(scan.workflowFiles, readFile);
      const issues: CheckEvidence[] = [];

      for (const wf of workflows) {
        if (!wf.doc) continue;
        if (wf.doc.concurrency === undefined) {
          issues.push({ path: wf.path, detail: 'Missing top-level `concurrency` control' });
        }
        for (const [jobName, job] of getJobs(wf.doc)) {
          if (job['timeout-minutes'] === undefined) {
            issues.push({
              path: wf.path,
              detail: `Job "${jobName}" omits \`timeout-minutes\` (defaults to 360 minutes)`,
            });
          }
        }
      }

      if (issues.length > 0) {
        return {
          status: 'warning',
          explanation: `Found ${issues.length} workflow hardening improvement(s) for timeouts or concurrency.`,
          evidence: issues.slice(0, 15),
          remediation:
            'Add `timeout-minutes` to jobs and `concurrency` groups to cancel redundant PR runs.',
        };
      }

      return {
        status: 'pass',
        explanation: 'All workflows define concurrency controls and job timeouts.',
        evidence: workflows.map((w) => ({ path: w.path, detail: 'Timeouts and concurrency set' })),
        remediation: 'No action needed.',
      };
    },
  },
];
