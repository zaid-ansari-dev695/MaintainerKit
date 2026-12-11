import { useEffect, useState } from 'react';
import { Play, RefreshCw } from 'lucide-react';
import type { CheckResult, CheckRuleMetadata, CheckStatus } from '@maintainerkit/shared';
import type { ScanApiResponse, TargetPreset, WorkbenchView } from './types';
import { Sidebar } from './components/Sidebar';
import { OverviewPanel } from './components/OverviewPanel';
import { ChecksPanel } from './components/ChecksPanel';
import { ReleasePanel } from './components/ReleasePanel';
import { GeneratorsPanel } from './components/GeneratorsPanel';
import { RulesPanel } from './components/RulesPanel';

export default function App() {
  const [theme, setTheme] = useState<'dark' | 'light'>('dark');
  const [view, setView] = useState<WorkbenchView>('overview');
  const [targets, setTargets] = useState<TargetPreset[]>([
    { id: 'self', label: 'MaintainerKit (Workspace Root)', path: '.' },
  ]);
  const [selectedPath, setSelectedPath] = useState<string>('.');
  const [customPath, setCustomPath] = useState<string>('.');
  const [scanData, setScanData] = useState<ScanApiResponse | null>(null);
  const [rules, setRules] = useState<CheckRuleMetadata[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | CheckStatus>('all');
  const [selectedCheck, setSelectedCheck] = useState<CheckResult | null>(null);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [theme]);

  const runScan = async (pathToScan: string) => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch('/api/scan', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path: pathToScan }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || 'Repository scan failed.');
      } else {
        setScanData(data as ScanApiResponse);
        setSelectedPath(pathToScan);
        setSelectedCheck(null);
      }
    } catch {
      setError('Could not connect to the local MaintainerKit server.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    Promise.all([
      fetch('/api/targets').then((r) => r.json()),
      fetch('/api/rules').then((r) => r.json()),
    ])
      .then(([targetsRes, rulesRes]) => {
        if (Array.isArray(targetsRes.targets) && targetsRes.targets.length > 0) {
          setTargets(targetsRes.targets);
        }
        if (Array.isArray(rulesRes.rules)) {
          setRules(rulesRes.rules);
        }
      })
      .catch(() => {});

    void runScan('.');
  }, []);

  const handlePresetChange = (nextPath: string) => {
    setCustomPath(nextPath);
    void runScan(nextPath);
  };

  const handleScanSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    void runScan(customPath);
  };

  return (
    <div className="min-h-screen bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col md:flex-row">
      <Sidebar
        activeView={view}
        onSelectView={setView}
        theme={theme}
        onToggleTheme={() => setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))}
        counts={{
          failures: scanData?.report.summary.failed ?? 0,
          warnings: scanData?.report.summary.warnings ?? 0,
          rules: rules.length,
        }}
      />

      <div className="flex-1 min-w-0 flex flex-col">
        <header className="border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900/80 px-6 py-3.5">
          <form
            onSubmit={handleScanSubmit}
            className="flex flex-col lg:flex-row lg:items-center justify-between gap-3"
          >
            <div className="flex flex-wrap items-center gap-3 min-w-0">
              <label htmlFor="target-preset" className="sr-only">
                Repository preset
              </label>
              <select
                id="target-preset"
                value={targets.some((t) => t.path === customPath) ? customPath : '__custom'}
                onChange={(e) => {
                  if (e.target.value !== '__custom') {
                    handlePresetChange(e.target.value);
                  }
                }}
                className="px-3 py-1.5 text-sm rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              >
                {targets.map((t) => (
                  <option key={t.id} value={t.path}>
                    {t.label}
                  </option>
                ))}
                {!targets.some((t) => t.path === customPath) && (
                  <option value="__custom">Custom workspace path</option>
                )}
              </select>

              <label htmlFor="target-path-input" className="sr-only">
                Workspace relative path
              </label>
              <input
                id="target-path-input"
                type="text"
                value={customPath}
                onChange={(e) => setCustomPath(e.target.value)}
                placeholder="Relative path (e.g. examples/risky-node-app)"
                className="w-full sm:w-64 px-3 py-1.5 text-sm font-mono rounded-md border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100"
              />
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={loading}
                className="inline-flex items-center gap-2 px-4 py-1.5 text-sm font-medium rounded-md bg-sky-600 text-white hover:bg-sky-500 disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {loading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Play className="w-4 h-4" aria-hidden="true" />
                )}
                <span>{loading ? 'Scanning...' : 'Scan Repository'}</span>
              </button>
            </div>
          </form>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {error && (
            <div
              role="alert"
              className="mb-6 p-4 rounded-lg border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/40 text-sm text-rose-800 dark:text-rose-200"
            >
              {error}
            </div>
          )}

          {loading && !scanData ? (
            <div className="space-y-4">
              <div className="h-24 rounded-lg bg-slate-200 dark:bg-slate-800/60 animate-pulse" />
              <div className="h-64 rounded-lg bg-slate-200 dark:bg-slate-800/60 animate-pulse" />
            </div>
          ) : scanData ? (
            <>
              <div className="mb-6 flex flex-wrap items-baseline justify-between gap-2">
                <div>
                  <h1 className="text-xl font-semibold text-slate-900 dark:text-slate-100">
                    {scanData.report.repository.name}
                  </h1>
                  <p className="text-xs text-slate-500 dark:text-slate-400 font-mono mt-0.5">
                    {selectedPath === '.' ? 'workspace root' : selectedPath} ·{' '}
                    {scanData.report.repository.ecosystems.join(', ')} ·{' '}
                    {scanData.report.repository.isGitRepo
                      ? `git (${scanData.report.repository.gitBranch ?? 'detached'})`
                      : 'no .git'}
                  </p>
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
                  Scanned {new Date(scanData.report.timestamp).toLocaleTimeString()}
                </div>
              </div>

              {view === 'overview' && (
                <OverviewPanel
                  report={scanData.report}
                  onInspectCheck={(check) => {
                    setSelectedCheck(check);
                    setStatusFilter('all');
                    setView('checks');
                  }}
                  onOpenChecksFilter={(status) => {
                    setStatusFilter(status);
                    setView('checks');
                  }}
                />
              )}

              {view === 'checks' && (
                <ChecksPanel
                  checks={scanData.report.checks}
                  statusFilter={statusFilter}
                  onStatusFilterChange={setStatusFilter}
                  selectedCheck={selectedCheck}
                  onSelectCheck={setSelectedCheck}
                />
              )}

              {view === 'release' && <ReleasePanel release={scanData.releaseReadiness} />}

              {view === 'generators' && <GeneratorsPanel targetPath={selectedPath} />}

              {view === 'rules' && (
                <RulesPanel
                  rules={rules}
                  report={scanData.report}
                  markdownReport={scanData.markdownReport}
                />
              )}
            </>
          ) : (
            <div className="p-8 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-center text-sm text-slate-500 dark:text-slate-400">
              Enter a repository path above and click Scan Repository to begin.
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
