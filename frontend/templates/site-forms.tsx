"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Unstyled-by-default public forms. Each template styles the .cf-* hooks
 * in its own stylesheet so the forms belong to that design.
 */
export function ContactForm({ editorId, submitLabel = "Send", budgetOptions = ["Under ₹25k", "₹25k to ₹1L", "₹1L to ₹5L", "₹5L+"] }: { editorId: string; submitLabel?: string; budgetOptions?: string[] }) {
  const [state, setState] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [err, setErr] = useState("");
  const done = useRef<HTMLParagraphElement>(null);
  // The form is gone once it's sent, so focus moves to the thanks rather than dropping to the page.
  // It's text, not a control, so it takes no focus ring in any template.
  useEffect(() => {
    if (state === "sent") done.current?.focus();
  }, [state]);
  return state === "sent" ? (
    <p className="cf-done" role="status" tabIndex={-1} ref={done} style={{ outline: "none" }}>
      Thanks. Your message is on its way.
    </p>
  ) : (
    <form
      className="cf"
      onSubmit={async (e) => {
        e.preventDefault();
        if (state === "sending") return;
        setState("sending");
        const fd = new FormData(e.currentTarget);
        // A dropped connection ends in the error too, or the form would sit at "Sending…" for good.
        const res = await fetch("/api/contact", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ editorId, ...Object.fromEntries(fd) }),
        }).catch(() => null);
        const j = res ? await res.json().catch(() => ({})) : {};
        if (res?.ok) setState("sent");
        else {
          setErr(j.error ?? "Something went wrong.");
          setState("error");
        }
      }}
    >
      <label className="cf-field">
        <span>Name</span>
        <input className="cf-input" name="name" required maxLength={100} autoComplete="name" />
      </label>
      <label className="cf-field">
        <span>Email</span>
        <input className="cf-input" name="email" type="email" required autoComplete="email" />
      </label>
      <label className="cf-field">
        <span>Budget</span>
        <select className="cf-input" name="budget" defaultValue="">
          <option value="">Not sure yet</option>
          {budgetOptions.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </label>
      <label className="cf-field cf-wide">
        <span>The project</span>
        <textarea className="cf-input" name="message" required minLength={5} rows={4} />
      </label>
      <input name="website" tabIndex={-1} autoComplete="off" className="cf-hp" aria-hidden="true" />
      {/* aria-disabled, not disabled: a disabled button loses focus, and keyboard users with it. */}
      <button className="cf-submit" aria-disabled={state === "sending" || undefined}>
        {state === "sending" ? "Sending…" : submitLabel}
      </button>
      {state === "error" && (
        <p className="cf-error" role="alert">
          {err}
        </p>
      )}
    </form>
  );
}

declare global {
  interface Window {
    Razorpay?: new (opts: Record<string, unknown>) => { open: () => void; on: (e: string, cb: (r: unknown) => void) => void };
  }
}

export function BuyButton({ productId, label }: { productId: string; label: string }) {
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [sim, setSim] = useState<string | null>(null);

  async function verify(payload: Record<string, unknown>) {
    const v = await fetch("/api/shop/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
    const j = await v.json();
    if (!v.ok) setMsg(j.error ?? "Payment couldn't be verified.");
    else {
      setLink(j.downloadUrl);
      setMsg("Paid. We've also emailed you the link.");
    }
    setBusy(false);
  }

  async function buy() {
    setBusy(true);
    setMsg(null);
    const res = await fetch("/api/shop/order", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ productId, email }) });
    const o = await res.json();
    if (!res.ok) {
      setMsg(o.error);
      if (o.simulator && o.orderId) setSim(o.orderId);
      setBusy(false);
      return;
    }
    if (!window.Razorpay) {
      await new Promise<void>((resolve, reject) => {
        const s = document.createElement("script");
        s.src = "https://checkout.razorpay.com/v1/checkout.js";
        s.onload = () => resolve();
        s.onerror = () => reject();
        document.body.appendChild(s);
      }).catch(() => setMsg("Couldn't load checkout."));
    }
    const rzp = new window.Razorpay!({
      key: o.keyId, order_id: o.orderId, amount: o.amount, currency: o.currency, name: o.name, description: o.description, prefill: o.prefill,
      handler: (r: Record<string, string>) => verify({ internalOrderId: o.internalOrderId, ...r }),
      modal: { ondismiss: () => setBusy(false) },
    });
    rzp.open();
  }

  if (link) {
    return (
      <div className="buy">
        <a className="cf-submit" href={link}>
          Download now
        </a>
        <p className="buy-msg">{msg}</p>
      </div>
    );
  }
  return (
    <div className="buy">
      <input className="cf-input" type="email" placeholder="Your email" value={email} onChange={(e) => setEmail(e.target.value)} />
      <button className="cf-submit" disabled={busy || !/.+@.+\..+/.test(email)} onClick={buy}>
        {busy ? "Opening checkout…" : label}
      </button>
      {msg && <p className="buy-msg">{msg}</p>}
      {sim && (
        <button className="cf-submit" onClick={() => verify({ internalOrderId: sim, simulate: true })}>
          Simulate payment (dev)
        </button>
      )}
    </div>
  );
}
