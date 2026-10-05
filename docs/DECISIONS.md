# Decisions

Defaults chosen during the build, most of them answers to the open questions
in `PROJECT-SEED.md` §3.5. Each one says where it lives so it can be changed.
"Configurable" means an editor can change it without code.

| ID | Decision | Why | Where / how to change |
|----|----------|-----|-----------------------|
| D-01 | Product name **Dailies** (Priyanshu, 2026-10-03; replaced the working name "Relay", which he picked on 2026-09-25) | Editors' word for the day's cuts sent for review. Live at dailies.priyanshurathod.com. Not yet checked for trademark. | `frontend/components/wordmark.tsx`, `EMAIL_FROM`, marketing copy. Logos (Priyanshu, 2026-10-04): **Sundown** mark (logo 1) everywhere on the platform incl. favicon/app icon; **Record-dot** wordmark (logo 4) in the hero and wherever a wordmark is needed. |
| D-02 | **Two design systems.** The platform (marketing, auth, dashboard, client portal, admin) uses the **Sundown** system in `DESIGN.md`; each portfolio template has its own. Since 2026-10-04 Priyanshu's design bar (editorial, motion-led) applies to the platform too; the earlier Expo-style spec is kept in DESIGN.md as history. | He found the Expo-style platform "way too basic" next to the templates. Separate systems still keep editors' sites from looking like the platform. | CLAUDE.md "Design", `frontend/app/globals.css`. |
| D-03 | **Client money goes to the editor's own Razorpay account** (editor pastes keys in Settings → Payments; secrets AES-GCM encrypted). | Platform never holds client funds, matching the "not responsible for payment" stance; no marketplace/escrow compliance. Razorpay Route could replace this later. | `src/lib/razorpay.ts#editorGateway`. Outside production, falls back to the platform TEST keys so flows work before an editor connects. |
| D-04 | **Platform plan billing** uses the platform's Razorpay account via Subscriptions (`notes.kind = "platform"`), separate webhook endpoint. | Seed doc: keep platform subscription billing separate from tenants' client payments. | `/api/webhooks/razorpay/platform`, `src/app/dashboard/settings/actions.ts`. |
| D-05 | **Open-tab consent** is a platform liability waiver (versioned `open-tab-v1`), shown to the client before they can see or act on an open-tab project. It's recorded with timestamp + audit entry. | Seed §2.6: the waiver protects the platform; the editor's real protection is the watermark lock. | `src/lib/consent.ts`. |
| D-06 | **Retainer overage default: top-up invoice** (soft cap). Price = the video's own price, else the engagement's "extra video" price. If neither is set, it falls back to waiting for next month. | Reuses the one-time invoice → unlock flow; nobody's work is stuck by default. | Configurable per editor (Settings) and per retainer. `approve_deliverable` in `0003`. |
| D-07 | **Unused retainer slots expire by default.** Options: expire / roll over one month (capped at one cycle's worth) / not a quota. | Simplest to explain; rollover cap stops unbounded banking. | Configurable per editor and per retainer. `open_retainer_cycle`. |
| D-08 | **Mid-cycle cancel default: finish the paid month.** Option: stop unlocking now. Already-unlocked work always stays downloadable. | The client paid for the month. | Configurable per editor and per retainer. `cancel_retainer`. |
| D-09 | **Failed autopay (dunning):** approvals in that retainer wait (`awaiting_cycle`) and unlock automatically, FIFO, when a cycle is paid. Editor is emailed. | No free work, no manual chasing of which cut unlocks. | `record_retainer_failure`, `drain_retainer_queue` (also run by the worker every minute for prepaid future cycles). |
| D-10 | **One client dashboard per client-editor relationship**, across all billing types, via one private link. | Seed §3.5 "cross-model client dashboard". | `/c/[token]`. |
| D-11 | **Pricing revised.** The one-time static portfolio tier became a low recurring plan (hosting costs forever). Portfolio ₹149/mo, Studio ₹299/mo (custom domain + shop), Pro ₹1,199/mo (client delivery). 14-day Pro trial, no card. | Seed §2.2 critique of the one-time tier. Values sit inside the originally proposed ranges. | `plans` table (`0001`), `src/components/marketing.tsx`. |
| D-12 | **Templates: 3 at launch** (Timecode, Contact Sheet, Broadcast). Editors customise **within a curated set** (3 palettes × 2 display faces per template), not free colours/fonts. New templates get a design review against the bar before shipping. | Seed §6 questions; curated protects the platform's reputation. | `src/templates/registry.ts`. |
| D-13 | **A lapsed plan pauses the site and blocks new deliveries, but never locks clients out of paid work.** Nothing is deleted for 90 days. | Clients shouldn't lose paid files because of the editor's billing. | `planFor()` in `src/lib/auth.ts`, `loadSite()`. |
| D-14 | **Approved cuts are final.** No new versions after approval; further changes = a new deliverable. | Keeps "what was approved = what was paid for = what unlocks" unambiguous. | `register_version`. |
| D-15 | **Per-video price is visible to the client from upload**, and frozen once the video is on an issued/paid invoice. | Seed §2.6 pricing transparency; prevents disputes. | Trigger `guard_deliverable_price`. |
| D-16 | **Portal links default to 90 days**, one live link per client (issuing a new one revokes the old). Downloads use 60-second signed URLs; previews 2 hours. | Balance of convenience and leak-resistance. | `src/lib/portal.ts`, `src/lib/storage.ts`. |
| D-17 | **Previews: 720p, ~2.5 Mbps, three watermark layers** (large faint PREVIEW, two drifting name lines, burned-in timecode). | Seed §3.3: burned-in, not CSS. Screen recording remains an accepted industry-wide limit. | `src/lib/watermark.ts`. |
| D-18 | **Shop downloads:** link valid 7 days, 5 downloads, consumed atomically. | Common digital-goods practice; enough for re-downloads, limits sharing. | `SHOP_LINK_DAYS`, `orders.max_downloads`. |
| D-19 | **GST is manual** (optional GSTIN on invoices + a tax amount on manual invoices). No automatic GST calculation. | Tax rules depend on each editor's registration; needs an accountant's input. | `invoices.tax_paise`. Revisit before launch. |
| D-20 | **Dev-only payment simulator** (`PAYMENTS_SIMULATOR=1`), hard-disabled when `NODE_ENV=production`. | Lets the full loop be clicked through before Razorpay keys exist. | `env.simulatorEnabled()`. |
| D-21 | **Worker is a separate Node process**, not a serverless function. | ffmpeg renders of long masters exceed serverless time/memory limits. | `scripts/worker.ts`; deploy on any VM/container with the repo. |

## Still open (need Priyanshu)

- Final product name and domain (D-01).
- Whether to use Razorpay Route (platform-collected, split to editors) instead of editors' own keys (D-03).
- GST treatment of platform plans themselves (the platform's own invoices to editors).
- "Team"/studio tier, referral programme, public showcase gallery (seed §3.4 additions, not built).
- Legal review of `/legal/terms` and `/legal/privacy` (drafts).
