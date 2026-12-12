export function SkeletonCard() {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm animate-pulse">
      <div className="flex items-center justify-between">
        <div className="h-3.5 w-28 rounded bg-slate-200 dark:bg-slate-800" />
        <div className="h-9 w-9 rounded-lg bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="mt-4 h-7 w-20 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-2 h-3 w-36 rounded bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}

export function SkeletonTable({ rows = 5, columns = 5 }) {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm animate-pulse">
      <div className="border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 px-5 py-3.5">
        <div className="h-4 w-48 rounded bg-slate-200 dark:bg-slate-800" />
      </div>
      <div className="divide-y divide-slate-200 dark:divide-slate-800">
        {Array.from({ length: rows }).map((_, rowIdx) => (
          <div key={rowIdx} className="grid gap-4 px-5 py-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}>
            {Array.from({ length: columns }).map((__, colIdx) => (
              <div key={colIdx} className="h-4 rounded bg-slate-200 dark:bg-slate-800" />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function SkeletonChart() {
  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-sm animate-pulse">
      <div className="h-4 w-44 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-1 h-3 w-64 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-6 h-56 w-full rounded-lg bg-slate-100 dark:bg-slate-800/60" />
    </div>
  );
}
