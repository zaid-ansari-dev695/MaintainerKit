export type Ecosystem =
  'typescript' | 'javascript' | 'node' | 'python' | 'rust' | 'go' | 'dotnet' | 'java' | 'generic';

export type CheckCategory =
  'documentation' | 'standards' | 'workflows' | 'dependencies' | 'onboarding' | 'security';

export type CheckStatus = 'pass' | 'warning' | 'fail' | 'skipped';

export type CheckSeverity = 'info' | 'low' | 'medium' | 'high' | 'critical';

export interface CheckEvidence {
  path?: string;
  line?: number;
  detail: string;
}

export interface CheckResult {
  id: string;
  title: string;
  description: string;
  category: CheckCategory;
  status: CheckStatus;
  severity: CheckSeverity;
  blocking: boolean;
  weight: number;
  explanation: string;
  evidence: CheckEvidence[];
  remediation: string;
  docsUrl?: string;
}

export interface ScannedFileEntry {
  relativePath: string;
  sizeBytes: number;
  isSymlink: boolean;
  extension: string;
}

export interface SkippedScanEntry {
  relativePath: string;
  reason:
    | 'permission-denied'
    | 'symlink-outside-root'
    | 'symlink-loop'
    | 'too-large'
    | 'limit-reached'
    | 'read-error';
  detail: string;
}

export interface PackageMetadata {
  ecosystem: Ecosystem;
  manifestPath: string;
  name?: string;
  version?: string;
  description?: string;
  license?: string;
  repository?: string;
  homepage?: string;
  bugs?: string;
  hasBuildScript?: boolean;
  hasTestScript?: boolean;
  hasLintScript?: boolean;
  dependenciesCount: number;
  devDependenciesCount: number;
  parseError?: string;
}

export interface RepositoryScan {
  rootPath: string;
  repositoryName: string;
  isGitRepo: boolean;
  gitBranch?: string;
  ecosystems: Ecosystem[];
  primaryEcosystem: Ecosystem;
  manifests: string[];
  lockfiles: string[];
  documentationFiles: string[];
  testFiles: string[];
  workflowFiles: string[];
  licenseFiles: string[];
  packageMetadata: PackageMetadata[];
  files: ScannedFileEntry[];
  fileSet: Set<string>;
  ignoredCount: number;
  skippedEntries: SkippedScanEntry[];
  scanDurationMs: number;
  limitsReached: boolean;
}

export interface CategorySummary {
  category: CheckCategory;
  label: string;
  passed: number;
  warnings: number;
  failed: number;
  skipped: number;
  totalApplicable: number;
  earnedPoints: number;
  maxPoints: number;
  score: number | null;
}

export interface ScoreSummary {
  overall: number;
  earnedPoints: number;
  maxPoints: number;
  thresholdPassed: boolean;
  failThreshold: number;
  warningThreshold: number;
  disclaimer: string;
}

export interface ScanTotals {
  total: number;
  applicable: number;
  passed: number;
  warnings: number;
  failed: number;
  skipped: number;
  blockingFailures: number;
}

export interface ScanReport {
  schemaVersion: '1.0.0';
  tool: {
    name: 'MaintainerKit';
    version: string;
  };
  timestamp: string;
  repository: {
    name: string;
    rootPath: string;
    isGitRepo: boolean;
    gitBranch?: string;
    primaryEcosystem: Ecosystem;
    ecosystems: Ecosystem[];
    filesScanned: number;
    ignoredCount: number;
  };
  score: ScoreSummary;
  summary: ScanTotals;
  categories: CategorySummary[];
  checks: CheckResult[];
  warnings: CheckResult[];
  failures: CheckResult[];
  recommendedFixes: Array<{
    checkId: string;
    title: string;
    severity: CheckSeverity;
    blocking: boolean;
    remediation: string;
  }>;
  limitations: string[];
}

export interface ReleaseRequirement {
  id: string;
  title: string;
  status: CheckStatus;
  blocking: boolean;
  explanation: string;
  evidence: CheckEvidence[];
  remediation?: string;
}

export interface ReleaseReadinessReport {
  schemaVersion: '1.0.0';
  timestamp: string;
  repositoryName: string;
  version?: string;
  latestGitTag?: string;
  status: 'ready-for-review' | 'needs-attention' | 'blocked';
  summary: {
    passed: number;
    warnings: number;
    blocking: number;
    skipped: number;
  };
  passedRequirements: ReleaseRequirement[];
  warnings: ReleaseRequirement[];
  blockingIssues: ReleaseRequirement[];
  recommendedNextSteps: string[];
  disclaimer: string;
}

export interface ChangelogCommit {
  hash: string;
  shortHash: string;
  date: string;
  author: string;
  subject: string;
  type: string;
  scope?: string;
  description: string;
  breaking: boolean;
}

export interface ChangelogDraft {
  version: string;
  date: string;
  fromRef?: string;
  toRef: string;
  commitCount: number;
  sections: Array<{
    type: string;
    title: string;
    commits: ChangelogCommit[];
  }>;
  markdown: string;
  hasExistingChangelog: boolean;
}

export type StarterTemplateKind =
  | 'contributing'
  | 'code-of-conduct'
  | 'security'
  | 'changelog'
  | 'editorconfig'
  | 'gitignore'
  | 'pr-template'
  | 'issue-bug'
  | 'issue-feature'
  | 'config';

export interface StarterTemplatePlanItem {
  kind: StarterTemplateKind;
  relativePath: string;
  title: string;
  exists: boolean;
  action: 'create' | 'skip-existing' | 'overwrite';
  content: string;
}

export interface StarterTemplateResult {
  dryRun: boolean;
  items: StarterTemplatePlanItem[];
  createdPaths: string[];
  skippedPaths: string[];
  overwrittenPaths: string[];
  disclaimer: string;
}

export interface CheckContext {
  scan: RepositoryScan;
  readFile: (
    relativePath: string,
    maxBytes?: number,
  ) => Promise<{
    content: string | null;
    truncated: boolean;
    error?: string;
    skippedReason?: string;
  }>;
  runPackageAudit: boolean;
  pinnedActionsMode: 'warn-unpinned' | 'strict-sha' | 'ignore';
  requireLockfile: boolean;
}

export interface CheckDefinition {
  id: string;
  title: string;
  description: string;
  category: CheckCategory;
  ecosystems: Ecosystem[] | 'all';
  defaultSeverity: CheckSeverity;
  blockingByDefault: boolean;
  weight: number;
  docsUrl?: string;
  run: (context: CheckContext) => Promise<
    Omit<
      CheckResult,
      'id' | 'title' | 'description' | 'category' | 'weight' | 'docsUrl' | 'severity' | 'blocking'
    > & {
      severity?: CheckSeverity;
      blocking?: boolean;
    }
  >;
}

export interface CheckRuleMetadata {
  id: string;
  title: string;
  description: string;
  category: CheckCategory;
  ecosystems: Ecosystem[] | 'all';
  defaultSeverity: CheckSeverity;
  blockingByDefault: boolean;
  weight: number;
  docsUrl?: string;
  source: 'builtin' | 'plugin';
}

export interface MaintainerKitPlugin {
  name: string;
  version: string;
  checks: CheckDefinition[];
}
