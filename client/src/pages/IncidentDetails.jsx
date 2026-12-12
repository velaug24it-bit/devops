import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  Archive,
  ArrowLeft,
  CheckCircle2,
  Clock,
  Pencil,
  RotateCcw,
  ShieldAlert,
} from 'lucide-react';
import applicationService from '../services/applicationService';
import deploymentService from '../services/deploymentService';
import incidentService from '../services/incidentService';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import { SkeletonCard, SkeletonTable } from '../components/common/LoadingSkeleton';
import IncidentFormModal from '../components/incidents/IncidentFormModal';
import ResolveIncidentModal from '../components/incidents/ResolveIncidentModal';
import { extractApiError, formatDateTime } from '../utils/formatters';

export default function IncidentDetails() {
  const { id } = useParams();
  const [data, setData] = useState(null);
  const [applications, setApplications] = useState([]);
  const [deployments, setDeployments] = useState([]);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [resolveOpen, setResolveOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadIncident = useCallback(async () => {
    try {
      const [incRes, appsRes, depsRes] = await Promise.all([
        incidentService.getIncidentById(id),
        applicationService.getApplications({ limit: 100 }),
        deploymentService.getDeployments({ limit: 100 }),
      ]);
      setData(incRes.data);
      setApplications(appsRes.data || []);
      setDeployments(depsRes.data || []);
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to load incident details'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadIncident();
  }, [loadIncident]);

  const handleUpdate = async (payload) => {
    setBusy(true);
    try {
      await incidentService.updateIncident(id, payload);
      toast.success('Incident updated');
      setEditOpen(false);
      loadIncident();
    } catch (error) {
      toast.error(extractApiError(error));
    } finally {
      setBusy(false);
    }
  };

  const handleStatusTransition = async (nextStatus, resolutionNotes) => {
    setBusy(true);
    try {
      await incidentService.updateIncidentStatus(id, { status: nextStatus, resolutionNotes });
      toast.success(`Incident moved to ${nextStatus}`);
      setResolveOpen(false);
      loadIncident();
    } catch (error) {
      toast.error(extractApiError(error));
    } finally {
      setBusy(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <SkeletonCard />
        <SkeletonTable rows={4} columns={3} />
      </div>
    );
  }

  if (!data?.incident) {
    return (
      <EmptyState
        title="Incident not found"
        description="This incident record does not exist or you do not have permission to view it."
        action={
          <Link to="/incidents" className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white">
            Back to Incidents
          </Link>
        }
      />
    );
  }

  const { incident, activities } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            to="/incidents"
            className="mt-1 rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                {incident.incidentId}
              </span>
              <StatusBadge value={incident.severity} />
              <StatusBadge value={incident.status} />
            </div>
            <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {incident.title}
            </h1>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit / Assign
          </button>

          {incident.status === 'Open' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusTransition('Investigating')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              Start Investigation
            </button>
          )}

          {(incident.status === 'Open' || incident.status === 'Investigating') && (
            <button
              type="button"
              onClick={() => setResolveOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-700"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              Resolve Incident
            </button>
          )}

          {incident.status === 'Resolved' && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusTransition('Closed')}
              className="inline-flex items-center gap-1.5 rounded-xl bg-slate-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
            >
              <Archive className="h-3.5 w-3.5" />
              Close Incident
            </button>
          )}

          {(incident.status === 'Resolved' || incident.status === 'Closed') && (
            <button
              type="button"
              disabled={busy}
              onClick={() => handleStatusTransition('Open')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 px-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-500/10"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reopen
            </button>
          )}
        </div>
      </div>

      {/* Key Metadata */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm text-sm">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Application</p>
          {incident.application ? (
            <Link
              to={`/applications/${incident.application._id}`}
              className="mt-1 block font-semibold text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              {incident.application.name} ({incident.application.identifier})
            </Link>
          ) : (
            <p className="mt-1 font-medium">—</p>
          )}
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Assigned Person</p>
          <p className="mt-1 font-semibold text-slate-900 dark:text-white">{incident.assignedTo}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Created Date</p>
          <p className="mt-1 font-medium text-slate-700 dark:text-slate-300">
            {formatDateTime(incident.createdAt)}
          </p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Resolution Date</p>
          <p className="mt-1 font-medium text-slate-700 dark:text-slate-300">
            {formatDateTime(incident.resolvedAt)}
          </p>
        </div>
      </div>

      {/* Description & Resolution Details */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Incident Description
          </h2>
          <p className="mt-3 whitespace-pre-line text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            {incident.description}
          </p>
          {incident.deployment && (
            <div className="mt-4 rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-800/50 p-3 text-xs">
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                Linked Deployment:
              </span>{' '}
              <span className="font-mono">{incident.deployment.version}</span> &bull;{' '}
              {incident.deployment.environment} &bull; {incident.deployment.branch}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Resolution Details
          </h2>
          {incident.resolutionNotes ? (
            <div className="mt-3 rounded-lg border border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/70 dark:bg-emerald-950/30 p-4 text-sm text-emerald-900 dark:text-emerald-200 whitespace-pre-line">
              {incident.resolutionNotes}
            </div>
          ) : (
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              No resolution notes documented yet. Resolution notes are required when marking this
              incident as Resolved.
            </p>
          )}
        </div>
      </div>

      {/* Activity History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Clock className="h-4 w-4 text-indigo-500" />
          Incident Activity History
        </h2>
        {activities.length === 0 ? (
          <p className="text-xs text-slate-500">No activity entries recorded yet.</p>
        ) : (
          <ol className="relative border-l border-slate-200 dark:border-slate-800 ml-2 space-y-4">
            {activities.map((act) => (
              <li key={act._id} className="ml-5">
                <span className="absolute -left-1.5 mt-1.5 h-3 w-3 rounded-full border-2 border-white dark:border-slate-900 bg-indigo-500" />
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    {act.action.replaceAll('_', ' ')}
                  </span>
                  <span className="text-xs text-slate-400">{formatDateTime(act.createdAt)}</span>
                </div>
                <p className="mt-0.5 text-xs text-slate-700 dark:text-slate-300">{act.description}</p>
              </li>
            ))}
          </ol>
        )}
      </div>

      <IncidentFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        onSubmit={handleUpdate}
        applications={applications}
        deployments={deployments}
        initialData={incident}
        loading={busy}
      />

      <ResolveIncidentModal
        isOpen={resolveOpen}
        onClose={() => setResolveOpen(false)}
        onConfirm={(notes) => handleStatusTransition('Resolved', notes)}
        incident={incident}
        loading={busy}
      />
    </div>
  );
}
