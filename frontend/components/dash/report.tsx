"use client";

/**
 * "Report a problem": a quiet line in the sidebar foot (and a command in the
 * palette, which is how phones reach it) that opens a small dialog with one
 * text box. The report is stored with the page you were on and shows up in
 * the platform admin. A native <dialog>, so focus is trapped, Escape closes
 * it and focus goes back where it was.
 */
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { ActionForm, Submit } from "@/components/action-form";
import { Icon } from "@/components/icons/icon";
import { reportProblem } from "@/app/dashboard/feedback-actions";

const OPEN = "dailie:report";

export function openReport() {
  window.dispatchEvent(new CustomEvent(OPEN));
}

/** The quiet trigger in the sidebar foot. */
export function ReportButton() {
  return (
    <button type="button" className="dash-report-open" onClick={openReport} aria-haspopup="dialog">
      <Icon name="note" size={15} />
      Report a problem
    </button>
  );
}

/**
 * The dialog itself, rendered at the layout's root rather than inside the
 * sidebar: the sidebar is hidden on phones, and a dialog inside a hidden
 * parent never shows.
 */
export function ReportDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const path = usePathname();
  // A fresh form each time it opens, so an old "Thanks" doesn't linger.
  const [round, setRound] = useState(0);

  useEffect(() => {
    const on = () => {
      if (dialog.current?.open) return;
      setRound((r) => r + 1);
      dialog.current?.showModal();
    };
    window.addEventListener(OPEN, on);
    return () => window.removeEventListener(OPEN, on);
  }, []);

  const close = () => dialog.current?.close();

  return (
    <dialog
      ref={dialog}
      className="dash-report"
      aria-labelledby="dash-report-h"
      onClick={(e) => {
        // A click on the backdrop (the dialog element itself) closes it.
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="dash-report-panel">
        <div className="dash-report-head">
          <h2 id="dash-report-h">Report a problem</h2>
          <button type="button" className="dash-icon-btn" aria-label="Close" onClick={close}>
            <Icon name="close" size={16} />
          </button>
        </div>
        <p className="dash-report-b">What happened, and what did you expect? We&apos;ll see which page you were on, so there&apos;s no need to paste a link.</p>
        <ActionForm key={round} action={reportProblem} resetOnSuccess className="dash-report-form">
          <input type="hidden" name="path" value={path} />
          <label htmlFor="dash-report-msg" className="sr-only">
            Describe the problem
          </label>
          <textarea id="dash-report-msg" name="message" className="input" rows={5} maxLength={2000} minLength={3} required placeholder="The invoice page keeps loading after I…" />
          <div className="dash-report-acts">
            <button type="button" className="btn btn-secondary btn-sm" onClick={close}>
              Close
            </button>
            <Submit className="btn-sm" pendingLabel="Sending…">
              Send report
            </Submit>
          </div>
        </ActionForm>
      </div>
    </dialog>
  );
}
