import { z } from 'zod';
import type { CheckCategory, CheckSeverity } from '@maintainerkit/shared';

export const CheckSeveritySchema = z.enum(['info', 'low', 'medium', 'high', 'critical']);

export const CategoryWeightsSchema = z.object({
  documentation: z.number().min(0).max(100).default(20),
  standards: z.number().min(0).max(100).default(20),
  workflows: z.number().min(0).max(100).default(20),
  dependencies: z.number().min(0).max(100).default(15),
  onboarding: z.number().min(0).max(100).default(10),
  security: z.number().min(0).max(100).default(15),
});

export const MaintainerKitConfigSchema = z
  .object({
    excludePaths: z.array(z.string().min(1)).default([]),
    enabledChecks: z.array(z.string().min(1)).default([]),
    disabledChecks: z.array(z.string().min(1)).default([]),
    severityOverrides: z.record(z.string(), CheckSeveritySchema).default({}),
    scoring: z
      .object({
        weights: CategoryWeightsSchema.default({
          documentation: 20,
          standards: 20,
          workflows: 20,
          dependencies: 15,
          onboarding: 10,
          security: 15,
        }),
        failThreshold: z.number().min(0).max(100).default(0),
        warningThreshold: z.number().min(0).max(100).default(70),
      })
      .default({
        weights: {
          documentation: 20,
          standards: 20,
          workflows: 20,
          dependencies: 15,
          onboarding: 10,
          security: 15,
        },
        failThreshold: 0,
        warningThreshold: 70,
      }),
    output: z
      .object({
        format: z.enum(['terminal', 'markdown', 'json']).default('terminal'),
        color: z.boolean().default(true),
        verbose: z.boolean().default(false),
      })
      .default({
        format: 'terminal',
        color: true,
        verbose: false,
      }),
    ecosystems: z
      .object({
        runPackageAudit: z.boolean().default(false),
        requireLockfile: z.boolean().default(true),
        pinnedActionsMode: z
          .enum(['warn-unpinned', 'strict-sha', 'ignore'])
          .default('warn-unpinned'),
      })
      .default({
        runPackageAudit: false,
        requireLockfile: true,
        pinnedActionsMode: 'warn-unpinned',
      }),
    scanner: z
      .object({
        maxFileSizeBytes: z
          .number()
          .int()
          .min(1024)
          .max(10 * 1024 * 1024)
          .default(512 * 1024),
        maxFiles: z.number().int().min(10).max(100000).default(15000),
      })
      .default({
        maxFileSizeBytes: 512 * 1024,
        maxFiles: 15000,
      }),
  })
  .strict();

export type MaintainerKitConfig = z.infer<typeof MaintainerKitConfigSchema>;

export const DEFAULT_CATEGORY_WEIGHTS: Record<CheckCategory, number> = {
  documentation: 20,
  standards: 20,
  workflows: 20,
  dependencies: 15,
  onboarding: 10,
  security: 15,
};

export const DEFAULT_CONFIG: MaintainerKitConfig = MaintainerKitConfigSchema.parse({});

export type SeverityOverrideMap = Record<string, CheckSeverity>;
