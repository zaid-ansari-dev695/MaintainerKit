import path from 'node:path';
import { redactSecretValue, type CheckDefinition, type CheckEvidence } from '@maintainerkit/shared';

interface SecretRule {
  id: string;
  label: string;
  regex: RegExp;
}

const HIGH_SIGNAL_RULES: SecretRule[] = [
  { id: 'aws-access-key', label: 'AWS Access Key ID', regex: /\b(AKIA[0-9A-Z]{16})\b/g },
  {
    id: 'github-token',
    label: 'GitHub Personal Access Token',
    regex: /\b(gh[pousr]_[A-Za-z0-9_]{20,})\b/g,
  },
  {
    id: 'github-fine-pat',
    label: 'GitHub Fine-Grained PAT',
    regex: /\b(github_pat_[A-Za-z0-9_]{20,})\b/g,
  },
  { id: 'slack-token', label: 'Slack Token', regex: /\b(xox[baprs]-[A-Za-z0-9-]{10,})\b/g },
  {
    id: 'stripe-live-key',
    label: 'Stripe Live Secret Key',
    regex: /\b(sk_live_[A-Za-z0-9]{16,})\b/g,
  },
  {
    id: 'private-key',
    label: 'Private Key Block',
    regex: /(-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY-----)/g,
  },
];

const GENERIC_ASSIGNMENT_REGEX =
  /(?:^|\b)(?:api[_-]?key|secret[_-]?key|access[_-]?token|auth[_-]?token|private[_-]?key|client[_-]?secret)\s*[:=]\s*["']([A-Za-z0-9_/+=-]{18,})["']/gi;

const PLACEHOLDER_INDICATORS = [
  'example',
  'placeholder',
  'changeme',
  'replace_with',
  'your_',
  'dummy',
  'sample',
  'xxxx',
  'my_gemini_api_key',
  'my_app_url',
  'test_key',
];

const SKIP_BASENAMES = new Set([
  'package-lock.json',
  'yarn.lock',
  'pnpm-lock.yaml',
  'bun.lock',
  'cargo.lock',
  'go.sum',
  'poetry.lock',
]);

const SKIP_EXTENSIONS = new Set([
  '.png',
  '.jpg',
  '.jpeg',
  '.gif',
  '.webp',
  '.ico',
  '.svg',
  '.pdf',
  '.woff',
  '.woff2',
  '.ttf',
  '.eot',
  '.zip',
  '.tar',
  '.gz',
  '.map',
]);

function isLikelyPlaceholder(value: string): boolean {
  const lower = value.toLowerCase();
  if (PLACEHOLDER_INDICATORS.some((p) => lower.includes(p))) return true;
  // Repeated single character (e.g. aaaaaaaaaaaaaaaa)
  if (/^(.)\1{10,}$/.test(value)) return true;
  return false;
}

export const secretChecks: CheckDefinition[] = [
  {
    id: 'sec.secrets.heuristic',
    title: 'Local heuristic check for secret-like patterns',
    description:
      'Scans repository text files for common secret token patterns and private key headers (always redacting output).',
    category: 'security',
    ecosystems: 'all',
    defaultSeverity: 'critical',
    blockingByDefault: true,
    weight: 5,
    docsUrl: 'docs/checks.md#secsecretsheuristic',
    run: async ({ scan, readFile }) => {
      const findings: CheckEvidence[] = [];
      let filesInspected = 0;

      for (const file of scan.files) {
        const base = path.posix.basename(file.relativePath).toLowerCase();
        if (SKIP_BASENAMES.has(base)) continue;
        if (SKIP_EXTENSIONS.has(file.extension.toLowerCase())) continue;
        if (base.endsWith('.example') || base.endsWith('.sample') || base.endsWith('.template'))
          continue;

        const { content } = await readFile(file.relativePath);
        if (!content) continue;
        filesInspected++;

        const lines = content.split(/\r?\n/);
        for (let idx = 0; idx < lines.length; idx++) {
          const line = lines[idx]!;
          if (line.length > 2000) continue; // skip minified lines

          for (const rule of HIGH_SIGNAL_RULES) {
            rule.regex.lastIndex = 0;
            const match = rule.regex.exec(line);
            if (match?.[1]) {
              const redacted = redactSecretValue(match[1], rule.id);
              findings.push({
                path: file.relativePath,
                line: idx + 1,
                detail: `${rule.label} pattern matched (${redacted})`,
              });
            }
          }

          GENERIC_ASSIGNMENT_REGEX.lastIndex = 0;
          const genMatch = GENERIC_ASSIGNMENT_REGEX.exec(line);
          if (genMatch?.[1] && !isLikelyPlaceholder(genMatch[1])) {
            const redacted = redactSecretValue(genMatch[1], 'credential-assignment');
            findings.push({
              path: file.relativePath,
              line: idx + 1,
              detail: `Hardcoded credential-like assignment matched (${redacted})`,
            });
          }

          if (findings.length >= 25) break;
        }

        if (findings.length >= 25) break;
      }

      if (findings.length > 0) {
        return {
          status: 'fail',
          blocking: true,
          explanation: `Detected ${findings.length} potential secret-like pattern(s) across ${filesInspected} inspected text file(s). Values are redacted.`,
          evidence: findings,
          remediation:
            'Remove credentials from repository files, rotate any exposed keys immediately, and load secrets from environment variables or secret managers.',
        };
      }

      return {
        status: 'pass',
        explanation: `Inspected ${filesInspected} text file(s) with local secret heuristics; no high-signal secret patterns found. Note: heuristic scanning cannot detect all secret formats.`,
        evidence: [{ detail: `${filesInspected} files checked (redaction enforced)` }],
        remediation:
          'No action needed. Continue keeping .env files ignored and secrets out of version control.',
      };
    },
  },
];
