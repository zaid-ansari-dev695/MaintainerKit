import {
  ShieldCheck,
  ListChecks,
  PackageCheck,
  FileCode2,
  BookOpen,
  Sun,
  Moon,
} from 'lucide-react';
import type { WorkbenchView } from '../types';

interface SidebarProps {
  activeView: WorkbenchView;
  onSelectView: (view: WorkbenchView) => void;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  counts: {
    failures: number;
    warnings: number;
    rules: number;
  };
}

const NAV_ITEMS: Array<{
  id: WorkbenchView;
  label: string;
  icon: typeof ShieldCheck;
}> = [
  { id: 'overview', label: 'Overview', icon: ShieldCheck },
  { id: 'checks', label: 'Checks & Findings', icon: ListChecks },
  { id: 'release', label: 'Release Readiness', icon: PackageCheck },
  { id: 'generators', label: 'Generators', icon: FileCode2 },
  { id: 'rules', label: 'Rules & Export', icon: BookOpen },
];

export function Sidebar({ activeView, onSelectView, theme, onToggleTheme, counts }: SidebarProps) {
  return (
    <aside className="w-full md:w-64 shrink-0 border-b md:border-b-0 md:border-r border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 flex flex-col justify-between">
      <div className="p-3 md:p-4">
        <div className="px-2 py-1 md:py-2 mb-2 md:mb-4 flex items-center justify-between gap-2">
          <div>
            <div className="text-base font-semibold tracking-tight text-slate-900 dark:text-slate-100">
              MaintainerKit
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5 hidden md:block">
              Local repository workbench
            </p>
          </div>
          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
            className="md:hidden inline-flex items-center justify-center p-2 rounded-md border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 cursor-pointer"
          >
            {theme === 'dark' ? (
              <Sun className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Moon className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
        </div>

        <nav aria-label="Primary navigation" className="flex md:flex-col gap-1 overflow-x-auto">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeView === item.id;
            const suffix =
              item.id === 'checks' && (counts.failures > 0 || counts.warnings > 0)
                ? `${counts.failures + counts.warnings}`
                : item.id === 'rules' && counts.rules > 0
                  ? `${counts.rules}`
                  : null;

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectView(item.id)}
                className={`flex items-center justify-between gap-2.5 px-3 py-2 rounded-md text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-slate-900 text-white dark:bg-slate-100 dark:text-slate-950'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-white'
                }`}
              >
                <span className="flex items-center gap-2.5">
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{item.label}</span>
                </span>
                {suffix && (
                  <span
                    className={`font-mono text-xs tabular-nums ${
                      active
                        ? 'text-slate-300 dark:text-slate-600'
                        : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {suffix}
                  </span>
                )}
              </button>
            );
          })}
        </nav>
      </div>

      <div className="hidden md:flex flex-col gap-3 p-4 border-t border-slate-200 dark:border-slate-800">
        <button
          type="button"
          onClick={onToggleTheme}
          className="flex items-center justify-between w-full px-3 py-2 text-xs font-medium rounded-md border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors cursor-pointer"
        >
          <span>{theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}</span>
          {theme === 'dark' ? (
            <Sun className="w-3.5 h-3.5" aria-hidden="true" />
          ) : (
            <Moon className="w-3.5 h-3.5" aria-hidden="true" />
          )}
        </button>
        <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
          Runs 100% locally on disk. No source files leave your machine.
        </p>
      </div>
    </aside>
  );
}
