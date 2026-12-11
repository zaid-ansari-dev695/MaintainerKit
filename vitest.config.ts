import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    alias: {
      '@maintainerkit/shared': path.resolve(__dirname, 'packages/shared/src/index.ts'),
      '@maintainerkit/config': path.resolve(__dirname, 'packages/config/src/index.ts'),
      '@maintainerkit/core': path.resolve(__dirname, 'packages/core/src/index.ts'),
      '@maintainerkit/checks': path.resolve(__dirname, 'packages/checks/src/index.ts'),
      '@maintainerkit/formatters': path.resolve(__dirname, 'packages/formatters/src/index.ts'),
      '@maintainerkit/cli': path.resolve(__dirname, 'apps/cli/src/index.ts'),
      '@maintainerkit/github-action': path.resolve(__dirname, 'apps/github-action/src/index.ts'),
    },
  },
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
    testTimeout: 15000,
  },
});
