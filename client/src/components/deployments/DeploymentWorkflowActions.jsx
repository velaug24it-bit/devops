import { CheckCircle2, Play, RotateCcw, Trash2, XCircle } from 'lucide-react';

export default function DeploymentWorkflowActions({
  deployment,
  onTransition,
  onDelete,
  busyId = null,
}) {
  const isBusy = busyId === deployment._id;

  return (
    <div className="flex flex-wrap items-center justify-end gap-1.5">
      {deployment.status === 'Pending' && (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onTransition(deployment, 'Running')}
          className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50"
        >
          <Play className="h-3.5 w-3.5" />
          Start
        </button>
      )}

      {deployment.status === 'Running' && (
        <>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onTransition(deployment, 'Successful')}
            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <CheckCircle2 className="h-3.5 w-3.5" />
            Success
          </button>
          <button
            type="button"
            disabled={isBusy}
            onClick={() => onTransition(deployment, 'Failed')}
            className="inline-flex items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-red-700 disabled:opacity-50"
          >
            <XCircle className="h-3.5 w-3.5" />
            Fail
          </button>
        </>
      )}

      {(deployment.status === 'Successful' || deployment.status === 'Failed') && (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onTransition(deployment, 'Rolled Back')}
          className="inline-flex items-center gap-1 rounded-lg border border-orange-300 dark:border-orange-700/60 bg-orange-50 dark:bg-orange-500/10 px-2.5 py-1.5 text-xs font-medium text-orange-700 dark:text-orange-400 hover:bg-orange-100 dark:hover:bg-orange-500/20 disabled:opacity-50"
        >
          <RotateCcw className="h-3.5 w-3.5" />
          Rollback
        </button>
      )}

      {deployment.status !== 'Running' && (
        <button
          type="button"
          disabled={isBusy}
          onClick={() => onDelete(deployment)}
          title="Delete deployment record"
          className="inline-flex items-center rounded-lg border border-slate-200 dark:border-slate-700 p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-500/10 dark:hover:text-red-400 disabled:opacity-50"
        >
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      )}
    </div>
  );
}
