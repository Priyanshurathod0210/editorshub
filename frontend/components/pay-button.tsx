"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

function loadCheckout(): Promise<void> {
  if (window.Razorpay) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement("script");
    s.src = "https://checkout.razorpay.com/v1/checkout.js";
    s.onload = () => resolve();
    s.onerror = () => reject(new Error("Couldn't load Razorpay. Check your connection."));
    document.body.appendChild(s);
  });
}

/**
 * Razorpay Standard Checkout. The browser only relays Razorpay's response to
 * our /verify endpoint; unlocking happens server-side after signature and
 * amount checks.
 */
export function PayButton({ label, orderEndpoint, verifyEndpoint, simulateEndpoint, body }: { label: string; orderEndpoint: string; verifyEndpoint: string; simulateEndpoint?: string; body: Record<string, string> }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [canSimulate, setCanSimulate] = useState(false);
  const router = useRouter();

  async function pay() {
    setBusy(true);
    setErr(null);
    try {
      const res = await fetch(orderEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
      const o = await res.json();
      if (!res.ok) {
        if (o.simulator) setCanSimulate(true);
        throw new Error(o.error ?? "Couldn't start payment.");
      }
      await loadCheckout();
      const rzp = new window.Razorpay!({
        key: o.keyId,
        order_id: o.orderId,
        amount: o.amount,
        currency: o.currency,
        name: o.name,
        description: o.description,
        prefill: o.prefill,
        // Razorpay can't read CSS variables, so this is the one literal colour in
        // the app: the Night ground (--color-canvas). The checkout sheet is light,
        // so it gives a near-black header and buttons that match the portal.
        theme: { color: "#0b0b0c" },
        handler: async (r: Record<string, string>) => {
          const v = await fetch(verifyEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...body, ...r }) });
          const j = await v.json();
          if (!v.ok) setErr(j.error ?? "Payment couldn't be verified.");
          router.refresh();
          setBusy(false);
        },
        modal: { ondismiss: () => setBusy(false) },
      });
      rzp.on("payment.failed", () => setErr("The payment didn't go through. You haven't been charged. Try again or use another method."));
      rzp.open();
    } catch (e) {
      setErr((e as Error).message);
      setBusy(false);
    }
  }

  async function simulate() {
    if (!simulateEndpoint) return;
    setBusy(true);
    const r = await fetch(simulateEndpoint, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const j = await r.json();
    if (!r.ok) setErr(j.error);
    router.refresh();
    setBusy(false);
  }

  return (
    <div className="pay">
      <button type="button" onClick={pay} disabled={busy} className="btn btn-primary">
        {busy ? "Opening checkout…" : label}
      </button>
      {err && (
        <p role="alert" className="note note-error pay-err">
          {err}
        </p>
      )}
      {canSimulate && simulateEndpoint && (
        <button type="button" onClick={simulate} disabled={busy} className="btn btn-secondary pay-sim">
          Simulate payment (development only)
        </button>
      )}
    </div>
  );
}
