import { useEffect, useState } from 'react';
import { Info } from 'lucide-react';
import Modal from '../common/Modal';
import { ENVIRONMENTS } from '../../utils/formatters';

export default function DeploymentFormModal({
  isOpen,
  onClose,
  onSubmit,
  applications = [],
  defaultApplicationId = '',
  loading = false,
}) {
  const [form, setForm] = useState({
    application: '',
    version: '',
    environment: 'Staging',
    branch: 'main',
    commitId: '',
    notes: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      const initialAppId = defaultApplicationId || applications[0]?._id || '';
      const matchedApp = applications.find((a) => a._id === initialAppId);
      setForm({
        application: initialAppId,
        version: '',
        environment: matchedApp?.environment || 'Staging',
        branch: 'main',
        commitId: '',
        notes: '',
      });
      setErrors({});
    }
  }, [isOpen, applications, defaultApplicationId]);

  const validate = () => {
    const nextErrors = {};
    if (!form.application) nextErrors.application = 'Select an application.';
    if (!form.version.trim()) nextErrors.version = 'Version number is required (e.g. v1.4.0).';
    if (!form.branch.trim()) nextErrors.branch = 'Branch name is required.';
    if (!form.commitId.trim() || form.commitId.trim().length < 4) {
      nextErrors.commitId = 'Commit ID must be at least 4 characters.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      application: form.application,
      version: form.version.trim(),
      environment: form.environment,
      branch: form.branch.trim(),
      commitId: form.commitId.trim(),
      notes: form.notes.trim(),
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Create Simulated Deployment"
      subtitle="Deployments start in Pending state so you can simulate execution step-by-step."
    >
      <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-indigo-200 dark:border-indigo-900/60 bg-indigo-50/70 dark:bg-indigo-950/40 p-3 text-xs text-indigo-700 dark:text-indigo-300">
        <Info className="h-4 w-4 shrink-0 mt-0.5" />
        <p>
          <strong>Simulated Workflow:</strong> Created deployments enter <strong>Pending</strong>{' '}
          status. Start the run to move to <strong>Running</strong>, then mark{' '}
          <strong>Successful</strong> or <strong>Failed</strong>.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Application *
          </label>
          <select
            value={form.application}
            onChange={(e) => setForm({ ...form, application: e.target.value })}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          >
            <option value="">Select application...</option>
            {applications.map((app) => (
              <option key={app._id} value={app._id}>
                {app.name} ({app.identifier})
              </option>
            ))}
          </select>
          {errors.application && <p className="mt-1 text-xs text-red-500">{errors.application}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Version Number *
            </label>
            <input
              type="text"
              value={form.version}
              onChange={(e) => setForm({ ...form, version: e.target.value })}
              placeholder="e.g. v2.1.0"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            {errors.version && <p className="mt-1 text-xs text-red-500">{errors.version}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Environment *
            </label>
            <select
              value={form.environment}
              onChange={(e) => setForm({ ...form, environment: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {ENVIRONMENTS.map((env) => (
                <option key={env} value={env}>
                  {env}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Branch Name *
            </label>
            <input
              type="text"
              value={form.branch}
              onChange={(e) => setForm({ ...form, branch: e.target.value })}
              placeholder="e.g. main"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            {errors.branch && <p className="mt-1 text-xs text-red-500">{errors.branch}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Commit ID *
            </label>
            <input
              type="text"
              value={form.commitId}
              onChange={(e) => setForm({ ...form, commitId: e.target.value })}
              placeholder="e.g. 9f3c2a1b"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm font-mono focus:border-indigo-500 focus:outline-none"
            />
            {errors.commitId && <p className="mt-1 text-xs text-red-500">{errors.commitId}</p>}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Deployment Notes
          </label>
          <textarea
            rows={3}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Release summary, migration notes, or rollout checks..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-300 dark:border-slate-700 px-4 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={loading}
            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? 'Creating...' : 'Create Pending Deployment'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
