import { useEffect, useState } from 'react';
import Modal from '../common/Modal';

export default function ResolveIncidentModal({ isOpen, onClose, onConfirm, incident, loading = false }) {
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen) {
      setNotes(incident?.resolutionNotes || '');
      setError('');
    }
  }, [isOpen, incident]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!notes.trim()) {
      setError('Resolution notes are required when resolving an incident.');
      return;
    }
    onConfirm(notes.trim());
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={`Resolve ${incident?.incidentId || 'Incident'}`}
      subtitle={incident?.title}
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
            Resolution Notes &amp; Root Cause Summary *
          </label>
          <textarea
            rows={4}
            value={notes}
            onChange={(e) => {
              setNotes(e.target.value);
              if (error) setError('');
            }}
            placeholder="Document root cause, mitigation applied, and verification steps..."
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
          />
          {error && <p className="mt-1 text-xs text-red-500">{error}</p>}
        </div>

        <div className="flex items-center justify-end gap-3">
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
            className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            {loading ? 'Resolving...' : 'Mark as Resolved'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
