import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

const SEVERITY_COLORS = {
  Low: '#64748b',
  Medium: '#f59e0b',
  High: '#f97316',
  Critical: '#ef4444',
};

function ChartContainer({ title, subtitle, children, empty = false, emptyText = 'No data available yet.' }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-slate-900 dark:text-white">{title}</h3>
        {subtitle && (
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">{subtitle}</p>
        )}
      </div>
      {empty ? (
        <div className="flex h-60 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 dark:border-slate-800 text-center px-4">
          <BarChart3 className="h-7 w-7 text-slate-400" />
          <p className="mt-2 text-xs text-slate-500 dark:text-slate-400">{emptyText}</p>
        </div>
      ) : (
        <div className="h-64 w-full">{children}</div>
      )}
    </div>
  );
}

function useChartTheme() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  return {
    gridColor: isDark ? '#1e293b' : '#e2e8f0',
    axisColor: isDark ? '#94a3b8' : '#64748b',
    tooltipStyle: {
      backgroundColor: isDark ? '#0f172a' : '#ffffff',
      borderColor: isDark ? '#334155' : '#e2e8f0',
      borderRadius: '0.75rem',
      color: isDark ? '#f8fafc' : '#0f172a',
      fontSize: '12px',
    },
  };
}

export function DeploymentActivityLineChart({ data = [], title = 'Deployment Activity', subtitle = 'Total deployments over time' }) {
  const { gridColor, axisColor, tooltipStyle } = useChartTheme();
  const hasData = data.some((d) => d.total > 0);

  return (
    <ChartContainer
      title={title}
      subtitle={subtitle}
      empty={!hasData}
      emptyText="Create deployments to visualize activity trends."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} stroke={gridColor} />
          <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} stroke={gridColor} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Line type="monotone" dataKey="total" name="Total" stroke="#6366f1" strokeWidth={2.5} dot={{ r: 3 }} />
          <Line type="monotone" dataKey="successful" name="Successful" stroke="#10b981" strokeWidth={2} dot={false} />
          <Line type="monotone" dataKey="failed" name="Failed" stroke="#ef4444" strokeWidth={2} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

export function SuccessVsFailedBarChart({ data = [], title = 'Successful vs Failed Deployments', subtitle = 'Outcome comparison across recent dates' }) {
  const { gridColor, axisColor, tooltipStyle } = useChartTheme();
  const hasData = data.some((d) => d.successful > 0 || d.failed > 0);

  return (
    <ChartContainer
      title={title}
      subtitle={subtitle}
      empty={!hasData}
      emptyText="Complete simulated deployments to compare success vs failure."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} stroke={gridColor} />
          <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} stroke={gridColor} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="successful" name="Successful" fill="#10b981" radius={[4, 4, 0, 0]} />
          <Bar dataKey="failed" name="Failed" fill="#ef4444" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

export function IncidentSeverityPieChart({ data = [], title = 'Incident Severity Distribution', subtitle = 'Breakdown by impact level' }) {
  const { tooltipStyle } = useChartTheme();
  const nonZero = data.filter((item) => item.count > 0);

  return (
    <ChartContainer
      title={title}
      subtitle={subtitle}
      empty={nonZero.length === 0}
      emptyText="No incidents recorded in this period."
    >
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie
            data={nonZero}
            dataKey="count"
            nameKey="severity"
            cx="50%"
            cy="50%"
            innerRadius={52}
            outerRadius={84}
            paddingAngle={3}
          >
            {nonZero.map((entry) => (
              <Cell key={entry.severity} fill={SEVERITY_COLORS[entry.severity] || '#6366f1'} />
            ))}
          </Pie>
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
        </PieChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

export function EnvironmentBarChart({ data = [], title = 'Environment-wise Deployments', subtitle = 'Rollouts across Development, Testing, Staging & Production' }) {
  const { gridColor, axisColor, tooltipStyle } = useChartTheme();
  const hasData = data.some((d) => d.total > 0);

  return (
    <ChartContainer
      title={title}
      subtitle={subtitle}
      empty={!hasData}
      emptyText="No environment deployment data recorded yet."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="environment" tick={{ fill: axisColor, fontSize: 11 }} stroke={gridColor} />
          <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} stroke={gridColor} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="successful" name="Successful" stackId="env" fill="#10b981" />
          <Bar dataKey="failed" name="Failed" stackId="env" fill="#ef4444" />
          <Bar dataKey="running" name="Running" stackId="env" fill="#3b82f6" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

export function ApplicationDeploymentsBarChart({ data = [] }) {
  const { gridColor, axisColor, tooltipStyle } = useChartTheme();

  return (
    <ChartContainer
      title="Application-wise Deployments"
      subtitle="Deployment volume and outcomes per application"
      empty={data.length === 0}
      emptyText="No application deployment statistics available for this window."
    >
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} stroke={gridColor} />
          <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} stroke={gridColor} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Bar dataKey="successful" name="Successful" fill="#10b981" radius={[4, 4, 0, 0]} />
          <Bar dataKey="failed" name="Failed" fill="#ef4444" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}

export function IncidentTrendChart({ data = [] }) {
  const { gridColor, axisColor, tooltipStyle } = useChartTheme();
  const hasData = data.some((d) => d.reported > 0 || d.resolved > 0);

  return (
    <ChartContainer
      title="Incident Reporting vs Resolution Trend"
      subtitle="Daily reported incidents compared against resolved incidents"
      empty={!hasData}
      emptyText="No incident trends recorded in this date window."
    >
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
          <XAxis dataKey="label" tick={{ fill: axisColor, fontSize: 11 }} stroke={gridColor} />
          <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} stroke={gridColor} />
          <Tooltip contentStyle={tooltipStyle} />
          <Legend wrapperStyle={{ fontSize: '12px' }} />
          <Line type="monotone" dataKey="reported" name="Reported" stroke="#f97316" strokeWidth={2.5} dot={false} />
          <Line type="monotone" dataKey="resolved" name="Resolved" stroke="#10b981" strokeWidth={2.5} dot={false} />
        </LineChart>
      </ResponsiveContainer>
    </ChartContainer>
  );
}
