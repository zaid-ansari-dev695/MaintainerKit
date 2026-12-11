import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import {
  isPathInside,
  MaintainerKitError,
  resolveContainedPath,
  type CheckCategory,
  type StarterTemplateKind,
} from '@maintainerkit/shared';
import { loadConfig } from '@maintainerkit/config';
import {
  CheckRegistry,
  evaluateReleaseReadiness,
  generateChangelog,
  generateStarterTemplates,
  runChecks,
  scanRepository,
} from '@maintainerkit/core';
import { BUILTIN_CHECKS } from '@maintainerkit/checks';
import { formatScanMarkdown } from '@maintainerkit/formatters';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const WORKSPACE_ROOT = path.resolve(__dirname);
const PORT = Number(process.env.PORT ?? 3000);

function createRegistry(): CheckRegistry {
  const registry = new CheckRegistry();
  registry.registerChecks(BUILTIN_CHECKS, 'builtin');
  return registry;
}

function resolveSafeWorkbenchTarget(requestedPath?: string): string {
  const raw = (requestedPath ?? '.').trim() || '.';
  if (path.isAbsolute(raw)) {
    const resolved = path.resolve(raw);
    if (!isPathInside(WORKSPACE_ROOT, resolved)) {
      throw new MaintainerKitError(
        'For local safety, the web workbench restricts scans to directories inside the current workspace. Use the MaintainerKit CLI to scan arbitrary local paths.',
        2,
        'PATH_OUTSIDE_WORKSPACE',
      );
    }
    return resolved;
  }
  return resolveContainedPath(WORKSPACE_ROOT, raw);
}

export function createApp(): express.Express {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, mode: 'local-first' });
  });

  app.get('/api/targets', (_req, res) => {
    const presets = [
      { id: 'self', label: 'MaintainerKit (Workspace Root)', path: '.' },
      {
        id: 'healthy-ts-lib',
        label: 'Example: Healthy TypeScript Library',
        path: 'examples/healthy-ts-lib',
      },
      {
        id: 'minimal-python-app',
        label: 'Example: Minimal Python App',
        path: 'examples/minimal-python-app',
      },
      { id: 'risky-node-app', label: 'Example: Risky Node App', path: 'examples/risky-node-app' },
    ].filter((t) => fs.existsSync(path.join(WORKSPACE_ROOT, t.path)));

    res.json({ workspaceRoot: WORKSPACE_ROOT, targets: presets });
  });

  app.get('/api/rules', (_req, res) => {
    const registry = createRegistry();
    res.json({ rules: registry.listMetadata() });
  });

  app.post('/api/scan', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        path?: string;
        categories?: CheckCategory[];
        runPackageAudit?: boolean;
      };
      const targetDir = resolveSafeWorkbenchTarget(body.path);
      const { config } = await loadConfig(targetDir);
      const scan = await scanRepository(targetDir, config);
      const registry = createRegistry();
      const report = await runChecks({
        scan,
        config,
        registry,
        categories:
          Array.isArray(body.categories) && body.categories.length > 0
            ? body.categories
            : undefined,
        runPackageAudit: Boolean(body.runPackageAudit),
      });
      const releaseReadiness = await evaluateReleaseReadiness(scan, report);
      const markdownReport = formatScanMarkdown(report);

      res.json({
        targetPath: body.path || '.',
        report,
        releaseReadiness,
        markdownReport,
      });
    } catch (err) {
      const status = err instanceof MaintainerKitError ? 400 : 500;
      const message = err instanceof Error ? err.message : 'Scan failed';
      res.status(status).json({ error: message });
    }
  });

  app.post('/api/changelog', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        path?: string;
        fromRef?: string;
        toRef?: string;
        version?: string;
        limit?: number;
      };
      const targetDir = resolveSafeWorkbenchTarget(body.path);
      const draft = await generateChangelog(targetDir, {
        fromRef: body.fromRef || undefined,
        toRef: body.toRef || 'HEAD',
        version: body.version || 'Unreleased',
        limit: typeof body.limit === 'number' ? Math.min(Math.max(1, body.limit), 200) : 50,
        write: false,
      });
      res.json({ draft });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to generate changelog preview';
      res.status(400).json({ error: message });
    }
  });

  app.post('/api/templates', async (req, res) => {
    try {
      const body = (req.body ?? {}) as {
        path?: string;
        kinds?: StarterTemplateKind[];
      };
      const targetDir = resolveSafeWorkbenchTarget(body.path);
      const { config } = await loadConfig(targetDir);
      const scan = await scanRepository(targetDir, config);
      const plan = await generateStarterTemplates(scan, {
        kinds: Array.isArray(body.kinds) && body.kinds.length > 0 ? body.kinds : undefined,
        write: false,
      });
      res.json({ plan });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unable to preview starter templates';
      res.status(400).json({ error: message });
    }
  });

  return app;
}

async function startServer() {
  const app = createApp();

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.join(WORKSPACE_ROOT, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`MaintainerKit workbench listening on http://localhost:${PORT}`);
  });
}

if (!process.env.VITEST) {
  void startServer();
}
