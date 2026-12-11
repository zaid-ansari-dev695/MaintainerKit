import { useState } from 'react';
import { Download } from 'lucide-react';
import type { CheckRuleMetadata, ScanReport } from '@maintainerkit/shared';

interface RulesPanelProps {
  rules: CheckRuleMetadata[];
  report: ScanReport;
  markdownReport: string;
}

function triggerDownload(filename: string, content: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export function RulesPanel({ rules, report, markdownReport }: RulesPanelProps) {
  const [filter, setFilter] = useState('');

  const filtered = rules.filter((r) => {
    const q = filter.trim().toLowerCase();
    if (!q) return true;
    return (
      r.id.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q) ||
      r.category.toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-6">
      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Export Current Report
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Download machine-readable JSON (schema v{report.schemaVersion}) or Markdown summary for{' '}
            {report.repository.name}.
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `${report.repository.name}-maintainerkit.json`,
                JSON.stringify(report, null, 2),
                'application/json',
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download JSON</span>
          </button>
          <button
            type="button"
            onClick={() =>
              triggerDownload(
                `${report.repository.name}-maintainerkit.md`,
                markdownReport,
                'text/markdown',
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-md bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950 hover:opacity-90 whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Download Markdown</span>
          </button>
        </div>
      </section>

      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Built-in Check Rules ({filtered.length})
          </h2>
          <input
            type="search"
            aria-label="Filter rules"
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            placeholder="Filter rules..."
            className="w-full sm:w-64 px-3 py-1.5 text-xs rounded-md border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
          />
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                <th className="py-2.5 px-4 font-medium">Rule ID</th>
                <th className="py-2.5 px-3 font-medium">Category</th>
                <th className="py-2.5 px-3 font-medium">Ecosystems</th>
                <th className="py-2.5 px-3 font-medium">Severity</th>
                <th className="py-2.5 px-4 font-medium text-right">Weight</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
              {filtered.map((rule) => (
                <tr key={rule.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-2.5 px-4">
                    <div className="font-mono text-slate-900 dark:text-slate-100">{rule.id}</div>
                    <div className="text-slate-500 dark:text-slate-400 mt-0.5">
                      {rule.description}
                    </div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {rule.category}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-500 dark:text-slate-400">
                    {rule.ecosystems === 'all' ? 'all' : rule.ecosystems.join(', ')}
                  </td>
                  <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                    {rule.defaultSeverity}
                    {rule.blockingByDefault ? ' (blocking)' : ''}
                  </td>
                  <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700 dark:text-slate-200">
                    {rule.weight}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
