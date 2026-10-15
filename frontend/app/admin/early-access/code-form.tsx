"use client";

import { useActionState } from "react";
import { CopyButton } from "@/components/copy-button";
import { createCode, type CodeResult } from "./actions";

/** New early access code. The plain code shows here once; only its hash is stored. */
export function CodeForm() {
  const [state, action, pending] = useActionState<CodeResult, FormData>(createCode, null);
  return (
    <div className="pa-ea-new">
      <form action={action} className="pa-ea-codeform">
        <label>
          <span className="label">Label</span>
          <input name="label" maxLength={80} placeholder="Wedding editors, wave 1" className="input" />
        </label>
        <label>
          <span className="label">Max uses</span>
          <input name="max_uses" type="number" min={1} max={10000} defaultValue={1} required className="input tabular" />
        </label>
        <label>
          <span className="label">Expires in days</span>
          <input name="days" type="number" min={1} max={365} placeholder="Never" className="input tabular" />
        </label>
        <button type="submit" disabled={pending} className="btn btn-primary">
          {pending ? "Creating…" : "Create code"}
        </button>
      </form>
      {state?.error && (
        <p role="alert" className="note note-error action-note">
          {state.error}
        </p>
      )}
      {state?.code && (
        <div className="pa-ea-once" role="status">
          <div>
            <p className="pa-ea-once-k">{state.label ? `${state.label} · ` : ""}shown once</p>
            <p className="pa-ea-once-v tabular">{state.code}</p>
            <p className="pa-ea-once-s">Copy it now. Only a hash is stored, so it can&apos;t be shown again.</p>
          </div>
          <CopyButton value={state.code} label="Copy code" />
        </div>
      )}
    </div>
  );
}
