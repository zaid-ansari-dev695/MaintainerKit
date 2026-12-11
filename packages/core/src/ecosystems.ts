import path from 'node:path';
import type { Ecosystem, PackageMetadata, ScannedFileEntry } from '@maintainerkit/shared';

const LANGUAGE_EXT_MAP: Record<string, Ecosystem> = {
  '.ts': 'typescript',
  '.tsx': 'typescript',
  '.mts': 'typescript',
  '.cts': 'typescript',
  '.js': 'javascript',
  '.jsx': 'javascript',
  '.mjs': 'javascript',
  '.cjs': 'javascript',
  '.py': 'python',
  '.rs': 'rust',
  '.go': 'go',
  '.cs': 'dotnet',
  '.fs': 'dotnet',
  '.vb': 'dotnet',
  '.java': 'java',
  '.kt': 'java',
};

export function detectEcosystems(files: ScannedFileEntry[]): {
  ecosystems: Ecosystem[];
  primaryEcosystem: Ecosystem;
} {
  const counts = new Map<Ecosystem, number>();
  const addScore = (eco: Ecosystem, weight: number) => {
    counts.set(eco, (counts.get(eco) ?? 0) + weight);
  };

  for (const file of files) {
    const base = path.posix.basename(file.relativePath);
    const lower = base.toLowerCase();

    if (lower === 'package.json') addScore('node', 15);
    if (lower === 'tsconfig.json') addScore('typescript', 20);
    if (lower === 'pyproject.toml' || lower === 'requirements.txt' || lower === 'setup.py') {
      addScore('python', 20);
    }
    if (lower === 'cargo.toml') addScore('rust', 20);
    if (lower === 'go.mod') addScore('go', 20);
    if (lower.endsWith('.csproj') || lower.endsWith('.fsproj') || lower.endsWith('.sln')) {
      addScore('dotnet', 20);
    }
    if (lower === 'pom.xml' || lower === 'build.gradle' || lower === 'build.gradle.kts') {
      addScore('java', 20);
    }

    const extEco = LANGUAGE_EXT_MAP[file.extension.toLowerCase()];
    if (extEco) {
      addScore(extEco, 1);
      if (extEco === 'typescript' || extEco === 'javascript') {
        addScore('node', 0.25);
      }
    }
  }

  const ordered = [...counts.entries()]
    .filter(([, score]) => score >= 1)
    .sort((a, b) => b[1] - a[1])
    .map(([eco]) => eco);

  if (ordered.length === 0) {
    return { ecosystems: ['generic'], primaryEcosystem: 'generic' };
  }

  return {
    ecosystems: ordered,
    primaryEcosystem: ordered[0]!,
  };
}

function extractTomlString(content: string, key: string): string | undefined {
  const match = content.match(new RegExp(`^\\s*${key}\\s*=\\s*["']([^"']+)["']`, 'm'));
  return match?.[1];
}

function extractXmlTag(content: string, tag: string): string | undefined {
  const match = content.match(new RegExp(`<${tag}>([^<]+)</${tag}>`, 'i'));
  return match?.[1]?.trim();
}

