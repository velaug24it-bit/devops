import { useCallback, useEffect, useState } from 'react';
import toast from 'react-hot-toast';
import { Clock, Search } from 'lucide-react';
import analyticsService from '../services/analyticsService';
import useDebounce from '../hooks/useDebounce';
import EmptyState from '../components/common/EmptyState';
import Pagination from '../components/common/Pagination';
import { SkeletonTable } from '../components/common/LoadingSkeleton';
import { extractApiError, formatDateTime } from '../utils/formatters';

const RESOURCE_TYPES = ['Auth', 'Application', 'Deployment', 'Incident'];

export default function Activities() {
  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [resourceType, setResourceType] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [page, setPage] = useState(1);

  const [activities, setActivities] = useState([]);
  const [pagination, setPagination] = useState(null);
  const [loading, setLoading] = useState(true);

  const fetchActivities = useCallback(async () => {
    setLoading(true);
    try {
      const res = await analyticsService.getActivities({
        search: debouncedSearch || undefined,
        resourceType: resourceType || undefined,
        startDate: startDate || undefined,
        endDate: endDate || undefined,
        page,
        limit: 15,
      });
      setActivities(res.data || []);
      setPagination(res.pagination);
    } catch (error) {
      toast.error(extractApiError(error, 'Failed to load activity log'));
    } finally {
      setLoading(false);
    }
  }, [debouncedSearch, resourceType, startDate, endDate, page]);

  useEffect(() => {
    fetchActivities();
  }, [fetchActivities]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Activity Audit Log
        </h1>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Chronological record of authentication, application, deployment, and incident events.
        </p>
      </div>

      {/* Filters */}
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
            placeholder="Search event description or action..."
            className="w-full rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 py-2 pl-9 pr-3 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>

        <select
          value={resourceType}
          onChange={(e) => {
            setResourceType(e.target.value);
            setPage(1);
          }}
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        >
          <option value="">All Resource Types</option>
          {RESOURCE_TYPES.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>

        <input
          type="date"
          value={startDate}
          onChange={(e) => {
            setStartDate(e.target.value);
            setPage(1);
          }}
          aria-label="Start date"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />

        <input
          type="date"
          value={endDate}
          onChange={(e) => {
            setEndDate(e.target.value);
            setPage(1);
          }}
          aria-label="End date"
          className="rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
        />
      </div>

      {loading ? (
        <SkeletonTable rows={8} columns={4} />
      ) : activities.length === 0 ? (
        <EmptyState
          icon={Clock}
          title="No activities match your filters"
          description="Try clearing date or resource filters to see all platform events."
        />
      ) : (
        <>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 shadow-sm">
            <ol className="relative border-l border-slate-200 dark:border-slate-800 ml-3 space-y-6">
              {activities.map((item) => (
                <li key={item._id} className="ml-6">
                  <span className="absolute -left-2 mt-1.5 h-4 w-4 rounded-full border-4 border-white dark:border-slate-900 bg-indigo-600" />
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md bg-indigo-50 dark:bg-indigo-500/10 px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-indigo-700 dark:text-indigo-300">
                        {item.action.replaceAll('_', ' ')}
                      </span>
                      <span className="rounded-md bg-slate-100 dark:bg-slate-800 px-2 py-0.5 text-[11px] font-medium text-slate-600 dark:text-slate-300">
                        {item.resourceType}
                      </span>
                    </div>
                    <span className="text-xs text-slate-400">{formatDateTime(item.createdAt)}</span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-700 dark:text-slate-200">
                    {item.description}
                  </p>
                  {item.user?.name && (
                    <p className="mt-0.5 text-xs text-slate-400">Actor: {item.user.name}</p>
                  )}
                </li>
              ))}
            </ol>
          </div>

          <Pagination pagination={pagination} onPageChange={setPage} />
        </>
      )}
    </div>
  );
}
