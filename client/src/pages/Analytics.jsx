import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Clock, Gauge, Layers, ShieldCheck, XCircle } from 'lucide-react';
import analyticsService from '../services/analyticsService';
import StatCard from '../components/common/StatCard';
import { SkeletonCard, SkeletonChart } from '../components/common/LoadingSkeleton';
import {
  ApplicationDeploymentsBarChart,
  DeploymentActivityLineChart,
  EnvironmentBarChart,
  IncidentSeverityPieChart,
  IncidentTrendChart,
} from '../components/charts/DashboardCharts';
import { extractApiError } from '../utils/formatters';

const DATE_WINDOWS = [
  { label: 'Last 7 days', value: 7 },
  { label: 'Last 30 days', value: 30 },
  { label: 'Last 90 days', value: 90 },
];

export default function Analytics() {
  const [days, setDays] = useState(30);
  const [depAnalytics, setDepAnalytics] = useState(null);
  const [incAnalytics, setIncAnalytics] = useState(null);
  const [envAnalytics, setEnvAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    try {
      const [depRes, incRes, envRes] = await Promise.all([
        analyticsService.getDeploymentAnalytics(days),
        analyticsService.getIncidentAnalytics(days),
        analyticsService.getEnvironmentAnalytics(days),
      ]);
      setDepAnalytics(depRes.data);
      setIncAnalytics(incRes.data);
      setEnvAnalytics(envRes.data);
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to load analytics data'));
    } finally {
      setLoading(false);
    }
  }, [days]);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  const depSummary = depAnalytics?.summary || {};
  const incSummary = incAnalytics?.summary || {};

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Reliability &amp; Deployment Analytics
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Analyze release throughput, failure rates, environment health, and incident MTTR.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 shadow-sm">
          {DATE_WINDOWS.map((win) => (
            <button
              key={win.value}
              type="button"
              onClick={() => setDays(win.value)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                days === win.value
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
              }`}
            >
              {win.label}
            </button>
          ))}
        </div>
      </div>

      {loading ? (
        <div className="space-y-6">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <SkeletonCard key={i} />
            ))}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <SkeletonChart />
            <SkeletonChart />
          </div>
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
            <StatCard
              title="Deployment Success Rate"
              value={`${depSummary.successRate ?? 0}%`}
              subtitle={`${depSummary.successful ?? 0} of ${depSummary.total ?? 0} total (${days}d)`}
              icon={Gauge}
              tone="emerald"
            />
            <StatCard
              title="Failed Deployments"
              value={depSummary.failed ?? 0}
              subtitle={`${depSummary.rolledBack ?? 0} rolled back (${days}d)`}
              icon={XCircle}
              tone="red"
            />
            <StatCard
              title="Avg Deployment Duration"
              value={`${depSummary.avgDurationSeconds ?? 0}s`}
              subtitle="Simulated start to completion"
              icon={Clock}
              tone="blue"
            />
            <StatCard
              title="Incident Resolution Rate"
              value={`${incSummary.resolutionRate ?? 0}%`}
              subtitle={`Avg resolution: ${incSummary.avgResolutionHours ?? 0}h`}
              icon={ShieldCheck}
              tone="indigo"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <DeploymentActivityLineChart
              data={depAnalytics?.overTime || []}
              title="Total & Failed Deployment Trends"
              subtitle={`Last ${days} days`}
            />
            <IncidentTrendChart data={incAnalytics?.overTime || []} />
            <EnvironmentBarChart
              data={envAnalytics?.environments || []}
              subtitle={`Environment deployment breakdown (${days} days)`}
            />
            <ApplicationDeploymentsBarChart data={depAnalytics?.byApplication || []} />
            <IncidentSeverityPieChart
              data={incAnalytics?.bySeverity || []}
              subtitle={`Severity distribution (${days} days)`}
            />

            {/* Environment Breakdown Summary Table */}
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
              <div className="mb-4 flex items-center gap-2">
                <Layers className="h-4 w-4 text-indigo-500" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Environment Reliability Summary
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Apps and success rate per deployment tier
                  </p>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <tr>
                      <th className="py-2.5 font-medium">Environment</th>
                      <th className="py-2.5 font-medium">Apps</th>
                      <th className="py-2.5 font-medium">Deployments</th>
                      <th className="py-2.5 font-medium">Success Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {(envAnalytics?.environments || []).map((env) => (
                      <tr key={env.environment}>
                        <td className="py-3 font-semibold text-slate-900 dark:text-white">
                          {env.environment}
                        </td>
                        <td className="py-3 text-slate-600 dark:text-slate-300">{env.applications}</td>
                        <td className="py-3 text-slate-600 dark:text-slate-300">{env.total}</td>
                        <td className="py-3 font-semibold text-emerald-600 dark:text-emerald-400">
                          {env.successRate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
