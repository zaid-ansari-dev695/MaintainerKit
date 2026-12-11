import { ArrowRight, AlertTriangle, XCircle } from 'lucide-react';
import type { CheckResult, ScanReport } from '@maintainerkit/shared';

interface OverviewPanelProps {
  report: ScanReport;
  onInspectCheck: (check: CheckResult) => void;
  onOpenChecksFilter: (status: 'all' | 'fail' | 'warning') => void;
}

export function OverviewPanel({ report, onInspectCheck, onOpenChecksFilter }: OverviewPanelProps) {
  const attentionItems = [...report.failures, ...report.warnings].slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4">
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Health Score</div>
          <div className="mt-1.5 flex items-baseline gap-1 font-mono tabular-nums">
            <span className="text-2xl font-semibold text-slate-900 dark:text-slate-100">
              {report.score.overall}
            </span>
            <span className="text-sm text-slate-500 dark:text-slate-400">/100</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Baseline hygiene index
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Passed</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-emerald-600 dark:text-emerald-400">
            {report.summary.passed}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            of {report.summary.applicable} applicable checks
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Warnings</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-amber-600 dark:text-amber-400">
            {report.summary.warnings}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Recommended improvements
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Failures</div>
          <div className="mt-1.5 text-2xl font-semibold font-mono tabular-nums text-rose-600 dark:text-rose-400">
            {report.summary.failed}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {report.summary.blockingFailures} blocking
          </div>
        </div>

        <div className="col-span-2 lg:col-span-1 p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Ecosystem</div>
          <div className="mt-1.5 text-lg font-semibold text-slate-900 dark:text-slate-100 truncate">
            {report.repository.primaryEcosystem}
          </div>
          <div className="mt-1 text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
            {report.repository.filesScanned} files scanned
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <section className="lg:col-span-7 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Category Breakdown
            </h2>
            <span className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
              {report.summary.skipped} skipped
            </span>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {report.categories.map((cat) => (
              <div
                key={cat.category}
                className="px-5 py-3.5 flex items-center justify-between gap-4"
              >
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                    {cat.label}
                  </div>
                  <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums mt-0.5">
                    {cat.passed} passed · {cat.warnings} warn · {cat.failed} fail
                  </div>
                </div>
                <div className="flex items-center gap-4 shrink-0">
                  <div className="w-28 h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden hidden sm:block">
                    <div
                      className={`h-full rounded-full ${
                        cat.score === null
                          ? 'bg-slate-400'
                          : cat.score >= 80
                            ? 'bg-emerald-500'
                            : cat.score >= 50
                              ? 'bg-amber-500'
                              : 'bg-rose-500'
                      }`}
                      style={{ width: `${cat.score ?? 0}%` }}
                    />
                  </div>
                  <span className="w-16 text-right text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100">
                    {cat.score !== null ? `${cat.score}/100` : 'skip'}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="lg:col-span-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Priority Findings
            </h2>
            <button
              type="button"
              onClick={() => onOpenChecksFilter(report.failures.length > 0 ? 'fail' : 'warning')}
              className="text-xs font-medium text-sky-600 dark:text-sky-400 hover:underline flex items-center gap-1 cursor-pointer"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
          </div>
          {attentionItems.length === 0 ? (
            <div className="p-6 text-sm text-slate-500 dark:text-slate-400">
              No warnings or failures reported in this scan. Remember that static checks cover
              baseline hygiene only.
            </div>
          ) : (
            <div className="divide-y divide-slate-200 dark:divide-slate-800">
              {attentionItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onInspectCheck(item)}
                  className="w-full text-left px-5 py-3 hover:bg-slate-50 dark:hover:bg-slate-800/50 transition-colors cursor-pointer"
                >
                  <div className="flex items-start gap-2.5">
                    {item.status === 'fail' ? (
                      <XCircle
                        className="w-4 h-4 text-rose-500 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    ) : (
                      <AlertTriangle
                        className="w-4 h-4 text-amber-500 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="text-sm font-medium text-slate-900 dark:text-slate-100 truncate">
                        {item.title}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 font-mono">
                        {item.id} · {item.severity}
                        {item.blocking ? ' · blocking' : ''}
                      </div>
                    </div>
                  </div>
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5">
        <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
          Methodology & Scanner Limitations
        </h2>
        <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
          {report.score.disclaimer}
        </p>
        <ul className="mt-3 space-y-1.5 text-xs text-slate-500 dark:text-slate-400 list-disc pl-5">
          {report.limitations.map((lim, idx) => (
            <li key={idx}>{lim}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
