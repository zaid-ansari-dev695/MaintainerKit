import type {
  CategorySummary,
  CheckCategory,
  CheckResult,
  ScoreSummary,
} from '@maintainerkit/shared';
import type { MaintainerKitConfig } from '@maintainerkit/config';

export const CATEGORY_LABELS: Record<CheckCategory, string> = {
  documentation: 'Documentation',
  standards: 'Repository standards',
  workflows: 'GitHub workflows',
  dependencies: 'Dependencies',
  onboarding: 'Contributor onboarding',
  security: 'Security hygiene',
};

const ALL_CATEGORIES: CheckCategory[] = [
  'documentation',
  'standards',
  'workflows',
  'dependencies',
  'onboarding',
  'security',
];

export const SCORE_DISCLAIMER =
  'This score reflects baseline repository hygiene and static checks only. A score of 100 is not a guarantee of security, reliability, or production readiness.';

export function computeScore(
  checks: CheckResult[],
  config: MaintainerKitConfig,
): { categories: CategorySummary[]; score: ScoreSummary } {
  const categories: CategorySummary[] = [];

  for (const category of ALL_CATEGORIES) {
    const catChecks = checks.filter((c) => c.category === category);
    const passed = catChecks.filter((c) => c.status === 'pass').length;
    const warnings = catChecks.filter((c) => c.status === 'warning').length;
    const failed = catChecks.filter((c) => c.status === 'fail').length;
    const skipped = catChecks.filter((c) => c.status === 'skipped').length;
    const applicable = catChecks.filter((c) => c.status !== 'skipped');

    let maxPoints = 0;
    let earnedPoints = 0;
    for (const check of applicable) {
      maxPoints += check.weight;
      if (check.status === 'pass') {
        earnedPoints += check.weight;
      } else if (check.status === 'warning') {
        earnedPoints += check.weight * 0.5;
      }
    }

    const catScore = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : null;
    categories.push({
      category,
      label: CATEGORY_LABELS[category],
      passed,
      warnings,
      failed,
      skipped,
      totalApplicable: applicable.length,
      earnedPoints: Number(earnedPoints.toFixed(2)),
      maxPoints,
      score: catScore,
    });
  }

  let weightedScoreSum = 0;
  let activeCategoryWeightSum = 0;
  let totalEarnedPoints = 0;
  let totalMaxPoints = 0;

  for (const cat of categories) {
    totalEarnedPoints += cat.earnedPoints;
    totalMaxPoints += cat.maxPoints;
    if (cat.score !== null) {
      const catWeight = config.scoring.weights[cat.category] ?? 0;
      weightedScoreSum += cat.score * catWeight;
      activeCategoryWeightSum += catWeight;
    }
  }

  const overall =
    activeCategoryWeightSum > 0
      ? Math.round(weightedScoreSum / activeCategoryWeightSum)
      : totalMaxPoints > 0
        ? Math.round((totalEarnedPoints / totalMaxPoints) * 100)
        : 0;

  const blockingFailures = checks.filter((c) => c.status === 'fail' && c.blocking).length;
  const thresholdPassed = overall >= config.scoring.failThreshold && blockingFailures === 0;

  return {
    categories,
    score: {
      overall,
      earnedPoints: Number(totalEarnedPoints.toFixed(2)),
      maxPoints: totalMaxPoints,
      thresholdPassed,
      failThreshold: config.scoring.failThreshold,
      warningThreshold: config.scoring.warningThreshold,
      disclaimer: SCORE_DISCLAIMER,
    },
  };
}
