/**
 * The DESIGN.md signature: a laptop + phone composite showing the real
 * product surfaces (editor's review desk and the client's phone view),
 * drawn in HTML so it stays crisp and in sync with the product.
 */
export function DeviceMockup() {
  return (
    <div className="relative mx-auto w-full max-w-[1000px]" aria-hidden="true">
      {/* Laptop (hidden on phones: DESIGN.md collapses the composite to the phone alone) */}
      <div className="hidden rounded-[16px] border border-hairline-strong bg-white p-2 shadow-[0_30px_80px_-30px_rgba(0,0,0,0.35)] sm:block">
        <div className="overflow-hidden rounded-[10px] border border-hairline bg-canvas-soft">
          <div className="flex h-8 items-center gap-1.5 border-b border-hairline bg-white px-3">
            <span className="h-2.5 w-2.5 rounded-full bg-[#ff5f57]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#febc2e]" />
            <span className="h-2.5 w-2.5 rounded-full bg-[#28c840]" />
            <span className="ml-3 rounded-[6px] bg-canvas-soft px-3 py-0.5 font-mono text-[10px] text-body">review link · private</span>
          </div>
          <div className="grid grid-cols-[1fr_210px] gap-3 p-3 text-left">
            <div>
              <div className="relative aspect-video overflow-hidden rounded-[8px] bg-[linear-gradient(135deg,#1d2b34,#c78a4a_70%,#f2c98a)]">
                <span className="absolute inset-0 grid place-items-center text-[44px] font-bold tracking-tight text-white/25">PREVIEW</span>
                <span className="absolute left-[38%] top-[22%] text-[9px] font-semibold tracking-wider text-white/60">ACME FILMS · PREVIEW · NOT FOR DISTRIBUTION</span>
                <span className="absolute bottom-2 right-2 rounded bg-black/40 px-1.5 py-0.5 font-mono text-[9px] text-white">00:00:42:11</span>
              </div>
              <div className="relative mt-2 h-3 rounded-[4px] bg-surface-strong">
                <div className="absolute inset-y-0 left-0 w-[46%] rounded-[4px] bg-hairline-strong" />
                {[18, 46, 71].map((l) => (
                  <span key={l} className="absolute top-1/2 h-2.5 w-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-preview" style={{ left: `${l}%` }} />
                ))}
              </div>
              <div className="mt-3 flex items-center justify-between">
                <div>
                  <p className="text-[12px] font-semibold">Launch film, 60s</p>
                  <p className="text-[10px] text-body">Version 3 · ₹45,000</p>
                </div>
                <div className="flex gap-1.5">
                  <span className="rounded-[6px] border border-hairline-strong bg-white px-2 py-1 text-[10px] font-medium">Request changes</span>
                  <span className="rounded-[6px] bg-black px-2 py-1 text-[10px] font-medium text-white">Approve v3</span>
                </div>
              </div>
            </div>
            <div className="rounded-[8px] border border-hairline-strong bg-white p-2">
              <p className="text-[10px] font-semibold">Notes (3)</p>
              {[
                ["00:08:02", "Hold the wide a beat longer before the cut."],
                ["00:21:14", "Can the logo sting land on the downbeat?"],
                ["00:34:09", "Love this transition."],
              ].map(([t, n]) => (
                <div key={t} className="mt-2 rounded-[6px] bg-canvas-soft p-1.5">
                  <p className="flex justify-between text-[9px] font-semibold">
                    Client <span className="rounded bg-surface-strong px-1 font-mono font-normal">{t}</span>
                  </p>
                  <p className="mt-0.5 text-[9px] leading-snug text-ink">{n}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
      <div className="mx-auto hidden h-3 w-[70%] rounded-b-[14px] bg-gradient-to-b from-[#d9dade] to-[#bfc1c6] sm:block" />

      {/* Phone */}
      <div className="mx-auto w-[240px] rounded-[30px] border border-hairline-strong bg-white p-1.5 shadow-[0_30px_60px_-20px_rgba(0,0,0,0.4)] sm:absolute sm:-bottom-6 sm:-right-2 sm:mx-0 sm:w-[190px] md:-right-10">
        <div className="overflow-hidden rounded-[24px] bg-canvas-soft">
          <div className="mx-auto mt-1.5 h-4 w-16 rounded-full bg-black" />
          <div className="p-3 text-left">
            <p className="text-[11px] font-semibold">Hi Riya</p>
            <p className="text-[9px] text-body">1 invoice to pay</p>
            <div className="mt-2 rounded-[10px] bg-surface-dark p-2.5 text-white">
              <p className="font-mono text-[8px] text-on-dark-soft">INV-0042</p>
              <p className="text-[15px] font-semibold">₹45,000</p>
              <p className="mt-1.5 rounded-[6px] bg-white py-1 text-center text-[9px] font-medium text-ink">Pay with UPI</p>
            </div>
            {[
              ["Reel cutdown A", "Ready to download", "text-success"],
              ["Reel cutdown B", "Ready for review", "text-preview"],
            ].map(([t, s, c]) => (
              <div key={t} className="mt-2 rounded-[8px] border border-hairline-strong bg-white p-2">
                <p className="text-[10px] font-medium">{t}</p>
                <p className={`text-[8px] font-semibold uppercase tracking-wider ${c}`}>● {s}</p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
