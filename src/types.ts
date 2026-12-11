import type {
  ChangelogDraft,
  CheckRuleMetadata,
  ReleaseReadinessReport,
  ScanReport,
  StarterTemplateResult,
} from '@maintainerkit/shared';

export type WorkbenchView = 'overview' | 'checks' | 'release' | 'generators' | 'rules';

export interface TargetPreset {
  id: string;
  label: string;
  path: string;
}

export interface ScanApiResponse {
  targetPath: string;
  report: ScanReport;
  releaseReadiness: ReleaseReadinessReport;
  markdownReport: string;
}

export interface ChangelogApiResponse {
  draft: ChangelogDraft;
}

export interface TemplatesApiResponse {
  plan: StarterTemplateResult;
}

export interface RulesApiResponse {
  rules: CheckRuleMetadata[];
}
