import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AlertTriangle, CheckCircle2, Eye, Pencil, Plus, Search, ShieldAlert } from 'lucide-react';
import applicationService from '../services/applicationService';
import deploymentService from '../services/deploymentService';
import incidentService from '../services/incidentService';
import useDebounce from '../hooks/useDebounce';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import { SkeletonTable } from '../components/common/LoadingSkeleton';
import IncidentFormModal from '../components/incidents/IncidentFormModal';
import ResolveIncidentModal from '../components/incidents/ResolveIncidentModal';
import {
  INCIDENT_SEVERITIES,
  INCIDENT_STATUSES,
  extractApiError,
  formatRelativeTime,
} from '../utils/formatters';

export default function Incidents() {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);

  const [severity, setSeverity] = useState('');
  const [status, setStatus] = useState('');
  const [applicationFilter, setApplicationFilter] = useState('');
  const [page, setPage] = useState(1);

  const [incidents, setIncidents] = useState([]);
  const [applications, setApplications] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingIncident, setEditingIncident] = useState(null);
  const [resolveTarget, setResolveTarget] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadMetadata = useCallback(async () => {
    try {
      const [appsRes, depsRes] = await Promise.all([
        applicationService.getApplications({ limit: 100 }),
        deploymentService.getDeployments({ limit: 100 }),
      ]);
      setApplications(appsRes.data || []);
      setDeployments(depsRes.data || []);
    } catch (error) {
      // Main incident fetch reports connectivity issues
    }
  }, []);

  const fetchIncidents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await incidentService.getIncidents({
        search: debouncedSearch || undefined,
        severity: severity || undefined,
        status: status || undefined,
        application: applicationFilter || undefined,
        page,
        limit: 10,
      });
      setIncidents(res.data || []);
      setPagination(res.pagination);
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to load incidents'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, severity, status, applicationFilter, page]);

  useEffect(() => {
    loadMetadata();
  }, [loadMetadata]);

  useEffect(() => {
    fetchIncidents();
  }, [fetchIncidents]);

  const handleSaveIncident = async (payload) => {
    setSaving(true);
    try {
      if (editingIncident) {
        await incidentService.updateIncident(editingIncident._id, payload);
        toast.success('Incident updated');
      } else {
        await incidentService.createIncident(payload);
        toast.success('Incident reported');
      }
      setFormOpen(false);
      setEditingIncident(null);
      fetchIncidents();
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to save incident'));
    } finally {
      setSaving(false);
    }
  };

  const handleStatusChange = async (incident, nextStatus, resolutionNotes) => {
    setSaving(true);
    try {
      await incidentService.updateIncidentStatus(incident._id, {
        status: nextStatus,
        resolutionNotes,
      });
      toast.success(`Incident ${incident.incidentId} updated to ${nextStatus}`);
      setResolveTarget(null);
      fetchIncidents();
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to update incident status'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Incidents
          </h1>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Report production issues, assign responders, and document resolutions.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            if (applications.length === 0) {
              toast.error('Register an application first before reporting an incident.');
              return;
            }
            setEditingIncident(null);
            setFormOpen(true);
          }}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700 shadow-sm"
        >
          <Plus className="h-4 w-4" />
          Report Incident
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
            }}
            placeholder="Search ID, title, assignee..."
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
          value={severity}
          onChange={(e) => {
            setSeverity(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Severities</option>
          {INCIDENT_SEVERITIES.map((sev) => (
            <option key={sev} value={sev}>
              {sev}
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
          {INCIDENT_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
      </div>

      {/* Incidents Table */}
      {loading ? (
        <SkeletonTable rows={6} columns={6} />
      ) : incidents.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No incidents found"
          description="No incidents match your current filters, or everything is running smoothly."
          action={
            applications.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setEditingIncident(null);
                  setFormOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
              >
                <Plus className="h-4 w-4" />
                Report Incident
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
                    <th className="px-5 py-3.5 font-medium">Incident</th>
                    <th className="px-5 py-3.5 font-medium">Application</th>
                    <th className="px-5 py-3.5 font-medium">Severity</th>
                    <th className="px-5 py-3.5 font-medium">Status</th>
                    <th className="px-5 py-3.5 font-medium">Assigned To</th>
                    <th className="px-5 py-3.5 font-medium text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {incidents.map((inc) => (
                    <tr key={inc._id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors">
                      <td className="px-5 py-4">
                        <span className="font-mono text-[11px] font-semibold text-slate-400">
                          {inc.incidentId}
                        </span>
                        <Link
                          to={`/incidents/${inc._id}`}
                          className="block font-semibold text-slate-900 dark:text-white hover:text-indigo-600 dark:hover:text-indigo-400"
                        >
                          {inc.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-slate-400">
                          Reported {formatRelativeTime(inc.createdAt)}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-xs">
                        {inc.application ? (
                          <Link
                            to={`/applications/${inc.application._id}`}
                            className="font-medium text-slate-700 dark:text-slate-200 hover:underline"
                          >
                            {inc.application.name}
                          </Link>
                        ) : (
                          '—'
                        )}
                        {inc.deployment && (
                          <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                            Release {inc.deployment.version}
                          </p>
                        )}
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge value={inc.severity} />
                      </td>
                      <td className="px-5 py-4">
                        <StatusBadge value={inc.status} />
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-slate-700 dark:text-slate-300">
                        {inc.assignedTo}
                      </td>
                      <td className="px-5 py-4">
                        <div className="flex flex-wrap items-center justify-end gap-1.5">
                          <Link
                            to={`/incidents/${inc._id}`}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Eye className="h-3.5 w-3.5" />
                            View
                          </Link>
                          <button
                            type="button"
                            onClick={() => {
                              setEditingIncident(inc);
                              setFormOpen(true);
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-200 dark:border-slate-700 px-2.5 py-1.5 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          {inc.status === 'Open' && (
                            <button
                              type="button"
                              disabled={saving}
                              onClick={() => handleStatusChange(inc, 'Investigating')}
                              className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-indigo-700"
                            >
                              <ShieldAlert className="h-3.5 w-3.5" />
                              Investigate
                            </button>
                          )}
                          {(inc.status === 'Open' || inc.status === 'Investigating') && (
                            <button
                              type="button"
                              onClick={() => setResolveTarget(inc)}
                              className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Resolve
                            </button>
                          )}
                        </div>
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

      <IncidentFormModal
        isOpen={formOpen}
        onClose={() => {
          setFormOpen(false);
          setEditingIncident(null);
        }}
        onSubmit={handleSaveIncident}
        applications={applications}
        deployments={deployments}
        initialData={editingIncident}
        loading={saving}
      />

      <ResolveIncidentModal
        isOpen={Boolean(resolveTarget)}
        onClose={() => setResolveTarget(null)}
        onConfirm={(notes) => handleStatusChange(resolveTarget, 'Resolved', notes)}
        incident={resolveTarget}
        loading={saving}
      />
    </div>
  );
}
