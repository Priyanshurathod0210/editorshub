"use client";

import { useRef, useState } from "react";

/**
 * Six single-digit boxes for an email code. Typing advances, Backspace goes
 * back, pasting a whole code fills every box, and the browser can autofill it
 * (autocomplete="one-time-code"). The joined value is posted as `name`.
 * When the last digit lands, the surrounding form submits itself.
 */
export function OtpInput({ name = "token", length = 6 }: { name?: string; length?: number }) {
  const [digits, setDigits] = useState<string[]>(Array(length).fill(""));
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  const commit = (next: string[]) => {
    setDigits(next);
    if (next.every((d) => d !== "")) {
      // Let React flush the hidden input value, then submit.
      requestAnimationFrame(() => refs.current[0]?.form?.requestSubmit());
    }
  };

  const fill = (from: number, text: string) => {
    const clean = text.replace(/\D/g, "").slice(0, length - from);
    if (!clean) return;
    const next = [...digits];
    for (let i = 0; i < clean.length; i++) next[from + i] = clean[i];
    commit(next);
    refs.current[Math.min(from + clean.length, length - 1)]?.focus();
  };

  return (
    <div>
      <input type="hidden" name={name} value={digits.join("")} />
      <div className="flex justify-between gap-2" role="group" aria-label="6-digit code">
        {digits.map((d, i) => (
          <input
            key={i}
            ref={(el) => {
              refs.current[i] = el;
            }}
            value={d}
            inputMode="numeric"
            autoComplete={i === 0 ? "one-time-code" : "off"}
            autoFocus={i === 0}
            maxLength={length}
            aria-label={`Digit ${i + 1}`}
            className="h-14 w-full min-w-0 rounded-[8px] border border-hairline-strong bg-white text-center font-mono text-[24px] font-semibold outline-none focus:border-ink focus:shadow-[0_0_0_1px_#171717]"
            onChange={(e) => {
              const v = e.target.value;
              if (v.length > 1) return fill(i, v); // autofill / fast typing
              const next = [...digits];
              next[i] = v.replace(/\D/g, "");
              commit(next);
              if (next[i] && i < length - 1) refs.current[i + 1]?.focus();
            }}
            onKeyDown={(e) => {
              if (e.key === "Backspace" && !digits[i] && i > 0) refs.current[i - 1]?.focus();
              if (e.key === "ArrowLeft" && i > 0) refs.current[i - 1]?.focus();
              if (e.key === "ArrowRight" && i < length - 1) refs.current[i + 1]?.focus();
            }}
            onPaste={(e) => {
              e.preventDefault();
              fill(i, e.clipboardData.getData("text"));
            }}
          />
        ))}
      </div>
    </div>
  );
}
