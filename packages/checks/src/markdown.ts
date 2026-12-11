import fs from 'node:fs';
import path from 'node:path';
import { marked, type Token, type Tokens } from 'marked';
import {
  resolveContainedPath,
  type CheckDefinition,
  type CheckEvidence,
} from '@maintainerkit/shared';

function findReadmePath(fileSet: Set<string>): string | undefined {
  const candidates = ['README.md', 'readme.md', 'README.MD', 'README.rst', 'README.txt', 'README'];
  for (const c of candidates) {
    if (fileSet.has(c)) return c;
  }
  for (const f of fileSet) {
    if (!f.includes('/') && f.toLowerCase().startsWith('readme.')) {
      return f;
    }
  }
  return undefined;
}

function collectMarkdownTokens(tokens: Token[], visitor: (token: Token) => void): void {
  for (const token of tokens) {
    visitor(token);
    if ('tokens' in token && Array.isArray(token.tokens)) {
      collectMarkdownTokens(token.tokens, visitor);
    }
    if (token.type === 'list') {
      const listToken = token as Tokens.List;
      for (const item of listToken.items) {
        if (Array.isArray(item.tokens)) {
          collectMarkdownTokens(item.tokens, visitor);
        }
      }
    }
  }
}

export const markdownChecks: CheckDefinition[] = [
  {
    id: 'std.readme.exists',
    title: 'README file exists',
    description: 'Verifies that the repository root contains a README file.',
    category: 'documentation',
    ecosystems: 'all',
    defaultSeverity: 'high',
    blockingByDefault: true,
    weight: 4,
    docsUrl: 'docs/checks.md#stdreadmeexists',
    run: async ({ scan }) => {
      const readme = findReadmePath(scan.fileSet);
      if (!readme) {
        return {
          status: 'fail',
          explanation: 'No README file (such as README.md) was found in the repository root.',
          evidence: [],
          remediation:
            'Create a README.md explaining what the project does, how to install it, and how to use it.',
        };
      }
      return {
        status: 'pass',
        explanation: `Found root README file at ${readme}.`,
        evidence: [{ path: readme, detail: 'Root README exists' }],
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'std.readme.description',
    title: 'README contains project description',
    description:
      'Parses README Markdown structure to ensure it contains descriptive prose beyond a bare heading.',
    category: 'documentation',
    ecosystems: 'all',
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 3,
    docsUrl: 'docs/checks.md#stdreadmedescription',
    run: async ({ scan, readFile }) => {
      const readme = findReadmePath(scan.fileSet);
      if (!readme) {
        return {
          status: 'fail',
          explanation: 'Cannot verify project description because README is missing.',
          evidence: [],
          remediation: 'Add a README.md with a concise summary of the project purpose.',
        };
      }

      const { content, error } = await readFile(readme);
      if (!content) {
        return {
          status: 'warning',
          explanation: `README exists at ${readme}, but could not be read: ${error ?? 'empty file'}.`,
          evidence: [{ path: readme, detail: error ?? 'Empty or unreadable README' }],
          remediation: 'Ensure README.md is readable UTF-8 text and describes the repository.',
        };
      }

      const tokens = marked.lexer(content);
      const paragraphs: string[] = [];
      collectMarkdownTokens(tokens, (token) => {
        if (token.type === 'paragraph') {
          const text = (token as Tokens.Paragraph).text.trim();
          // Ignore pure badge-only lines
          const stripped = text
            .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
            .replace(/\[!\[[^\]]*\]\([^)]*\)\]\([^)]*\)/g, '')
            .trim();
          if (stripped.length >= 20) {
            paragraphs.push(stripped);
          }
        }
      });

      if (paragraphs.length === 0) {
        return {
          status: 'warning',
          explanation: `${readme} does not contain a meaningful descriptive paragraph (minimum ~20 characters of prose).`,
          evidence: [
            { path: readme, detail: 'No descriptive paragraph detected by Markdown parser' },
          ],
          remediation:
            'Add 1-3 clear sentences near the top of README.md explaining what the project does and who it is for.',
        };
      }

      return {
        status: 'pass',
        explanation: `${readme} includes ${paragraphs.length} descriptive prose paragraph(s).`,
        evidence: [{ path: readme, detail: `First paragraph (${paragraphs[0]!.length} chars)` }],
        remediation: 'No action needed.',
      };
    },
  },
  {
    id: 'std.readme.usage',
    title: 'README includes installation or usage guidance',
    description:
      'Inspects README headings and code blocks for installation, setup, or usage examples.',
    category: 'documentation',
    ecosystems: 'all',
    defaultSeverity: 'medium',
    blockingByDefault: false,
    weight: 3,
    docsUrl: 'docs/checks.md#stdreadmeusage',
    run: async ({ scan, readFile }) => {
      const readme = findReadmePath(scan.fileSet);
      if (!readme) {
        return {
          status: 'fail',
          explanation: 'Cannot inspect usage guidance because README is missing.',
          evidence: [],
          remediation: 'Create README.md with Installation and Usage sections.',
        };
      }

      const { content } = await readFile(readme);
      if (!content) {
        return {
          status: 'warning',
          explanation: `README at ${readme} is empty or unreadable.`,
          evidence: [{ path: readme, detail: 'Empty README' }],
          remediation: 'Add installation and usage examples to README.md.',
        };
      }

      const tokens = marked.lexer(content);
      const headings: string[] = [];
      let codeBlockCount = 0;

      collectMarkdownTokens(tokens, (token) => {
        if (token.type === 'heading') {
          headings.push((token as Tokens.Heading).text.toLowerCase());
        } else if (token.type === 'code') {
          codeBlockCount++;
        }
      });

      const guidanceKeywords = [
        'install',
        'installation',
        'usage',
        'getting started',
        'quick start',
        'quickstart',
        'setup',
        'examples',
        'cli',
        'commands',
      ];

      const matchedHeadings = headings.filter((h) => guidanceKeywords.some((kw) => h.includes(kw)));

      if (matchedHeadings.length > 0 && codeBlockCount > 0) {
        return {
          status: 'pass',
          explanation: `${readme} includes usage/installation heading(s) (${matchedHeadings.join(', ')}) and ${codeBlockCount} code example block(s).`,
          evidence: [{ path: readme, detail: `Headings: ${matchedHeadings.join(', ')}` }],
          remediation: 'No action needed.',
        };
      }

      if (matchedHeadings.length > 0 || codeBlockCount > 0) {
        return {
          status: 'pass',
          explanation: `${readme} includes ${matchedHeadings.length > 0 ? `section(s): ${matchedHeadings.join(', ')}` : `${codeBlockCount} code snippet(s)`}.`,
          evidence: [{ path: readme, detail: 'Usage or code examples detected' }],
          remediation:
            'Consider ensuring both installation steps and copyable usage examples are present.',
        };
      }

      return {
        status: 'warning',
        explanation: `${readme} lacks clear Installation or Usage headings and code examples.`,
        evidence: [{ path: readme, detail: `Headings found: ${headings.join(', ') || 'none'}` }],
        remediation:
          'Add "## Installation" and "## Usage" sections with concrete commands or code snippets.',
      };
    },
  },
  {
    id: 'std.docs.links',
    title: 'Documentation links are well-formed and resolve locally',
    description:
      'Validates Markdown links in README and docs/*.md for malformed syntax or missing local targets.',
    category: 'documentation',
    ecosystems: 'all',
    defaultSeverity: 'low',
    blockingByDefault: false,
    weight: 2,
    docsUrl: 'docs/checks.md#stddocslinks',
    run: async ({ scan, readFile }) => {
      const mdFiles = scan.documentationFiles
        .filter((f) => f.toLowerCase().endsWith('.md'))
        .slice(0, 40);

      if (mdFiles.length === 0) {
        return {
          status: 'skipped',
          explanation: 'Skipped because no Markdown documentation files were found.',
          evidence: [],
          remediation: 'Add README.md documentation.',
        };
      }

      const brokenEvidence: CheckEvidence[] = [];
      let checkedLinks = 0;

      for (const file of mdFiles) {
        const { content } = await readFile(file);
        if (!content) continue;

        const tokens = marked.lexer(content);
        const links: Array<{ href: string; text: string }> = [];
        collectMarkdownTokens(tokens, (token) => {
          if (token.type === 'link') {
            const link = token as Tokens.Link;
            links.push({ href: link.href ?? '', text: link.text ?? '' });
          }
        });

        for (const link of links) {
          checkedLinks++;
          const href = link.href.trim();
          if (!href) {
            brokenEvidence.push({
              path: file,
              detail: `Empty link target for "[${link.text}]()"`,
            });
            continue;
          }

          if (/^https?:\/\//i.test(href)) {
            try {
              const parsed = new URL(href);
              if (
                !parsed.hostname ||
                (!parsed.hostname.includes('.') && parsed.hostname !== 'localhost')
              ) {
                brokenEvidence.push({
                  path: file,
                  detail: `Potentially malformed URL hostname: ${href}`,
                });
              }
            } catch {
              brokenEvidence.push({
                path: file,
                detail: `Malformed URL: ${href}`,
              });
            }
            continue;
          }

          if (href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:')) {
            continue;
          }

          // Local relative link check
          const cleanTarget = href.split('#')[0]?.split('?')[0] ?? '';
          if (!cleanTarget) continue;

          if (cleanTarget.startsWith('http:') || cleanTarget.startsWith('https:')) {
            brokenEvidence.push({
              path: file,
              detail: `Malformed external URL missing "//": ${href}`,
            });
            continue;
          }

          const dir = path.posix.dirname(file);
          const resolvedRel = path.posix
            .normalize(dir === '.' ? cleanTarget : path.posix.join(dir, cleanTarget))
            .replace(/\/$/, '');

          if (resolvedRel.startsWith('..')) {
            brokenEvidence.push({
              path: file,
              detail: `Relative link escapes repository root: ${href}`,
            });
            continue;
          }

          let existsOnDisk = false;
          if (!scan.fileSet.has(resolvedRel)) {
            try {
              const contained = resolveContainedPath(scan.rootPath, resolvedRel);
              existsOnDisk = fs.existsSync(contained);
            } catch {
              existsOnDisk = false;
            }
          }

          const existsAsFile = scan.fileSet.has(resolvedRel) || existsOnDisk;
          const existsAsDir = [...scan.fileSet].some((f) => f.startsWith(`${resolvedRel}/`));

          if (!existsAsFile && !existsAsDir) {
            brokenEvidence.push({
              path: file,
              detail: `Local link target not found: ${href} (resolved to ${resolvedRel})`,
            });
          }
        }
      }

      if (brokenEvidence.length > 0) {
        return {
          status: 'warning',
          explanation: `Found ${brokenEvidence.length} malformed or unresolved link(s) across ${checkedLinks} checked link(s).`,
          evidence: brokenEvidence.slice(0, 15),
          remediation:
            'Fix broken relative file paths and malformed URLs in your Markdown documentation.',
        };
      }

      return {
        status: 'pass',
        explanation: `Inspected ${checkedLinks} Markdown link(s) across ${mdFiles.length} file(s); no malformed or broken local links found.`,
        evidence: mdFiles.slice(0, 5).map((p) => ({ path: p, detail: 'Links verified' })),
        remediation: 'No action needed.',
      };
    },
  },
];
