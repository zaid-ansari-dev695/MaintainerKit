import {
  EXIT_CODES,
  MaintainerKitError,
  type CheckDefinition,
  type CheckRuleMetadata,
  type MaintainerKitPlugin,
} from '@maintainerkit/shared';

export class CheckRegistry {
  private readonly checks = new Map<
    string,
    { def: CheckDefinition; source: 'builtin' | 'plugin' }
  >();

  registerCheck(def: CheckDefinition, source: 'builtin' | 'plugin' = 'builtin'): void {
    if (!def.id || !/^[a-z0-9][a-z0-9._-]+$/.test(def.id)) {
      throw new MaintainerKitError(
        `Invalid check ID "${def.id}". Check IDs must use lowercase alphanumeric, ".", "_", or "-" characters.`,
        EXIT_CODES.INVALID_ARGS,
        'INVALID_PLUGIN',
      );
    }
    if (this.checks.has(def.id)) {
      throw new MaintainerKitError(
        `Duplicate check ID registered: ${def.id}`,
        EXIT_CODES.INVALID_ARGS,
        'DUPLICATE_CHECK',
      );
    }
    this.checks.set(def.id, { def, source });
  }

  registerChecks(defs: CheckDefinition[], source: 'builtin' | 'plugin' = 'builtin'): void {
    for (const def of defs) {
      this.registerCheck(def, source);
    }
  }

  registerPlugin(plugin: MaintainerKitPlugin): void {
    if (!plugin.name || !plugin.version || !Array.isArray(plugin.checks)) {
      throw new MaintainerKitError(
        'Invalid MaintainerKit plugin: name, version, and checks array are required.',
        EXIT_CODES.INVALID_ARGS,
        'INVALID_PLUGIN',
      );
    }
    this.registerChecks(plugin.checks, 'plugin');
  }

  getAll(): CheckDefinition[] {
    return [...this.checks.values()].map((item) => item.def);
  }

  listMetadata(): CheckRuleMetadata[] {
    return [...this.checks.values()].map(({ def, source }) => ({
      id: def.id,
      title: def.title,
      description: def.description,
      category: def.category,
      ecosystems: def.ecosystems,
      defaultSeverity: def.defaultSeverity,
      blockingByDefault: def.blockingByDefault,
      weight: def.weight,
      docsUrl: def.docsUrl,
      source,
    }));
  }
}
