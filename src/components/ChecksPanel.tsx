import { useMemo, useState } from 'react';
import { Search, CheckCircle2, AlertTriangle, XCircle, MinusCircle } from 'lucide-react';
import type { CheckCategory, CheckResult, CheckStatus } from '@maintainerkit/shared';

interface ChecksPanelProps {
  checks: CheckResult[];
  statusFilter: 'all' | CheckStatus;
  onStatusFilterChange: (status: 'all' | CheckStatus) => void;
  selectedCheck: CheckResult | null;
  onSelectCheck: (check: CheckResult) => void;
}

const STATUS_TABS: Array<{ id: 'all' | CheckStatus; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'fail', label: 'Failures' },
  { id: 'warning', label: 'Warnings' },
  { id: 'pass', label: 'Passed' },
  { id: 'skipped', label: 'Skipped' },
];

const CATEGORIES: Array<{ id: 'all' | CheckCategory; label: string }> = [
  { id: 'all', label: 'All Categories' },
  { id: 'documentation', label: 'Documentation' },
  { id: 'standards', label: 'Repository standards' },
  { id: 'workflows', label: 'GitHub workflows' },
  { id: 'dependencies', label: 'Dependencies' },
  { id: 'onboarding', label: 'Contributor onboarding' },
  { id: 'security', label: 'Security hygiene' },
];

function StatusIcon({ status }: { status: CheckStatus }) {
  if (status === 'pass')
    return <CheckCircle2 className="w-4 h-4 text-emerald-500 shrink-0" aria-hidden="true" />;
  if (status === 'warning')
    return <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" aria-hidden="true" />;
  if (status === 'fail')
    return <XCircle className="w-4 h-4 text-rose-500 shrink-0" aria-hidden="true" />;
  return <MinusCircle className="w-4 h-4 text-slate-400 shrink-0" aria-hidden="true" />;
}

export function ChecksPanel({
  checks,
  statusFilter,
  onStatusFilterChange,
  selectedCheck,
  onSelectCheck,
}: ChecksPanelProps) {
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | CheckCategory>('all');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return checks.filter((c) => {
      if (statusFilter !== 'all' && c.status !== statusFilter) return false;
      if (categoryFilter !== 'all' && c.category !== categoryFilter) return false;
      if (!q) return true;
      return (
        c.id.toLowerCase().includes(q) ||
        c.title.toLowerCase().includes(q) ||
        c.explanation.toLowerCase().includes(q)
      );
    });
  }, [checks, statusFilter, categoryFilter, query]);

  const activeDetail =
    selectedCheck && filtered.some((c) => c.id === selectedCheck.id)
      ? selectedCheck
      : (filtered[0] ?? null);

  return (
    <div className="space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter checks by status"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800 overflow-x-auto"
        >
          {STATUS_TABS.map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onStatusFilterChange(tab.id)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-white dark:bg-slate-800 text-slate-900 dark:text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative">
            <Search
              className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
              aria-hidden="true"
            />
            <input
              type="search"
              aria-label="Search checks"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search check ID or title..."
              className="w-full sm:w-64 pl-9 pr-3 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
          </div>
          <select
            aria-label="Filter by category"
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as 'all' | CheckCategory)}
            className="px-3 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-sky-500"
          >
            {CATEGORIES.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          {filtered.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500 dark:text-slate-400">
              No checks match the selected filters.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 px-4 font-medium">Check</th>
                    <th className="py-2.5 px-3 font-medium">Category</th>
                    <th className="py-2.5 px-3 font-medium">Severity</th>
                    <th className="py-2.5 px-4 font-medium text-right">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800 text-sm">
                  {filtered.map((check) => {
                    const isSelected = activeDetail?.id === check.id;
                    return (
                      <tr
                        key={check.id}
                        className={`transition-colors ${
                          isSelected
                            ? 'bg-slate-100/80 dark:bg-slate-800/70'
                            : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                        }`}
                      >
                        <td className="py-2.5 px-4">
                          <button
                            type="button"
                            onClick={() => onSelectCheck(check)}
                            className="text-left w-full cursor-pointer"
                          >
                            <div className="font-medium text-slate-900 dark:text-slate-100">
                              {check.title}
                            </div>
                            <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                              {check.id}
                            </div>
                          </button>
                        </td>
                        <td className="py-2.5 px-3 text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {check.category}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-mono text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {check.severity}
                        </td>
                        <td className="py-2.5 px-4 text-right whitespace-nowrap">
                          <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase">
                            <StatusIcon status={check.status} />
                            <span
                              className={
                                check.status === 'fail'
                                  ? 'text-rose-600 dark:text-rose-400'
                                  : check.status === 'warning'
                                    ? 'text-amber-600 dark:text-amber-400'
                                    : check.status === 'pass'
                                      ? 'text-emerald-600 dark:text-emerald-400'
                                      : 'text-slate-500 dark:text-slate-400'
                              }
                            >
                              {check.status}
                            </span>
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>

        <aside className="xl:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
          {activeDetail ? (
            <div className="space-y-4">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-xs font-mono text-slate-500 dark:text-slate-400">
                    {activeDetail.id} · {activeDetail.category} · weight {activeDetail.weight}
                  </div>
                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100 mt-1">
                    {activeDetail.title}
                  </h3>
                </div>
                <span className="inline-flex items-center gap-1.5 text-xs font-mono uppercase shrink-0">
                  <StatusIcon status={activeDetail.status} />
                  <span>{activeDetail.status}</span>
                </span>
              </div>

              <p className="text-sm text-slate-600 dark:text-slate-300">
                {activeDetail.description}
              </p>

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Explanation
                </div>
                <p className="mt-1 text-sm text-slate-900 dark:text-slate-100">
                  {activeDetail.explanation}
                </p>
              </div>

              {activeDetail.evidence.length > 0 && (
                <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                  <div className="text-xs font-medium text-slate-500 dark:text-slate-400 mb-2">
                    Evidence ({activeDetail.evidence.length})
                  </div>
                  <ul className="space-y-1.5 text-xs font-mono">
                    {activeDetail.evidence.map((ev, i) => (
                      <li
                        key={i}
                        className="p-2 rounded bg-slate-50 dark:bg-slate-950/60 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 break-words"
                      >
                        {ev.path && (
                          <span className="text-sky-600 dark:text-sky-400">
                            {ev.path}
                            {ev.line ? `:${ev.line}` : ''}{' '}
                          </span>
                        )}
                        <span>{ev.detail}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="pt-3 border-t border-slate-200 dark:border-slate-800">
                <div className="text-xs font-medium text-slate-500 dark:text-slate-400">
                  Suggested Remediation
                </div>
                <p className="mt-1 text-sm text-slate-700 dark:text-slate-200">
                  {activeDetail.remediation}
                </p>
              </div>
            </div>
          ) : (
            <div className="text-sm text-slate-500 dark:text-slate-400">
              Select a check from the table to inspect its evidence and remediation steps.
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
