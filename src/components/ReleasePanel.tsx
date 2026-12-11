import { CheckCircle2, AlertTriangle, XCircle } from 'lucide-react';
import type { ReleaseReadinessReport } from '@maintainerkit/shared';

interface ReleasePanelProps {
  release: ReleaseReadinessReport;
}

export function ReleasePanel({ release }: ReleasePanelProps) {
  const statusText =
    release.status === 'ready-for-review'
      ? 'Ready for human review'
      : release.status === 'blocked'
        ? 'Blocked'
        : 'Needs attention';

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Release Gate</div>
          <div
            className={`mt-1.5 text-lg font-semibold ${
              release.status === 'ready-for-review'
                ? 'text-emerald-600 dark:text-emerald-400'
                : release.status === 'blocked'
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-amber-600 dark:text-amber-400'
            }`}
          >
            {statusText}
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Manifest Version</div>
          <div className="mt-1.5 text-lg font-mono font-semibold text-slate-900 dark:text-slate-100">
            {release.version ?? 'Not detected'}
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Latest Git Tag</div>
          <div className="mt-1.5 text-lg font-mono font-semibold text-slate-900 dark:text-slate-100">
            {release.latestGitTag ?? 'None'}
          </div>
        </div>

        <div className="p-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
          <div className="text-xs text-slate-500 dark:text-slate-400">Summary</div>
          <div className="mt-1.5 text-sm font-mono tabular-nums text-slate-900 dark:text-slate-100">
            {release.summary.passed} pass · {release.summary.warnings} warn ·{' '}
            {release.summary.blocking} block
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
          <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Requirements Evaluation
            </h2>
          </div>
          <div className="divide-y divide-slate-200 dark:divide-slate-800">
            {[...release.blockingIssues, ...release.warnings, ...release.passedRequirements].map(
              (req) => (
                <div key={req.id} className="px-5 py-3.5 flex items-start gap-3">
                  {req.status === 'fail' ? (
                    <XCircle className="w-4 h-4 text-rose-500 shrink-0 mt-0.5" aria-hidden="true" />
                  ) : req.status === 'warning' ? (
                    <AlertTriangle
                      className="w-4 h-4 text-amber-500 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  ) : (
                    <CheckCircle2
                      className="w-4 h-4 text-emerald-500 shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                  )}
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {req.title}
                    </div>
                    <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                      {req.explanation}
                    </p>
                    {req.remediation && (
                      <p className="text-xs text-sky-600 dark:text-sky-400 mt-1">
                        Next: {req.remediation}
                      </p>
                    )}
                  </div>
                </div>
              ),
            )}
          </div>
        </section>

        <section className="rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Recommended Next Steps
          </h2>
          <ol className="space-y-2 text-sm text-slate-700 dark:text-slate-200 list-decimal pl-5">
            {release.recommendedNextSteps.map((step, idx) => (
              <li key={idx}>{step}</li>
            ))}
          </ol>
          <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-500 dark:text-slate-400">
            {release.disclaimer}
          </div>
        </section>
      </div>
    </div>
  );
}
