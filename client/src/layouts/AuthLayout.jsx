import { Outlet } from 'react-router-dom';
import { Activity, Moon, ShieldCheck, Sun, Zap, BarChart3 } from 'lucide-react';
import { useTheme } from '../context/ThemeContext';

export default function AuthLayout() {
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50 dark:bg-slate-950">
      {/* Left Hero Panel */}
      <div className="hidden lg:flex lg:w-1/2 flex-col justify-between bg-gradient-to-br from-indigo-950 via-slate-900 to-slate-950 p-12 text-white relative overflow-hidden">
        <div className="absolute -top-24 -left-24 h-80 w-80 rounded-full bg-indigo-500/20 blur-3xl" />
        <div className="absolute bottom-0 right-0 h-96 w-96 rounded-full bg-blue-500/10 blur-3xl" />

        <div className="relative z-10 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-600 shadow-lg shadow-indigo-500/30">
            <Activity className="h-6 w-6 text-white" />
          </div>
          <div>
            <span className="text-xl font-bold tracking-tight">DevOpsPulse</span>
            <p className="text-xs text-indigo-300">Cloud Deployment &amp; Incident Platform</p>
          </div>
        </div>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight tracking-tight">
            Ship releases with clarity. Resolve production incidents faster.
          </h1>
          <p className="text-sm text-slate-300 leading-relaxed">
            Centralize application registries, simulate multi-environment release pipelines, track
            incident resolution, and inspect reliability analytics from one unified control plane.
          </p>

          <div className="space-y-4 pt-2">
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-indigo-500/20 p-2 text-indigo-300">
                <Zap className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Simulated Deployment Pipelines</p>
                <p className="text-xs text-slate-400">
                  Enforced Pending → Running → Successful / Failed state transitions.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-indigo-500/20 p-2 text-indigo-300">
                <ShieldCheck className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Incident &amp; Audit Traceability</p>
                <p className="text-xs text-slate-400">
                  Link incidents to deployments, require resolution notes, and log every action.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-indigo-500/20 p-2 text-indigo-300">
                <BarChart3 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">Real-Time MongoDB Analytics</p>
                <p className="text-xs text-slate-400">
                  Server-side aggregations across 7, 30, and 90-day reliability windows.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="relative z-10 text-xs text-slate-400">
          Frigga Cloud Labs Technical Assessment &bull; MERN Architecture
        </p>
      </div>

      {/* Right Auth Form Container */}
      <div className="flex-1 flex flex-col justify-center px-6 py-10 sm:px-12 relative">
        <button
          type="button"
          onClick={toggleTheme}
          className="absolute top-5 right-5 rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
          aria-label="Toggle color theme"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
        </button>

        <div className="mx-auto w-full max-w-md">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600">
              <Activity className="h-5 w-5 text-white" />
            </div>
            <span className="text-lg font-bold text-slate-900 dark:text-white">DevOpsPulse</span>
          </div>
          <Outlet />
        </div>
      </div>
    </div>
  );
}
