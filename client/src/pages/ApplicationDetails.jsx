import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import {
  AlertTriangle,
  ArrowLeft,
  Clock,
  ExternalLink,
  GitBranch,
  Pencil,
  Plus,
  Rocket,
  Trash2,
} from 'lucide-react';
import applicationService from '../services/applicationService';
import deploymentService from '../services/deploymentService';
import incidentService from '../services/incidentService';
import StatusBadge from '../components/common/StatusBadge';
import EmptyState from '../components/common/EmptyState';
import ConfirmDialog from '../components/common/ConfirmDialog';
import { SkeletonCard, SkeletonTable } from '../components/common/LoadingSkeleton';
import ApplicationFormModal from '../components/applications/ApplicationFormModal';
import DeploymentFormModal from '../components/deployments/DeploymentFormModal';
import IncidentFormModal from '../components/incidents/IncidentFormModal';
import { extractApiError, formatDateTime, formatRelativeTime } from '../utils/formatters';

export default function ApplicationDetails() {
  const { id } = useParams();
  const navigate = useNavigate();

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  const [editOpen, setEditOpen] = useState(false);
  const [deployOpen, setDeployOpen] = useState(false);
  const [incidentOpen, setIncidentOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [busy, setBusy] = useState(false);

  const loadDetails = useCallback(async () => {
    try {
      const res = await applicationService.getApplicationById(id);
      setData(res.data);
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to load application details'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  const handleUpdateApp = async (payload) => {
    setBusy(true);
    try {
      await applicationService.updateApplication(id, payload);
      toast.success('Application updated');
      setEditOpen(false);
      loadDetails();
    } catch (error) {
      toast.error(extractApiError(error));
    } finally {
      setBusy(false);
    }
  };

  const handleDeleteApp = async () => {
    setBusy(true);
    try {
      await applicationService.deleteApplication(id);
      toast.success('Application deleted');
      navigate('/applications');
    } catch (error) {
      toast.error(extractApiError(error));
      setBusy(false);
    }
  };

  const handleCreateDeployment = async (payload) => {
    setBusy(true);
    try {
      await deploymentService.createDeployment(payload);
      toast.success('Simulated deployment created in Pending state');
      setDeployOpen(false);
      loadDetails();
    } catch (error) {
      toast.error(extractApiError(error));
    } finally {
      setBusy(false);
    }
  };

  const handleCreateIncident = async (payload) => {
    setBusy(true);
    try {
      await incidentService.createIncident(payload);
      toast.success('Incident reported');
      setIncidentOpen(false);
      loadDetails();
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
        <SkeletonTable rows={4} columns={4} />
      </div>
    );
  }

  if (!data?.application) {
    return (
      <EmptyState
        title="Application not found"
        description="This application may have been deleted or you do not have access to it."
        action={
          <Link
            to="/applications"
            className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
          >
            Back to Applications
          </Link>
        }
      />
    );
  }

  const { application, deployments, incidents, activities } = data;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div className="flex items-start gap-3">
          <Link
            to="/applications"
            className="mt-1 rounded-lg border border-slate-200 dark:border-slate-700 p-2 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 font-mono text-xs font-semibold text-slate-600 dark:text-slate-300">
                {application.identifier}
              </span>
              <StatusBadge value={application.environment} />
              <StatusBadge value={application.status} />
            </div>
            <h1 className="mt-2 text-2xl font-bold text-slate-900 dark:text-white">
              {application.name}
            </h1>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {application.description}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setDeployOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Deploy
          </button>
          <button
            type="button"
            onClick={() => setIncidentOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-700 dark:text-amber-300 hover:bg-amber-100"
          >
            <AlertTriangle className="h-3.5 w-3.5" />
            Report Incident
          </button>
          <button
            type="button"
            onClick={() => setEditOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 dark:border-slate-700 px-3 py-2 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <Pencil className="h-3.5 w-3.5" />
            Edit
          </button>
          <button
            type="button"
            onClick={() => setDeleteOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-red-200 dark:border-red-900/60 px-3 py-2 text-xs font-semibold text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-500/10"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Metadata Summary */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm text-sm">
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Owner / Team</p>
          <p className="mt-1 font-semibold text-slate-900 dark:text-white">{application.owner}</p>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Repository</p>
          <a
            href={application.repositoryUrl}
            target="_blank"
            rel="noreferrer"
            className="mt-1 inline-flex items-center gap-1 font-medium text-indigo-600 dark:text-indigo-400 hover:underline break-all"
          >
            Source Repo <ExternalLink className="h-3.5 w-3.5 shrink-0" />
          </a>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Technology Stack</p>
          <div className="mt-1.5 flex flex-wrap gap-1">
            {application.technologies?.map((tech) => (
              <span
                key={tech}
                className="rounded bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 text-xs font-medium text-indigo-700 dark:text-indigo-300"
              >
                {tech}
              </span>
            ))}
          </div>
        </div>
        <div>
          <p className="text-xs text-slate-500 dark:text-slate-400">Registered</p>
          <p className="mt-1 font-medium text-slate-700 dark:text-slate-300">
            {formatDateTime(application.createdAt)}
          </p>
        </div>
      </div>

      {/* Deployments & Incidents */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <Rocket className="h-4 w-4 text-indigo-500" />
              Deployments ({deployments.length})
            </h2>
            <Link to="/deployments" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              Manage all
            </Link>
          </div>
          {deployments.length === 0 ? (
            <EmptyState
              icon={Rocket}
              title="No deployments yet"
              description="Trigger a simulated deployment for this application."
            />
          ) : (
            <div className="space-y-3">
              {deployments.map((dep) => (
                <div
                  key={dep._id}
                  className="flex items-center justify-between rounded-lg border border-slate-200 dark:border-slate-800 p-3"
                >
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-semibold text-slate-900 dark:text-white">
                        {dep.version}
                      </span>
                      <StatusBadge value={dep.environment} />
                    </div>
                    <p className="mt-1 flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <GitBranch className="h-3 w-3" /> {dep.branch} &bull;{' '}
                      <span className="font-mono">{dep.commitId.slice(0, 8)}</span> &bull;{' '}
                      {formatRelativeTime(dep.createdAt)}
                    </p>
                  </div>
                  <StatusBadge value={dep.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
              <AlertTriangle className="h-4 w-4 text-amber-500" />
              Incidents ({incidents.length})
            </h2>
            <Link to="/incidents" className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline">
              Manage all
            </Link>
          </div>
          {incidents.length === 0 ? (
            <EmptyState
              icon={AlertTriangle}
              title="No incidents recorded"
              description="No production or staging incidents linked to this application."
            />
          ) : (
            <div className="space-y-3">
              {incidents.map((inc) => (
                <Link
                  key={inc._id}
                  to={`/incidents/${inc._id}`}
                  className="block rounded-lg border border-slate-200 dark:border-slate-800 p-3 hover:border-indigo-300 dark:hover:border-indigo-500/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono text-[11px] text-slate-400">{inc.incidentId}</span>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {inc.title}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                        Assigned to {inc.assignedTo} &bull; {formatRelativeTime(inc.createdAt)}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-1">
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

      {/* Activity History */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm">
        <h2 className="mb-4 flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-white">
          <Clock className="h-4 w-4 text-indigo-500" />
          Application Activity History
        </h2>
        {activities.length === 0 ? (
          <p className="text-xs text-slate-500">No activity recorded for this application.</p>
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

      <ApplicationFormModal
        isOpen={editOpen}
        onClose={() => setEditOpen(false)}
        onSubmit={handleUpdateApp}
        initialData={application}
        loading={busy}
      />
      <DeploymentFormModal
        isOpen={deployOpen}
        onClose={() => setDeployOpen(false)}
        onSubmit={handleCreateDeployment}
        applications={[application]}
        defaultApplicationId={application._id}
        loading={busy}
      />
      <IncidentFormModal
        isOpen={incidentOpen}
        onClose={() => setIncidentOpen(false)}
        onSubmit={handleCreateIncident}
        applications={[application]}
        deployments={deployments}
        defaultApplicationId={application._id}
        loading={busy}
      />
      <ConfirmDialog
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        onConfirm={handleDeleteApp}
        title="Delete Application"
        message={`Permanently delete "${application.name}" and all related deployments and incidents?`}
        confirmText="Delete Application"
        loading={busy}
      />
    </div>
  );
}
