import type { CheckDefinition } from '@maintainerkit/shared';
import { markdownChecks } from './markdown.js';
import { standardsChecks } from './standards.js';
import { secretChecks } from './secrets.js';
import { workflowChecks } from './workflows.js';
import { dependencyChecks } from './dependencies.js';
import { onboardingChecks } from './onboarding.js';

export const BUILTIN_CHECKS: CheckDefinition[] = [
  ...markdownChecks,
  ...standardsChecks,
  ...workflowChecks,
  ...dependencyChecks,
  ...onboardingChecks,
  ...secretChecks,
];

export {
  markdownChecks,
  standardsChecks,
  secretChecks,
  workflowChecks,
  dependencyChecks,
  onboardingChecks,
};
