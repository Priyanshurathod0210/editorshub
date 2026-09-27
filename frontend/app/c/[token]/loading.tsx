export default function Loading() {
  return (
    <div className="animate-pulse" aria-busy="true" aria-label="Loading">
      <div className="h-9 w-48 rounded-[8px] bg-surface-strong" />
      <div className="mt-8 h-40 rounded-[12px] bg-surface-strong" />
      <div className="mt-6 h-56 rounded-[12px] bg-surface-strong" />
    </div>
  );
}
