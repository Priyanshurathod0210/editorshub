"use client";

import { useActionState, useEffect, useRef, type ReactNode } from "react";
import { useFormStatus } from "react-dom";

export type ActionResult = { error?: string; ok?: string } | null;
type Action = (prev: ActionResult, formData: FormData) => Promise<ActionResult>;

/** Form bound to a server action, with pending state and inline result. */
export function ActionForm({
  action,
  children,
  className,
  resetOnSuccess,
  confirm,
}: {
  action: Action;
  children: ReactNode;
  className?: string;
  resetOnSuccess?: boolean;
  confirm?: string;
}) {
  const [state, formAction] = useActionState(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => {
    if (state?.ok && resetOnSuccess) ref.current?.reset();
  }, [state, resetOnSuccess]);
  return (
    <form
      ref={ref}
      action={formAction}
      className={className}
      onSubmit={(e) => {
        if (confirm && !window.confirm(confirm)) e.preventDefault();
      }}
    >
      {children}
      {state?.error && (
        <p role="alert" className="note note-error action-note">
          {state.error}
        </p>
      )}
      {state?.ok && (
        <p role="status" className="note note-success action-note">
          {state.ok}
        </p>
      )}
    </form>
  );
}

export function Submit({ children, variant = "primary", className = "", pendingLabel }: { children: ReactNode; variant?: "primary" | "secondary" | "danger" | "quiet"; className?: string; pendingLabel?: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" disabled={pending} className={`${variant === "quiet" ? "qbtn" : `btn btn-${variant}`} ${className}`}>
      {pending ? (pendingLabel ?? "Working…") : children}
    </button>
  );
}
