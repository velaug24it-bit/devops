import { useEffect, useState } from 'react';
import Modal from '../common/Modal';
import { INCIDENT_SEVERITIES } from '../../utils/formatters';

export default function IncidentFormModal({
  isOpen,
  onClose,
  onSubmit,
  applications = [],
  deployments = [],
  initialData = null,
  defaultApplicationId = '',
  loading = false,
}) {
  const [form, setForm] = useState({
    title: '',
    description: '',
    application: '',
    deployment: '',
    severity: 'Medium',
    assignedTo: '',
  });
  const [errors, setErrors] = useState({});

  useEffect(() => {
    if (isOpen) {
      if (initialData) {
        setForm({
          title: initialData.title || '',
          description: initialData.description || '',
          application: initialData.application?._id || initialData.application || '',
          deployment: initialData.deployment?._id || initialData.deployment || '',
          severity: initialData.severity || 'Medium',
          assignedTo: initialData.assignedTo === 'Unassigned' ? '' : initialData.assignedTo || '',
        });
      } else {
        setForm({
          title: '',
          description: '',
          application: defaultApplicationId || applications[0]?._id || '',
          deployment: '',
          severity: 'Medium',
          assignedTo: '',
        });
      }
      setErrors({});
    }
  }, [isOpen, initialData, applications, defaultApplicationId]);

  const filteredDeployments = deployments.filter((dep) => {
    const depAppId = dep.application?._id || dep.application;
    return depAppId === form.application;
  });

  const validate = () => {
    const nextErrors = {};
    if (!form.title.trim() || form.title.trim().length < 3) {
      nextErrors.title = 'Incident title must be at least 3 characters.';
    }
    if (!form.description.trim()) {
      nextErrors.description = 'Description is required.';
    }
    if (!form.application) {
      nextErrors.application = 'Select a related application.';
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!validate()) return;
    onSubmit({
      title: form.title.trim(),
      description: form.description.trim(),
      application: form.application,
      deployment: form.deployment || null,
      severity: form.severity,
      assignedTo: form.assignedTo.trim() || 'Unassigned',
    });
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={initialData ? 'Update Incident' : 'Report Production Incident'}
      subtitle="Link the affected application, optional deployment, and severity."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Incident Title *
          </label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g. Elevated 500 error rate on checkout endpoint"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          {errors.title && <p className="mt-1 text-xs text-red-500">{errors.title}</p>}
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Related Application *
            </label>
            <select
              value={form.application}
              disabled={Boolean(initialData)}
              onChange={(e) => setForm({ ...form, application: e.target.value, deployment: '' })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none disabled:opacity-60"
            >
              <option value="">Select application...</option>
              {applications.map((app) => (
                <option key={app._id} value={app._id}>
                  {app.name}
                </option>
              ))}
            </select>
            {errors.application && <p className="mt-1 text-xs text-red-500">{errors.application}</p>}
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Related Deployment (optional)
            </label>
            <select
              value={form.deployment}
              onChange={(e) => setForm({ ...form, deployment: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              <option value="">None / Not deployment-specific</option>
              {filteredDeployments.map((dep) => (
                <option key={dep._id} value={dep._id}>
                  {dep.version} ({dep.environment} — {dep.status})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Severity *
            </label>
            <select
              value={form.severity}
              onChange={(e) => setForm({ ...form, severity: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            >
              {INCIDENT_SEVERITIES.map((sev) => (
                <option key={sev} value={sev}>
                  {sev}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
              Assigned To
            </label>
            <input
              type="text"
              value={form.assignedTo}
              onChange={(e) => setForm({ ...form, assignedTo: e.target.value })}
              placeholder="e.g. On-call SRE / Priya Nair"
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Incident Description *
          </label>
          <textarea
            rows={4}
            value={form.description}
            onChange={(e) => setForm({ ...form, description: e.target.value })}
            placeholder="Describe observed symptoms, affected endpoints, logs, and customer impact..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          {errors.description && <p className="mt-1 text-xs text-red-500">{errors.description}</p>}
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
            {loading ? 'Saving...' : initialData ? 'Save Updates' : 'Report Incident'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
