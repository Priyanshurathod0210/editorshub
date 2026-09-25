/** Working name "Dailies" (film term for each day's footage under review). See DECISIONS.md D-01. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-[17px] font-semibold tracking-[-0.4px] ${className}`}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        <rect x="1" y="4" width="18" height="12" rx="2" fill="currentColor" />
        <rect x="3" y="6" width="2" height="2" fill="#fff" />
        <rect x="3" y="12" width="2" height="2" fill="#fff" />
        <rect x="15" y="6" width="2" height="2" fill="#fff" />
        <rect x="15" y="12" width="2" height="2" fill="#fff" />
        <path d="M8.5 7.5v5l4-2.5z" fill="#fff" />
      </svg>
      Dailies
    </span>
  );
}
