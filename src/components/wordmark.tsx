/** Working name "Relay": the handoff from editor to client. See docs/DECISIONS.md D-01. */
export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 text-[17px] font-semibold tracking-[-0.4px] ${className}`}>
      <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
        {/* a frame handing its cut on */}
        <rect x="1" y="3" width="13" height="14" rx="3" fill="currentColor" />
        <path d="M6 7v6l5-3z" fill="#fff" />
        <path d="M14.5 10H19M16.8 7.6 19.2 10l-2.4 2.4" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      Relay
    </span>
  );
}
