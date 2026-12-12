import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { GitBranch, Info, Plus, Rocket, Search } from 'lucide-react';
import applicationService from '../services/applicationService';
import deploymentService from '../services/deploymentService';
import useDebounce from '../hooks/useDebounce';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonTable } from '../components/common/LoadingSkeleton';
import DeploymentFormModal from '../components/deployments/DeploymentFormModal';
import DeploymentWorkflowActions from '../components/deployments/DeploymentWorkflowActions';
import {
  DEPLOYMENT_STATUSES,
  ENVIRONMENTS,
  extractApiError,
  formatDateTime,
  formatDuration,
} from '../utils/formatters';

export default function Deployments() {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);

  const [environment, setEnvironment] = useState('');
  const [applicationFilter, setApplicationFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortOrder, setSortOrder] = useState('desc');
  const [page, setPage] = useState(1);

  const [deployments, setDeployments] = useState([]);
  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const loadApplications = useCallback(async () => {
    try {
      const res = await applicationService.getApplications({ limit: 100 });
      setApplications(res.data || []);
    } catch (error) {
      // Handled silently; main list handles user notification
    }
  }, []);

  const fetchDeployments = useCallback(async () => {
    setLoading(true);
    try {
      const res = await deploymentService.getDeployments({
        search: debouncedSearch || undefined,
        environment: environment || undefined,
        application: applicationFilter || undefined,
        status: statusFilter || undefined,
        sortBy: 'createdAt',
        sortOrder,
        page,
        limit: 10,
      });
      setDeployments(res.data || []);
      setPagination(res.pagination);
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to load deployments'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, environment, applicationFilter, statusFilter, sortOrder, page]);

  useEffect(() => {
    loadApplications();
  }, [loadApplications]);

  useEffect(() => {
    fetchDeployments();
  }, [fetchDeployments]);

  const handleCreateDeployment = async (payload) => {
    setCreating(true);
    try {
      await deploymentService.createDeployment(payload);
      toast.success('Simulated deployment created in Pending status');
      setCreateOpen(false);
      fetchDeployments();
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to create deployment'));
    } finally {
      setCreating(false);
    }
  };

  const handleTransition = async (deployment, nextStatus) => {
    setBusyId(deployment._id);
    try {
      await deploymentService.updateDeploymentStatus(deployment._id, { status: nextStatus });
      toast.success(`Deployment ${deployment.version} marked as ${nextStatus}`);
      fetchDeployments();
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to update deployment status'));
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget._id);
    try {
      await deploymentService.deleteDeployment(deleteTarget._id);
      toast.success(`Deleted deployment ${deleteTarget.version}`);
      setDeleteTarget(null);
      fetchDeployments();
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to delete deployment'));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Deployments
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Simulate release pipelines and track deployment lifecycle transitions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (applications.length === 0) {
              toast.error('Register an application first before creating a deployment.');
              return;
            }
            setCreateOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm"
        >
          <Plus className="h-4 w-4" />
          New Deployment
        </button>
      </div>

      {/* Explicit Simulated Workflow Notice */}
      <div className="flex items-start gap-3 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/30 p-4 text-xs text-indigo-800 dark:text-indigo-200">
        <Info className="h-4 w-4 shrink-0 mt-0.5 text-indigo-600 dark:text-indigo-400" />
        <div>
          <span className="font-semibold">Simulated Deployment Environment:</span> DevOpsPulse
          simulates cloud deployment lifecycles without provisioning real cloud infrastructure.
          Workflow: <strong>Pending</strong> &rarr; <strong>Start (Running)</strong> &rarr;{' '}
          <strong>Successful / Failed</strong> &rarr; optional <strong>Rollback</strong>. Invalid
          transitions are blocked by the backend.
        </div>
      </div>

      {/* Search & Multi-Filters */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
            }}
            placeholder="Search version, branch, commit..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={applicationFilter}
          onChange={(e) => {
            setApplicationFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Applications</option>
          {applications.map((app) => (
            <option key={app._id} value={app._id}>
              {app.name}
            </option>
          ))}
        </select>

        <select
          value={environment}
          onChange={(e) => {
            setEnvironment(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Environments</option>
          {ENVIRONMENTS.map((env) => (
            <option key={env} value={env}>
              {env}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => {
            setStatusFilter(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          {DEPLOYMENT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={sortOrder}
          onChange={(e) => setSortOrder(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="desc">Newest First</option>
          <option value="asc">Oldest First</option>
        </select>
      </div>

      {/* Deployments Table */}
      {loading ? (
        <SkeletonTable rows={6} columns={6} />
      ) : deployments.length === 0 ? (
        <EmptyState
          icon={Rocket}
          title="No deployments recorded"
          description="Create a simulated deployment to start tracking release history."
          action={
            applications.length > 0 && (
              <button
                type="button"
                onClick={() => setCreateOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Create Deployment
              </button>
            )
          }
        />
      ) : (
        <>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 dark:bg-slate-800/60 text-xs uppercase text-slate-500 dark:text-slate-400">
                  <tr>
                    <th className="px-5 py-3.5 font-medium">Application</th>
                    <th className="px-5 py-3.5 font-medium">Release</th>
                    <th className="px-5 py-3.5 font-medium">Environment</th>
                    <th className="px-5 py-3.5 font-medium">Status</th>
                    <th className="px-5 py-3.5 font-medium">Timing</th>
                    <th className="px-5 py-3.5 font-medium text-right">Workflow Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {deployments.map((dep) => (
                    <tr key={dep._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-4">
                        {dep.application ? (
                          <Link
                            to={`/applications/${dep.application._id}`}
                            className="font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400"
                          >
                            {dep.application.name}
                          </Link>
                        ) : (
                          <span className="text-slate-400">Deleted App</span>
                        )}
                        {dep.notes && (
                          <p className="mt-0.5 max-w-xs truncate text-xs text-slate-500 dark:text-slate-400">
                            {dep.notes}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <span className="font-mono text-xs font-semibold text-slate-900 dark:text-white">
                          {dep.version}
                        </span>
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
                          <GitBranch className="h-3 w-3" />
                          <span>{dep.branch}</span>
                          <span className="font-mono text-[11px]">({dep.commitId.slice(0, 7)})</span>
                        </div>
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge value={dep.environment} />
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge value={dep.status} />
                      </td>
                      <td className="px-5 py-4 text-xs text-slate-500 dark:text-slate-400">
                        <p>{formatDateTime(dep.createdAt)}</p>
                        {dep.completedAt && (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Duration: {formatDuration(dep.startedAt, dep.completedAt)}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <DeploymentWorkflowActions
                          deployment={dep}
                          onTransition={handleTransition}
                          onDelete={setDeleteTarget}
                          busyId={busyId}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      <DeploymentFormModal
        isOpen={createOpen}
        onClose={() => setCreateOpen(false)}
        onSubmit={handleCreateDeployment}
        applications={applications}
        loading={creating}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Deployment Record"
        message={`Delete deployment ${deleteTarget?.version} (${deleteTarget?.environment}) from history?`}
        confirmText="Delete"
        loading={busyId === deleteTarget?._id}
      />
    </div>
  );
}