export async function parsePackageManifests(
  manifests: string[],
  readFile: (relativePath: string) => Promise<{ content: string | null; error?: string }>,
): Promise<PackageMetadata[]> {
  const results: PackageMetadata[] = [];

  for (const manifestPath of manifests) {
    const base = path.posix.basename(manifestPath).toLowerCase();
    const { content, error } = await readFile(manifestPath);
    if (content === null) {
      results.push({
        ecosystem: 'generic',
        manifestPath,
        dependenciesCount: 0,
        devDependenciesCount: 0,
        parseError: error ?? 'Unable to read manifest',
      });
      continue;
    }

    if (base === 'package.json') {
      try {
        const parsed = JSON.parse(content) as Record<string, unknown>;
        const scripts = (
          parsed.scripts && typeof parsed.scripts === 'object' ? parsed.scripts : {}
        ) as Record<string, unknown>;
        const deps =
          parsed.dependencies && typeof parsed.dependencies === 'object'
            ? Object.keys(parsed.dependencies)
            : [];
        const devDeps =
          parsed.devDependencies && typeof parsed.devDependencies === 'object'
            ? Object.keys(parsed.devDependencies)
            : [];

        const repo = parsed.repository;
        const repoStr =
          typeof repo === 'string'
            ? repo
            : repo &&
                typeof repo === 'object' &&
                typeof (repo as { url?: unknown }).url === 'string'
              ? (repo as { url: string }).url
              : undefined;

        const bugs = parsed.bugs;
        const bugsStr =
          typeof bugs === 'string'
            ? bugs
            : bugs &&
                typeof bugs === 'object' &&
                typeof (bugs as { url?: unknown }).url === 'string'
              ? (bugs as { url: string }).url
              : undefined;

        results.push({
          ecosystem: 'node',
          manifestPath,
          name: typeof parsed.name === 'string' ? parsed.name : undefined,
          version: typeof parsed.version === 'string' ? parsed.version : undefined,
          description: typeof parsed.description === 'string' ? parsed.description : undefined,
          license: typeof parsed.license === 'string' ? parsed.license : undefined,
          repository: repoStr,
          homepage: typeof parsed.homepage === 'string' ? parsed.homepage : undefined,
          bugs: bugsStr,
          hasBuildScript: typeof scripts.build === 'string',
          hasTestScript:
            typeof scripts.test === 'string' && !scripts.test.includes('no test specified'),
          hasLintScript: typeof scripts.lint === 'string',
          dependenciesCount: deps.length,
          devDependenciesCount: devDeps.length,
        });
      } catch (err) {
        results.push({
          ecosystem: 'node',
          manifestPath,
          dependenciesCount: 0,
          devDependenciesCount: 0,
          parseError: err instanceof Error ? err.message : 'Invalid JSON in package.json',
        });
      }
      continue;
    }

    if (base === 'pyproject.toml') {
      const name = extractTomlString(content, 'name');
      const version = extractTomlString(content, 'version');
      const description = extractTomlString(content, 'description');
      const license = extractTomlString(content, 'license');
      const depsBlock = content.match(/dependencies\s*=\s*\[([\s\S]*?)\]/m)?.[1] ?? '';
      const depsCount = depsBlock
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.startsWith('"') || line.startsWith("'")).length;
      results.push({
        ecosystem: 'python',
        manifestPath,
        name,
        version,
        description,
        license,
        dependenciesCount: depsCount,
        devDependenciesCount: 0,
      });
      continue;
    }

    if (base.startsWith('requirements') && base.endsWith('.txt')) {
      const lines = content
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line.length > 0 && !line.startsWith('#') && !line.startsWith('-'));
      results.push({
        ecosystem: 'python',
        manifestPath,
        dependenciesCount: lines.length,
        devDependenciesCount: 0,
      });
      continue;
    }

    if (base === 'cargo.toml') {
      const name = extractTomlString(content, 'name');
      const version = extractTomlString(content, 'version');
      const description = extractTomlString(content, 'description');
      const license = extractTomlString(content, 'license');
      const depsSection = content.split(/\[dependencies\]/)[1]?.split(/\[/)[0] ?? '';
      const depsCount = depsSection
        .split('\n')
        .map((l) => l.trim())
        .filter((l) => l && !l.startsWith('#') && l.includes('=')).length;
      results.push({
        ecosystem: 'rust',
        manifestPath,
        name,
        version,
        description,
        license,
        dependenciesCount: depsCount,
        devDependenciesCount: 0,
      });
      continue;
    }

    if (base === 'go.mod') {
      const moduleMatch = content.match(/^module\s+(\S+)/m);
      const goVersionMatch = content.match(/^go\s+(\S+)/m);
      const requireLines = content
        .split('\n')
        .map((l) => l.trim())
        .filter(
          (l) =>
            l &&
            !l.startsWith('//') &&
            !l.startsWith('module ') &&
            !l.startsWith('go ') &&
            !l.startsWith('require') &&
            l !== ')' &&
            l !== '(',
        );
      results.push({
        ecosystem: 'go',
        manifestPath,
        name: moduleMatch?.[1],
        version: goVersionMatch?.[1],
        dependenciesCount: requireLines.length,
        devDependenciesCount: 0,
      });
      continue;
    }

    if (base.endsWith('.csproj') || base.endsWith('.fsproj')) {
      const packageRefs = content.match(/<PackageReference\b/gi) ?? [];
      results.push({
        ecosystem: 'dotnet',
        manifestPath,
        name:
          extractXmlTag(content, 'PackageId') ??
          extractXmlTag(content, 'AssemblyName') ??
          path.posix.basename(manifestPath, path.posix.extname(manifestPath)),
        version: extractXmlTag(content, 'Version'),
        description: extractXmlTag(content, 'Description'),
        license: extractXmlTag(content, 'PackageLicenseExpression'),
        dependenciesCount: packageRefs.length,
        devDependenciesCount: 0,
      });
      continue;
    }

    if (base === 'pom.xml') {
      results.push({
        ecosystem: 'java',
        manifestPath,
        name: extractXmlTag(content, 'artifactId'),
        version: extractXmlTag(content, 'version'),
        description: extractXmlTag(content, 'description'),
        dependenciesCount: (content.match(/<dependency>/gi) ?? []).length,
        devDependenciesCount: 0,
      });
    }
  }

  return results;
}
