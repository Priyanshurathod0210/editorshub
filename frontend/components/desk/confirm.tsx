"use client";

/**
 * A destructive action that asks first, in place: the quiet button turns into
 * the question and two answers, and Escape or "Keep" backs out. No browser
 * dialog, nothing that jumps the page.
 */
import { useActionState, useEffect, useRef, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import type { ActionResult } from "@/components/action-form";
import { Icon } from "@/components/icons/icon";
import type { GlyphName } from "@/components/icons/glyphs";

function Yes({ children }: { children: ReactNode }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-danger" disabled={pending} autoFocus>
      {pending ? "Working…" : children}
    </button>
  );
}

export function Confirm({
  action,
  label,
  question,
  yes,
  icon = "trash",
}: {
  action: (prev: ActionResult, fd: FormData) => Promise<ActionResult>;
  label: ReactNode;
  question: ReactNode;
  yes: ReactNode;
  icon?: GlyphName;
}) {
  const [asking, setAsking] = useState(false);
  const [state, formAction] = useActionState(async (p: ActionResult, fd: FormData) => {
    const r = await action(p, fd);
    setAsking(false);
    return r;
  }, null);
  const trigger = useRef<HTMLButtonElement>(null);
  const back = () => {
    setAsking(false);
    requestAnimationFrame(() => trigger.current?.focus());
  };

  useEffect(() => {
    if (!asking) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && back();
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [asking]);

  return (
    <form action={formAction} className="confirm">
      {asking ? (
        <>
          <span className="confirm-q" role="status">
            {question}
          </span>
          <Yes>{yes}</Yes>
          <button type="button" className="qbtn" onClick={back}>
            Keep
          </button>
        </>
      ) : (
        <button ref={trigger} type="button" className="qbtn is-danger" onClick={() => setAsking(true)}>
          <Icon name={icon} size={15} /> {label}
        </button>
      )}
      {!asking && state?.error && (
        <span role="alert" className="said is-error !mt-0">
          {state.error}
        </span>
      )}
      {!asking && state?.ok && (
        <span role="status" className="said !mt-0">
          {state.ok}
        </span>
      )}
    </form>
  );
}
