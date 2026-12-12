import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  Clock,
  Flame,
  Gauge,
  PlayCircle,
  RefreshCw,
  Rocket,
  ShieldCheck,
  Sparkles,
  XCircle,
} from 'lucide-react';
import dashboardService from '../services/dashboardService';
import StatCard from '../components/common/StatCard';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import { SkeletonCard, SkeletonChart, SkeletonTable } from '../components/common/LoadingSkeleton';
import {
  DeploymentActivityLineChart,
  EnvironmentBarChart,
  IncidentSeverityPieChart,
  SuccessVsFailedBarChart,
} from '../components/charts/DashboardCharts';
import { extractApiError, formatRelativeTime } from '../utils/formatters';

export default function Dashboard() {
  const [stats, setStats] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [seeding, setSeeding] = useState(false);

  const loadDashboard = async (isManual = false) => {
    if (isManual) setRefreshing(true);
    try {
      const [statsRes, actRes] = await Promise.all([
        dashboardService.getStats(),
        dashboardService.getRecentActivities(8),
      ]);
      setStats(statsRes.data);
      setActivities(actRes.data || []);
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to load dashboard telemetry'));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  const handleLoadSampleData = async () => {
    setSeeding(true);
    try {
      await dashboardService.seedDemo();
      toast.success('Loaded 6 sample apps, 14 deployments, and 6 incidents');
      await loadDashboard(true);
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to load sample data'));
    } finally {
      setSeeding(false);
    }
  };

  useEffect(() => {
    loadDashboard();
  }, []);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {Array.from({ length: 8 }).map((_, idx) => (
            <SkeletonCard key={idx} />
          ))}
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <SkeletonChart />
          <SkeletonChart />
        </div>
        <SkeletonTable rows={5} columns={5} />
      </div>
    );
  }

  const summary = stats?.summary || {};
  const charts = stats?.charts || {};
  const recentDeployments = stats?.recentDeployments || [];
  const recentIncidents = stats?.recentIncidents || [];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Operations Dashboard
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Live deployment metrics, reliability indicators, and incident activity from MongoDB.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => loadDashboard(true)}
            disabled={refreshing}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/deployments"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 shadow-sm"
          >
            <Rocket className="h-3.5 w-3.5" />
            New Deployment
          </Link>
        </div>
      </div>

      {/* Empty Workspace Quick-Seed Banner */}
      {(summary.totalApplications ?? 0) === 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/80 dark:bg-indigo-950/40 p-4">
          <div className="flex items-start gap-3">
            <Sparkles className="h-5 w-5 shrink-0 text-indigo-600 dark:text-indigo-400 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-indigo-900 dark:text-indigo-200">
                Your workspace is currently empty
              </p>
              <p className="mt-0.5 text-xs text-indigo-700/90 dark:text-indigo-300/80">
                Load realistic sample applications, simulated deployments, incidents, and audit
                logs into MongoDB to explore all charts and workflows right away.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={seeding}
            onClick={handleLoadSampleData}
            className="inline-flex shrink-0 items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            <Sparkles className="h-3.5 w-3.5" />
            {seeding ? 'Loading Sample Data...' : 'Load Sample Data'}
          </button>
        </div>
      )}

      {/* 8 Required KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <StatCard
          title="Total Applications"
          value={summary.totalApplications ?? 0}
          subtitle="Registered services"
          icon={Boxes}
          tone="indigo"
        />
        <StatCard
          title="Total Deployments"
          value={summary.totalDeployments ?? 0}
          subtitle={`${summary.pendingDeployments ?? 0} pending in queue`}
          icon={Rocket}
          tone="purple"
        />
        <StatCard
          title="Successful Deployments"
          value={summary.successfulDeployments ?? 0}
          subtitle="Completed cleanly"
          icon={CheckCircle2}
          tone="emerald"
        />
        <StatCard
          title="Failed Deployments"
          value={summary.failedDeployments ?? 0}
          subtitle={`${summary.rolledBackDeployments ?? 0} rolled back`}
          icon={XCircle}
          tone="red"
        />
        <StatCard
          title="Running Deployments"
          value={summary.runningDeployments ?? 0}
          subtitle="Active simulated pipelines"
          icon={PlayCircle}
          tone="blue"
        />
        <StatCard
          title="Open Incidents"
          value={summary.openIncidents ?? 0}
          subtitle="Open & investigating"
          icon={Flame}
          tone="amber"
        />
        <StatCard
          title="Resolved Incidents"
          value={summary.resolvedIncidents ?? 0}
          subtitle="Resolved & closed"
          icon={ShieldCheck}
          tone="emerald"
        />
        <StatCard
          title="Deployment Success Rate"
          value={`${summary.deploymentSuccessRate ?? 0}%`}
          subtitle="Across completed releases"
          icon={Gauge}
          tone="indigo"
        />
      </div>

      {/* 4 Charts Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <DeploymentActivityLineChart
          data={charts.deploymentActivity || []}
          subtitle="14-day deployment trend"
        />
        <SuccessVsFailedBarChart
          data={charts.deploymentActivity || []}
          subtitle="14-day successful vs failed runs"
        />
        <IncidentSeverityPieChart data={charts.incidentSeverity || []} />
        <EnvironmentBarChart data={charts.environmentDeployments || []} />
      </div>

      {/* Recent Deployments Table */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
        <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Recent Deployments
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Latest simulated deployment runs across environments
            </p>
          </div>
          <Link
            to="/deployments"
            className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {recentDeployments.length === 0 ? (
          <div className="p-6">
            <EmptyState
              icon={Rocket}
              title="No deployments yet"
              description="Register an application and trigger your first simulated deployment."
              action={
                <Link
                  to="/deployments"
                  className="rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  Go to Deployments
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-slate-50 dark:bg-slate-800/50 text-xs uppercase text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="px-5 py-3 font-medium">Application</th>
                  <th className="px-5 py-3 font-medium">Version</th>
                  <th className="px-5 py-3 font-medium">Environment</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {recentDeployments.map((dep) => (
                  <tr key={dep._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                    <td className="px-5 py-3.5 font-medium text-slate-900 dark:text-white">
                      {dep.application ? (
                        <Link
                          to={`/applications/${dep.application._id}`}
                          className="hover:text-indigo-600 dark:hover:text-indigo-400"
                        >
                          {dep.application.name}
                        </Link>
                      ) : (
                        'Unknown App'
                      )}
                    </td>
                    <td className="px-5 py-3.5 font-mono text-xs text-slate-600 dark:text-slate-300">
                      {dep.version}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={dep.environment} />
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusBadge value={dep.status} />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-slate-500 dark:text-slate-400">
                      {formatRelativeTime(dep.createdAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Bottom Split: Recent Incidents & Recent Activity Timeline */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Recent Incidents */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent Incidents
              </h2>
            </div>
            <Link
              to="/incidents"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="p-5">
            {recentIncidents.length === 0 ? (
              <EmptyState
                icon={ShieldCheck}
                title="No incidents reported"
                description="All monitored applications are operating cleanly."
              />
            ) : (
              <div className="space-y-3">
                {recentIncidents.map((inc) => (
                  <Link
                    key={inc._id}
                    to={`/incidents/${inc._id}`}
                    className="block rounded-xl border border-slate-200 dark:border-slate-800 p-3.5 hover:border-indigo-300 dark:hover:border-indigo-500/40 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-mono text-slate-400">{inc.incidentId}</p>
                        <p className="mt-0.5 truncate text-sm font-semibold text-slate-900 dark:text-white">
                          {inc.title}
                        </p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {inc.application?.name || 'Application'} &bull; Assigned to {inc.assignedTo}
                        </p>
                      </div>
                      <div className="flex flex-col items-end gap-1.5 shrink-0">
                        <StatusBadge value={inc.severity} />
                        <StatusBadge value={inc.status} />
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Recent Activity Timeline */}
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
          <div className="flex items-center justify-between border-b border-slate-200 dark:border-slate-800 px-5 py-4">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-indigo-500" />
              <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
                Recent Activity Timeline
              </h2>
            </div>
            <Link
              to="/activities"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Full log <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="p-5">
            {activities.length === 0 ? (
              <EmptyState
                icon={Clock}
                title="No activity yet"
                description="Events will appear here as you create apps, deploy, and resolve incidents."
              />
            ) : (
              <ol className="relative border-l border-slate-200 dark:border-slate-800 ml-2 space-y-4">
                {activities.map((item) => (
                  <li key={item._id} className="ml-5">
                    <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white dark:border-slate-900 bg-indigo-500" />
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                        {item.action.replaceAll('_', ' ')}
                      </span>
                      <span className="text-[11px] text-slate-400">
                        {formatRelativeTime(item.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                      {item.description}
                    </p>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
