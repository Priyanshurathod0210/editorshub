"use client";

import { useState } from "react";

/**
 * One field for an authenticator code. Numbers only, the browser and
 * password managers may fill it (autocomplete="one-time-code"), and it
 * submits its form by itself once the sixth digit lands.
 */
export function CodeField({ name = "code", label = "6-digit code" }: { name?: string; label?: string }) {
  const [value, setValue] = useState("");
  return (
    <label className="pa-code">
      <span className="sr-only">{label}</span>
      <input
        name={name}
        value={value}
        onChange={(e) => {
          const v = e.target.value.replace(/\D/g, "").slice(0, 6);
          setValue(v);
          if (v.length === 6 && v !== value) {
            const form = e.target.form;
            requestAnimationFrame(() => form?.requestSubmit());
          }
        }}
        inputMode="numeric"
        autoComplete="one-time-code"
        pattern="[0-9]{6}"
        maxLength={6}
        minLength={6}
        required
        autoFocus
        spellCheck={false}
        placeholder="000000"
        aria-label={label}
        className="pa-code-input"
      />
    </label>
  );
}
