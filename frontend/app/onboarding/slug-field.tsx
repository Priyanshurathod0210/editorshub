"use client";

import { useState } from "react";

const SLUG = /^[a-z0-9][a-z0-9-]{1,30}[a-z0-9]$/;

/** The address field, with the link it makes written out live underneath. */
export function SlugField({ root }: { root: string }) {
  const [slug, setSlug] = useState("");
  const ok = SLUG.test(slug);
  return (
    <div>
      <label className="label" htmlFor="slug">
        Your address
      </label>
      <div className="input-suffix">
        <input id="slug" name="slug" required pattern="[a-z0-9][a-z0-9-]{1,30}[a-z0-9]" placeholder="yourname" autoComplete="off" spellCheck={false} aria-describedby="slug-hint slug-url" value={slug} onChange={(e) => setSlug(e.target.value)} />
        <span>.{root}</span>
      </div>
      <p id="slug-url" className={`au-url ${slug ? (ok ? "is-ok" : "is-bad") : ""}`} aria-live="polite">
        <i aria-hidden="true" />
        <span>
          {slug ? (
            <>
              <b>{slug}</b>.{root}
            </>
          ) : (
            "Your link appears here as you type"
          )}
          {slug && !ok && " · use 3 to 32 lowercase letters, numbers or dashes"}
        </span>
      </p>
      <p id="slug-hint" className="hint">
        This is the link you send clients. You can change it later.
      </p>
    </div>
  );
}
