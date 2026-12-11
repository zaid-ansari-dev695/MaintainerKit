import { useEffect, useState } from 'react';
import { Copy, Check } from 'lucide-react';
import type { ChangelogDraft, StarterTemplateResult } from '@maintainerkit/shared';

interface GeneratorsPanelProps {
  targetPath: string;
}

export function GeneratorsPanel({ targetPath }: GeneratorsPanelProps) {
  const [tab, setTab] = useState<'templates' | 'changelog'>('templates');
  const [templatePlan, setTemplatePlan] = useState<StarterTemplateResult | null>(null);
  const [selectedKind, setSelectedKind] = useState<string>('contributing');
  const [changelogDraft, setChangelogDraft] = useState<ChangelogDraft | null>(null);
  const [changelogError, setChangelogError] = useState<string | null>(null);
  const [versionLabel, setVersionLabel] = useState('Unreleased');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    fetch('/api/templates', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ path: targetPath }),
    })
      .then((res) => res.json())
      .then((data) => {
        if (!cancelled && data.plan) {
          setTemplatePlan(data.plan);
          if (data.plan.items.length > 0) {
            setSelectedKind(data.plan.items[0].kind);
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [targetPath]);

  const loadChangelog = async (ver: string) => {
    setChangelogError(null);
    setLoading(true);
    try {
      const res = await fetch('/api/changelog', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: targetPath, version: ver, limit: 50 }),
      });
      const data = await res.json();
      if (!res.ok) {
        setChangelogError(data.error || 'Could not read Git history for this path.');
        setChangelogDraft(null);
      } else {
        setChangelogDraft(data.draft);
      }
    } catch {
      setChangelogError('Network error generating changelog preview.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (tab === 'changelog') {
      void loadChangelog(versionLabel);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tab, targetPath]);

  const selectedTemplate = templatePlan?.items.find((i) => i.kind === selectedKind) ?? null;

  const copyContent = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // ignore clipboard errors in headless environments
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Generator tools"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800"
        >
          <button
            type="button"
            onClick={() => setTab('templates')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'templates'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Starter Documentation
          </button>
          <button
            type="button"
            onClick={() => setTab('changelog')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 cursor-pointer ${
              tab === 'changelog'
                ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Changelog Draft
          </button>
        </div>

        <div className="text-xs text-slate-500 dark:text-slate-400">
          Preview-only mode in browser; use the CLI <code className="font-mono">--write</code> flag
          to write files to disk.
        </div>
      </div>

      {tab === 'templates' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 text-sm font-semibold text-slate-900 dark:text-slate-100">
              Starter Plan ({templatePlan?.items.length ?? 0} templates)
            </div>
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {templatePlan?.items.map((item) => (
                <button
                  key={item.kind}
                  type="button"
                  onClick={() => setSelectedKind(item.kind)}
                  className={`w-full text-left px-4 py-3 flex items-center justify-between gap-3 cursor-pointer ${
                    selectedKind === item.kind
                      ? 'bg-slate-100/80 dark:bg-slate-800/70'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="text-sm font-mono text-slate-900 dark:text-slate-100 truncate">
                      {item.relativePath}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">{item.title}</div>
                  </div>
                  <span
                    className={`text-xs font-mono shrink-0 ${
                      item.exists
                        ? 'text-slate-500 dark:text-slate-400'
                        : 'text-emerald-600 dark:text-emerald-400'
                    }`}
                  >
                    {item.exists ? 'exists (skip)' : 'would create'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
            {selectedTemplate ? (
              <>
                <div className="px-4 py-3 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-sm font-mono font-semibold text-slate-900 dark:text-slate-100">
                      {selectedTemplate.relativePath}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      CLI:{' '}
                      <code className="font-mono">
                        maintainerkit init --only {selectedTemplate.kind} --write
                      </code>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => void copyContent(selectedTemplate.content)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    {copied ? (
                      <Check className="w-3.5 h-3.5 text-emerald-500" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" />
                    )}
                    <span>{copied ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
                <pre className="p-4 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto max-h-[460px] overflow-y-auto whitespace-pre-wrap">
                  {selectedTemplate.content}
                </pre>
              </>
            ) : (
              <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
                {loading ? 'Loading templates...' : 'Select a template to preview.'}
              </div>
            )}
          </div>
        </div>
      )}

      {tab === 'changelog' && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <label
                htmlFor="cl-version"
                className="text-xs font-medium text-slate-600 dark:text-slate-300"
              >
                Version heading:
              </label>
              <input
                id="cl-version"
                type="text"
                value={versionLabel}
                onChange={(e) => setVersionLabel(e.target.value)}
                className="px-2.5 py-1 text-xs font-mono rounded border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
              <button
                type="button"
                onClick={() => void loadChangelog(versionLabel)}
                className="px-3 py-1 text-xs font-medium rounded bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 cursor-pointer"
              >
                Regenerate
              </button>
            </div>

            {changelogDraft && (
              <button
                type="button"
                onClick={() => void copyContent(changelogDraft.markdown)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                {copied ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copied ? 'Copied Markdown' : 'Copy Markdown'}</span>
              </button>
            )}
          </div>

          {changelogError ? (
            <div className="p-6 text-sm text-amber-600 dark:text-amber-400">{changelogError}</div>
          ) : changelogDraft ? (
            <div className="p-5 space-y-3">
              <div className="text-xs text-slate-500 dark:text-slate-400 font-mono">
                {changelogDraft.commitCount} commits inspected · {changelogDraft.sections.length}{' '}
                section(s)
              </div>
              <pre className="p-4 rounded-md bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs font-mono text-slate-800 dark:text-slate-200 overflow-x-auto max-h-[460px] overflow-y-auto whitespace-pre-wrap">
                {changelogDraft.markdown}
              </pre>
            </div>
          ) : (
            <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
              Reading Git commit history...
            </div>
          )}
        </div>
      )}
    </div>
  );
}
