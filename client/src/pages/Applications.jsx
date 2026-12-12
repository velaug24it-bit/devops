import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Boxes,
  ExternalLink,
  Eye,
  Pencil,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import applicationService from '../services/applicationService';
import useDebounce from '../hooks/useDebounce';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonTable } from '../components/common/LoadingSkeleton';
import ApplicationFormModal from '../components/applications/ApplicationFormModal';
import { APP_STATUSES, ENVIRONMENTS, extractApiError, formatRelativeTime } from '../utils/formatters';

export default function Applications() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState(searchParams.get('search') || '');
  const debouncedSearch = useDebounce(searchInput, 300);

  const [environment, setEnvironment] = useState('');
  const [status, setStatus] = useState('');
  const [sortBy, setSortBy] = useState('createdAt');
  const [page, setPage] = useState(1);

  const [applications, setApplications] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingApp, setEditingApp] = useState(null);
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    const urlSearch = searchParams.get('search') || '';
    if (urlSearch && urlSearch !== searchInput) {
      setSearchInput(urlSearch);
    }
  }, [searchParams]);

  const fetchApplications = useCallback(async () => {
    setLoading(true);
    try {
      const res = await applicationService.getApplications({
        search: debouncedSearch || undefined,
        environment: environment || undefined,
        status: status || undefined,
        sortBy,
        sortOrder: sortBy === 'name' ? 'asc' : 'desc',
        page,
        limit: 9,
      });
      setApplications(res.data || []);
      setPagination(res.pagination);
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to load applications'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, environment, status, sortBy, page]);

  useEffect(() => {
    fetchApplications();
  }, [fetchApplications]);

  const handleSave = async (payload) => {
    setSaving(true);
    try {
      if (editingApp) {
        await applicationService.updateApplication(editingApp._id, payload);
        toast.success('Application updated successfully');
      } else {
        await applicationService.createApplication(payload);
        toast.success('Application registered successfully');
      }
      setModalOpen(false);
      setEditingApp(null);
      fetchApplications();
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to save application'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      await applicationService.deleteApplication(deleteTarget._id);
      toast.success(`Deleted "${deleteTarget.name}"`);
      setDeleteTarget(null);
      fetchApplications();
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to delete application'));
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Applications
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Register microservices, track repositories, and monitor health by environment.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setEditingApp(null);
            setModalOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm transition-colors"
        >
          <Plus className="h-4 w-4" />
          Add Application
        </button>
      </div>

      {/* Filters Toolbar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 shadow-sm">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
              setPage(1);
              if (searchParams.has('search')) setSearchParams({});
            }}
            placeholder="Search name, ID, owner, stack..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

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
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Statuses</option>
          {APP_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="createdAt">Sort: Newest First</option>
          <option value="updatedAt">Sort: Recently Updated</option>
          <option value="name">Sort: Name (A–Z)</option>
        </select>
      </div>

      {/* Applications Grid */}
      {loading ? (
        <SkeletonTable rows={6} columns={4} />
      ) : applications.length === 0 ? (
        <EmptyState
          icon={Boxes}
          title="No applications found"
          description="Register your first application or adjust your active search filters."
          action={
            <button
              type="button"
              onClick={() => {
                setEditingApp(null);
                setModalOpen(true);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Register Application
            </button>
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {applications.map((app) => (
              <div
                key={app._id}
                className="flex flex-col justify-between rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm hover:border-indigo-300 dark:hover:border-indigo-500/40 transition-all"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-[11px] font-semibold text-slate-600 dark:text-slate-300">
                      {app.identifier}
                    </span>
                    <div className="flex items-center gap-1.5">
                      <StatusBadge value={app.environment} />
                      <StatusBadge value={app.status} />
                    </div>
                  </div>

                  <Link
                    to={`/applications/${app._id}`}
                    className="mt-3 block text-base font-bold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400"
                  >
                    {app.name}
                  </Link>
                  <p className="mt-1 line-clamp-2 text-xs text-slate-500 dark:text-slate-400">
                    {app.description}
                  </p>

                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {app.technologies?.map((tech) => (
                      <span
                        key={tech}
                        className="rounded-md bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 text-[11px] font-medium text-indigo-700 dark:text-indigo-300"
                      >
                        {tech}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="mt-5 border-t border-slate-100 dark:border-slate-800 pt-3.5">
                  <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                    <span>Owner: <strong className="text-slate-700 dark:text-slate-200">{app.owner}</strong></span>
                    <span>{formatRelativeTime(app.updatedAt)}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between text-xs">
                    <span className="text-slate-500 dark:text-slate-400">
                      {app.deploymentCount ?? 0} deployments &bull; {app.openIncidentCount ?? 0} open incidents
                    </span>
                    <a
                      href={app.repositoryUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-indigo-600 dark:text-indigo-400 hover:underline"
                    >
                      Repo <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>

                  <div className="mt-4 flex items-center justify-end gap-2">
                    <Link
                      to={`/applications/${app._id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      Details
                    </Link>
                    <button
                      type="button"
                      onClick={() => {
                        setEditingApp(app);
                        setModalOpen(true);
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(app)}
                      className="inline-flex items-center gap-1 rounded-lg border border-red-200 dark:border-red-900/50 px-2.5 py-1.5 text-xs font-medium text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}

      <ApplicationFormModal
        isOpen={modalOpen}
        onClose={() => {
          setModalOpen(false);
          setEditingApp(null);
        }}
        onSubmit={handleSave}
        initialData={editingApp}
        loading={saving}
      />

      <ConfirmDialog
        isOpen={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="Delete Application"
        message={`Deleting "${deleteTarget?.name}" will permanently remove the application and all of its deployments and incidents. Continue?`}
        confirmText="Delete Application"
        loading={deleting}
      />
    </div>
  );
}
