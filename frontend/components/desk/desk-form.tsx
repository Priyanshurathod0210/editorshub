"use client";

/**
 * A form for editing something in place. Its fields read as text until you
 * touch them, and there is no Save button standing on the page: when the form
 * holds changes, a bar of liquid glass rises from the bottom of the window
 * with Discard and Save (and Cmd/Ctrl+S saves). After a save, what was saved
 * becomes the new baseline, so the bar goes away.
 *
 * The bar is portalled to <body>: the page's entrance animation moves and
 * fades its children, and glass under a faded or transformed ancestor stops
 * refracting the page.
 *
 * The action is called from onSubmit rather than passed as the form's
 * `action`: React resets a form after every action it runs that way, which
 * would throw away what you typed when the save comes back with an error.
 */
import { useCallback, useEffect, useId, useRef, useState, useSyncExternalStore, useTransition, type FormEvent, type ReactNode } from "react";
import { createPortal } from "react-dom";
import type { ActionResult } from "@/components/action-form";
import { Glass } from "@/components/glass/glass";
import { Icon } from "@/components/icons/icon";

type Action = (prev: ActionResult, fd: FormData) => Promise<ActionResult>;

function snapshot(form: HTMLFormElement) {
  const fd = new FormData(form);
  return JSON.stringify([...fd.entries()].map(([k, v]) => [k, typeof v === "string" ? v : v.name]));
}

const noop = () => () => {};

function SaveButton({ form, pending }: { form: string; pending: boolean }) {
  return (
    <button type="submit" form={form} className="btn btn-primary" disabled={pending}>
      {pending ? "Saving…" : "Save"}
    </button>
  );
}

export function DeskForm({ action, className = "", label = "Unsaved changes", children }: { action: Action; className?: string; label?: string; children: ReactNode }) {
  const id = useId();
  const ref = useRef<HTMLFormElement>(null);
  const base = useRef("");
  const [dirty, setDirty] = useState(false);
  const [saved, setSaved] = useState(false);
  const mounted = useSyncExternalStore(noop, () => true, () => false);
  const [state, setState] = useState<ActionResult>(null);
  const [pending, start] = useTransition();
  const submit = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    const sent = snapshot(form);
    start(async () => {
      const r = await action(state, fd);
      setState(r);
      if (!r?.error) {
        base.current = sent;
        setSaved(true);
        if (ref.current) setDirty(snapshot(ref.current) !== sent);
      }
    });
  };

  const check = useCallback(() => {
    if (ref.current) setDirty(snapshot(ref.current) !== base.current);
  }, []);

  useEffect(() => {
    if (ref.current) base.current = snapshot(ref.current);
  }, []);

  useEffect(() => {
    if (!saved) return;
    const t = window.setTimeout(() => setSaved(false), 1800);
    return () => clearTimeout(t);
  }, [saved]);

  useEffect(() => {
    if (!dirty) return;
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        ref.current?.requestSubmit();
      }
    };
    const onLeave = (e: BeforeUnloadEvent) => e.preventDefault();
    document.addEventListener("keydown", onKey);
    window.addEventListener("beforeunload", onLeave);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("beforeunload", onLeave);
    };
  }, [dirty]);

  const show = dirty || pending || saved;

  return (
    <form ref={ref} id={id} onSubmit={submit} className={className} onInput={check} onChange={check} onReset={() => requestAnimationFrame(check)}>
      {children}
      {mounted &&
        createPortal(
          <div className="savebar-dock" data-off={show ? undefined : ""} role="region" aria-label="Save changes">
            <div className="savebar-shade" aria-hidden="true" />
            <Glass className="savebar" radius="pill" bezel={14} strength={16}>
              {saved && !dirty ? (
                <span className="savebar-t" role="status">
                  <Icon name="check" size={14} weight={2.4} className="mr-2 inline text-success" />
                  Saved
                </span>
              ) : (
                <>
                  <span className="savebar-t">
                    <i aria-hidden="true" />
                    {label}
                  </span>
                  {state?.error && (
                    <span className="savebar-note" role="alert" title={state.error}>
                      {state.error}
                    </span>
                  )}
                  <button type="reset" form={id} className="qbtn" disabled={pending}>
                    Discard
                  </button>
                  <SaveButton form={id} pending={pending} />
                </>
              )}
            </Glass>
          </div>,
          document.body,
        )}
    </form>
  );
}
