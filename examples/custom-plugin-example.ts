import type { MaintainerKitPlugin } from '@maintainerkit/shared';

/**
 * Example MaintainerKit custom check plugin.
 * Verifies that Node.js packages explicitly declare an `engines.node` constraint.
 */
export const nodeEnginesPlugin: MaintainerKitPlugin = {
  name: 'example-node-engines-plugin',
  version: '1.0.0',
  checks: [
    {
      id: 'plugin.node.engines-declared',
      title: 'Node.js package declares engines.node',
      description: 'Ensures package.json documents supported Node.js runtime versions via engines.node.',
      category: 'standards',
      ecosystems: ['node', 'typescript', 'javascript'],
      defaultSeverity: 'low',
      blockingByDefault: false,
      weight: 2,
      run: async ({ scan, readFile }) => {
        if (!scan.fileSet.has('package.json')) {
          return {
            status: 'skipped',
            explanation: 'Skipped because package.json is not present.',
            evidence: [],
            remediation: 'No action needed.',
          };
        }

        const { content } = await readFile('package.json');
        if (!content) {
          return {
            status: 'warning',
            explanation: 'Unable to read package.json.',
            evidence: [],
            remediation: 'Ensure package.json is readable.',
          };
        }

        const parsed = JSON.parse(content) as { engines?: { node?: string } };
        if (parsed.engines?.node) {
          return {
            status: 'pass',
            explanation: `package.json specifies engines.node = "${parsed.engines.node}".`,
            evidence: [{ path: 'package.json', detail: `engines.node=${parsed.engines.node}` }],
            remediation: 'No action needed.',
          };
        }

        return {
          status: 'warning',
          explanation: 'package.json does not specify an engines.node version constraint.',
          evidence: [{ path: 'package.json', detail: 'Missing engines.node' }],
          remediation: 'Add `"engines": { "node": ">=20.0.0" }` to package.json.',
        };
      },
    },
  ],
};
