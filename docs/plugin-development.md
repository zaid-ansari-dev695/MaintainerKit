# Plugin Development

MaintainerKit supports custom checks through `CheckRegistry` and the `MaintainerKitPlugin` interface in `@maintainerkit/shared` and `@maintainerkit/core`.

## Security Rule

Plugins must be explicitly imported and registered by the caller. MaintainerKit **never** discovers or executes arbitrary code inside a scanned target repository.

## Plugin Interface

```ts
import type { MaintainerKitPlugin } from '@maintainerkit/shared';

export const myPlugin: MaintainerKitPlugin = {
  name: 'my-org-checks',
  version: '1.0.0',
  checks: [
    {
      id: 'org.package.engines',
      title: 'Declare Node.js engines constraint',
      description: 'Checks package.json for engines.node.',
      category: 'standards',
      ecosystems: ['node', 'typescript', 'javascript'],
      defaultSeverity: 'low',
      blockingByDefault: false,
      weight: 2,
      run: async ({ scan, readFile }) => {
        // Inspect scan metadata or safely read files via readFile()
        return {
          status: 'pass',
          explanation: 'Verified.',
          evidence: [],
          remediation: 'No action needed.',
        };
      },
    },
  ],
};
```

See [examples/custom-plugin-example.ts](../examples/custom-plugin-example.ts) for a complete runnable example.

## Registering a Plugin

```ts
import { CheckRegistry, runChecks, scanRepository } from '@maintainerkit/core';
import { BUILTIN_CHECKS } from '@maintainerkit/checks';
import { loadConfig } from '@maintainerkit/config';
import { nodeEnginesPlugin } from './examples/custom-plugin-example.js';

const { config } = await loadConfig('./my-repo');
const scan = await scanRepository('./my-repo', config);
const registry = new CheckRegistry();
registry.registerChecks(BUILTIN_CHECKS, 'builtin');
registry.registerPlugin(nodeEnginesPlugin);

const report = await runChecks({ scan, config, registry });
```
