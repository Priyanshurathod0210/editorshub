"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { requestEarlyAccess, type EarlyAccessResult } from "@/app/(auth)/actions";

const TRADES = ["Weddings", "YouTube", "Brand films", "Music videos", "Reels and shorts", "Documentary", "Other"];

/**
 * The early access sign-up on the landing page, laid out as a camera slate:
 * ruled rows with mono labels. When the request is saved the slate's record
 * light comes on and the form gives way to the answer. Server side: one row
 * per email, a honeypot, and a per-IP limit (requestEarlyAccess).
 */
export function EarlyAccess() {
  const [state, action, pending] = useActionState<EarlyAccessResult, FormData>(requestEarlyAccess, null);
  const [email, setEmail] = useState("");
  const done = !!state?.ok;

  return (
    <section className="lp-ea" id="early-access" aria-labelledby="ea-h">
      <div className="lp-wrap lp-ea-in">
        <div className="lp-ea-copy">
          <p className="lp-kicker">Early access</p>
          <h2 id="ea-h" className="lp-h2">
            Dailie opens in waves. <em>Save your seat at the desk.</em>
          </h2>
          <p className="lp-lede">We&apos;re letting editors in a few at a time so every studio gets set up properly. Leave your email and we&apos;ll write when your spot opens.</p>
          <ul className="lp-ea-facts">
            <li>No card needed</li>
            <li>One email when you&apos;re in</li>
            <li>
              <Link href="/early-access" data-cursor="snap">
                Have a code? Enter it
              </Link>
            </li>
          </ul>
        </div>

        <div className={`lp-ea-slate ${done ? "is-done" : ""}`}>
          <div className="lp-ea-slate-top" aria-hidden="true">
            <span>
              <i /> {done ? "On the list" : "Request"}
            </span>
            <span className="tabular">EA · 01</span>
          </div>

          {done ? (
            <div className="lp-ea-done" role="status">
              {state?.ok === "account" ? (
                <>
                  <p className="lp-ea-done-h">You already have an account.</p>
                  <p className="lp-ea-done-b">Sign in with {email || "your email"} to open your dashboard.</p>
                  <Link href="/login" className="btn btn-primary lp-btn-lg" data-cursor="snap">
                    Sign in
                  </Link>
                </>
              ) : state?.ok === "approved" ? (
                <>
                  <p className="lp-ea-done-h">You&apos;re already in.</p>
                  <p className="lp-ea-done-b">{email || "Your email"} is approved. Create your site whenever you&apos;re ready.</p>
                  <Link href={`/signup?email=${encodeURIComponent(email)}&approved=1`} className="btn btn-primary lp-btn-lg" data-cursor="snap">
                    Create your site
                  </Link>
                </>
              ) : (
                <>
                  <p className="lp-ea-done-h">You&apos;re on the list.</p>
                  <p className="lp-ea-done-b">Thanks for your interest. We&apos;ll email {email || "you"} when your spot opens.</p>
                </>
              )}
            </div>
          ) : (
            <form
              action={action}
              className="lp-ea-form"
              onSubmit={(e) => {
                setEmail(String(new FormData(e.currentTarget).get("email") ?? "").trim().toLowerCase());
              }}
            >
              <label className="lp-ea-row">
                <span className="lp-ea-k">Email</span>
                <input name="email" type="email" required autoComplete="email" maxLength={254} placeholder="you@studio.com" className="lp-ea-input" />
              </label>
              <label className="lp-ea-row">
                <span className="lp-ea-k">Name</span>
                <input name="name" autoComplete="name" maxLength={80} placeholder="Optional" className="lp-ea-input" />
              </label>
              <fieldset className="lp-ea-row lp-ea-trades">
                <legend className="lp-ea-k">You cut</legend>
                <div className="lp-ea-chips">
                  {TRADES.map((t) => (
                    <label key={t} className="lp-ea-chip" data-cursor="snap">
                      <input type="checkbox" name="edits" value={t} />
                      <span>{t}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
              {/* Honeypot: hidden from people and screen readers; bots fill it. */}
              <div className="lp-ea-hp" aria-hidden="true">
                <label>
                  Website
                  <input name="website" tabIndex={-1} autoComplete="off" />
                </label>
              </div>
              <div className="lp-ea-go">
                <button type="submit" disabled={pending} className="btn btn-primary lp-btn-lg" data-cursor="snap">
                  {pending ? "Saving…" : "Request early access"}
                </button>
                <p>We only use it to invite you.</p>
              </div>
              {state?.error && (
                <p role="alert" className="note note-error action-note">
                  {state.error}
                </p>
              )}
            </form>
          )}
        </div>
      </div>
    </section>
  );
}
