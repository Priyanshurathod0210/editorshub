/** Skeleton while a dashboard screen streams in. */
export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-8 w-56 rounded-[8px] bg-surface-strong" />
      <div className="mt-3 h-4 w-80 rounded-[6px] bg-surface-strong" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => (
          <div key={i} className="h-28 rounded-[12px] bg-surface-strong" />
        ))}
      </div>
      <div className="mt-6 h-64 rounded-[12px] bg-surface-strong" />
    </div>
  );
}
