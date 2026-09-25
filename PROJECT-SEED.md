# New Project — Editor Platform (working name TBD)

This file is the seed document for a brand-new project, split out of the
"Innate Frames" website chat so that chat can stay focused only on
priyanshurathod.com. Everything below is context, decisions, and process
notes carried over from that conversation. Treat this file the same way
`docs/PHASES.md` / `CLAUDE.md` are treated on the Innate Frames repo: read
it first, keep it updated as the source of truth, and follow the same
build process described in Section 4.

---

## 1. Origin story (why this project exists)

Priyanshu showed his "Innate Frames" portfolio website — including the
full admin panel — to a fellow video editor. The friend loved it and said
he wanted one too. That sparked the idea of turning the portfolio site
into a multi-tenant platform other freelance video editors could use to
get their own portfolio site, and — the real differentiator — a proper
client-delivery/approval/payment system to replace the unprofessional
WhatsApp + Google Drive workflow most freelance editors currently use.

## 2. The conversation, as it happened

The quotes below are Priyanshu's own words, reproduced exactly from the
chat where they exist verbatim in this session's record. Claude's
responses are included too; where a response was summarized rather than
quoted verbatim in the handoff record, that is noted explicitly rather
than invented as an exact quote.

### 2.1 — The original pitch (Priyanshu, verbatim)

> Yeah about the idea, so i showed this portfolio website to one of my
> editor friend and explained how it works plus i shod him the admin
> panel completely and he loved it and also said he also wants one so
> from there i got an idea to build a platform where editors will be
> able to build portfolio websites like mine with just adding their
> names and details and will be able to customize it completely from
> texts to characters like we can provide them options to add their own
> image or choose any character that we will provide them also we can
> make multiple templates like the one we made for me, plus we will
> provide them complete control over their own admin panel and for
> their portfolio we will provide a dedicated link like
> 'myportfolio.priyanshu.xxxxxx.com' something like this that they can
> share with their clients and all, and that's not it / I am also
> thinking to add the shop button for them also like if they want to
> sell they can sell products also through my platform / Plus i am also
> thinking one more feature and this is the main part, this feature is
> something like client management, like as an video editor working
> with clients over WhatsApp and sharing google drive links for
> delivery is very much unprofessional [...] this is just an idea from
> my mind at the starting stage, help me refine it and please do not
> say that this is not possible that is not possible everything is
> possible just tell me how and what else can we add to make it more
> good

The full client-management pitch, in Priyanshu's words, described:
editor uploads a final video → generates a shareable client link →
client watches an unremovable/non-downloadable **watermarked** preview →
client can leave **timestamped comments** requesting changes → editor
revises and re-uploads → client clicks **"I'm satisfied" / approve** →
platform **auto-generates an invoice** → only after **confirmed payment**
does the **full-quality download unlock**.

Proposed pricing at that stage:
- ₹399–799 one-time — static portfolio only
- ₹199–299/month — full admin panel control
- ₹999–1399/month — complete client management + invoicing

### 2.2 — Claude's first response (summarized, not verbatim)

Claude validated the idea against a real market precedent (Frame.io,
Filestage, ReviewStudio — this category of "client review + approval +
watermarked preview" tool already exists and has paying customers, so
the idea is proven, not speculative). Key points made:

- **Watermarking, technically correct approach**: a CSS/JS overlay
  watermark is trivially removable (disable JS, browser extension). The
  correct approach is a **server-side "burned-in" watermark** — an
  ffmpeg `drawtext`/`overlay` filter baked into the video's actual pixel
  data before serving, which is what Frame.io/Filestage actually do.
  Screen-recording is acknowledged as a universal limit no watermarking
  scheme can fully prevent — that's true industry-wide, not a flaw
  specific to this plan.
- **Reuse what's already built**: the payment-verification and
  signed-URL-unlock pattern already built for the Innate Frames shop
  (Razorpay order → server-side signature verification → unlock) maps
  directly onto "approve → invoice → pay → unlock."
- **Pricing critique**: the ₹399–799 one-time tier doesn't account for
  the fact that hosting a site costs money forever — a one-time fee
  against a perpetual hosting cost is a leaky model and should probably
  become a low recurring fee instead, or a one-time fee with a hosting
  clock/expiry.
- **Suggested additions**: a public showcase/gallery of sites built on
  the platform (marketing flywheel), a "team" tier for studios with
  multiple editors, a referral/affiliate system, tiered storage limits
  by plan.
- **Scope/architecture reality check**: this needs to be multi-tenant
  (per-tenant data isolation, per-tenant subdomains or custom domains),
  needs its own subscription billing layer (separate from the per-tenant
  shop's own payments), needs a platform-admin layer, and should be
  **built as a completely separate codebase** from the single-tenant
  Innate Frames repo, not bolted onto it.

Claude ended by asking whether Priyanshu wanted a phased roadmap/
architecture sketch now, or wanted to keep discussing first.

### 2.3 — Priyanshu's answer: not yet, and a major open gap (verbatim)

> Not now, first we will refine it more, so as this has scope and it is
> scalable i need to figure everything every possibility out as in the
> client management i just pitched you about one video delivery but
> most of the editors work on a monthly retainer with their clients so
> we need to figure something out for downloading and payments for them
> also, plus there are multiple more things that i need to discuss
> about this project here, first we will scope everything out then
> start on the sketching phases

### 2.4 — Claude's response: the retainer model (verbatim)

> Retainers change the shape of the problem: instead of "one video, one
> invoice, one unlock," you have an ongoing relationship where new
> deliverables show up regularly and the payment isn't tied to a single
> piece of work. Here's how I'd model it.
>
> The core insight is that a retainer is really a *subscription with a
> rolling content feed*, not a series of one-off purchases. So the
> platform needs two parallel systems that share the same review/
> approval UI but have different payment logic underneath:
>
> **Model A — Per-project (what you already pitched):** editor uploads
> a video → client reviews with watermark → comments/revisions →
> approval → invoice → pay → unlock. One-shot, self-contained.
>
> **Model B — Retainer:** the editor and client are linked in an
> ongoing relationship (say, "₹25,000/month, up to 8 edits"). Each
> month, the client pays a fixed retainer fee up front (or it
> auto-charges via a saved payment method/UPI Autopay/subscription
> mandate), which unlocks a "bucket" of downloads for that billing
> cycle. Editor uploads deliverables throughout the month against that
> bucket. Client reviews and approves each one individually (still
> watermarked-preview → comment → approve, same UX as Model A), but
> approval doesn't trigger a new invoice — it just marks that
> deliverable as "final approved" and, since the retainer's already
> paid, the full-quality file unlocks immediately on approval. No
> per-video payment gate.
>
> A few things that need deciding once you're ready to sketch this, but
> worth naming now:
>
> *Overage handling* — what happens if the client wants a 9th edit in a
> month that only covers 8? You'd want either a hard cap (deliverable
> stays watermarked-locked until next cycle or an overage micro-
> payment), or a soft cap that generates a one-off top-up invoice using
> the same Model A payment flow you already built. This is actually
> convenient — you already have the one-off invoice-then-unlock
> mechanism, so overages just reuse it.
>
> *Billing cycle mechanics* — retainer payment needs to be recurring and
> automatic, which means Razorpay Subscriptions (not just Orders) —
> that's a genuinely different API surface than what the shop uses
> today: mandate setup, webhook handling for successful/failed
> recurring charges, dunning (what happens on a failed autopay — do
> deliverables lock until payment resolves?), and proration if a client
> starts mid-month or the editor changes the plan.
>
> *What happens to unused capacity* — does an unused "slot" roll over,
> expire, or does it not matter because it's really just an unlimited-
> within-reason retainer rather than a strict quota? This is a
> business-model question for you and your target editors, not just a
> technical one — some editors bill flat "unlimited revisions," others
> bill strict slot counts.
>
> *Client identity across the two models* — a client might get both a
> one-off video and be on a retainer with the same editor. The
> client-facing portal probably needs a single dashboard per
> client-editor relationship showing all their deliverables regardless
> of which payment model produced them, rather than two disconnected
> experiences.
>
> *Cancellation/downgrade* — if a client cancels a retainer mid-cycle,
> do already-uploaded-but-unapproved deliverables stay locked, or does
> the client get to finish out the cycle they paid for?

### 2.5 — Priyanshu's three-client-type model (verbatim)

> how i would suggest this is, we will add multiple options from which
> user can decide which kind of client this is, fixed pay monthly
> retainer, one time, not sure - no edit count so for each type of
> client we can make completely different rules for one time the
> normal which we talked about for fixed monthly retainer pay first
> option and for not sure about work we will ask a consent from user
> that by continuing in this we are not responsible for payment and all
> at the end something like this and then user can simply use that to
> send multiple videos as much as they want till a week or a month
> that's up to them and when they want after x number of videos they
> can generate an invoice and ask for payment (user will be adding cost
> for each video at the time of uploading), i am thinking something
> like this

### 2.6 — Claude's response: the three-model synthesis (verbatim)

> That three-way split is a clean way to handle it, and it maps nicely
> onto one underlying mechanic rather than three separate systems:
> every deliverable has a lock/unlock state, and what changes between
> the three types is *what triggers the unlock*, not the underlying
> watermark-preview-approve flow you already designed.
>
> One-time keeps what we discussed: one video, one invoice, unlock on
> that invoice being paid. Retainer flips it around: the invoice
> happens first (the monthly charge), so approval alone unlocks the
> video since payment is already sitting there. Your "not sure" type is
> really a third trigger: videos pile up in a locked state with no
> invoice at all, and the editor decides when to bundle N of them into
> one invoice and fire it off; unlock happens for all of them at once
> when that batch invoice gets paid. So the backend design is really
> just "an invoice can cover 1 to N deliverables, and a deliverable
> unlocks when its linked invoice is paid, or immediately if it falls
> under an active retainer" — one rule set, three usage patterns.
>
> Two things worth tightening on the "not sure" type before it's locked
> in. First, pricing transparency: if the editor sets a price per video
> at upload time but the client only sees the total at invoice time
> (after 5-10 videos), that's a recipe for disputes — "you never told
> me this one was ₹3,000." I'd show the client the per-video price at
> the moment it's uploaded (even though no invoice exists yet), so by
> the time the batch invoice arrives there are no surprises, just a sum
> of numbers they've already seen.
>
> Second, the consent/waiver idea is doing double duty and it's worth
> being precise about which job it's actually doing. A checkbox that
> says "by continuing, [the platform] isn't responsible for payment"
> protects *you* (the SaaS platform) from being on the hook if a client
> stiffs the editor — that's a liability disclaimer, and it's a
> reasonable one to have regardless of client type, honestly, since
> you're not a collections agency. But it does nothing to protect the
> *editor* from a client who racks up 15 free-preview videos and
> vanishes. If you want that type to feel safer for editors than just
> "trust them," you'd probably still keep deliverables watermarked/
> locked until paid (which you're already planning), so the editor's
> actual downside is capped at "wasted upload/editing time," not "gave
> away finished files for free." Worth being explicit to editors using
> this mode that watermark-lock is the real protection, not the consent
> checkbox.

---

## 3. Consolidated feature/decision summary (state as of hand-off)

### 3.1 Platform pillars
1. **Portfolio builder** — editors sign up, pick a template, customize
   text/images/character asset, get a dedicated subdomain (e.g.
   `name.platform.com`) to share with their own clients.
2. **Admin panel per editor** — same kind of control Priyanshu has on
   Innate Frames today, scoped to that editor's own tenant.
3. **Optional shop** — editors can sell products (LUTs, templates,
   footage/edits) through the platform, same pattern as the Innate
   Frames shop v1.
4. **Client management / delivery system** (core differentiator) —
   watermarked preview review → timestamped comments → revisions →
   approval → invoice → payment → full-quality unlock.

### 3.2 Client billing models (the newest addition — three types)
An editor classifies each client relationship as one of:

- **One-time** — single deliverable, single invoice, unlock on payment
  of that invoice. (This is the original pitch's flow.)
- **Fixed monthly retainer** — client pays a recurring monthly fee up
  front (via Razorpay Subscriptions/mandate); deliverables uploaded
  during that cycle unlock immediately on client approval, since
  payment is already secured. Needs: overage handling, billing-cycle/
  webhook/dunning logic, proration, rollover-vs-expiry policy for
  unused capacity.
- **"Not sure" / open tab, no fixed edit count** — no retainer, no
  per-video invoice up front. Editor sets a price per video at upload
  time (shown to the client immediately, for transparency). Client can
  request/receive as many videos as they want over a stretch of time
  (a week, a month — editor's/client's informal call). Deliverables
  stay watermark-locked. Whenever the editor decides, they bundle some
  or all outstanding unpaid deliverables into one invoice; all of them
  unlock together once that invoice is paid. Requires an explicit
  client consent/waiver at the start of this relationship type,
  understood as a liability disclaimer for the *platform* (not a
  payment guarantee for the editor) — the editor's real protection
  remains the watermark-lock, not the checkbox.

**Unified backend model**: all three reduce to one mechanic —
"a deliverable unlocks when its linked invoice is paid, OR immediately
if it falls under an active, already-paid retainer." Invoices can cover
1 to N deliverables. This means the three billing types share one
schema/flow rather than needing three separate systems.

### 3.3 Technical decisions already made
- **Watermarking must be burned-in (ffmpeg-based, server-side)**, not a
  removable CSS/JS overlay. Screen-recording remains an accepted,
  unavoidable limit industry-wide.
- **Reuse the existing Razorpay order + signature-verification +
  signed-unlock pattern** built for the Innate Frames shop as the base
  for one-time and batched-invoice unlocks; retainers additionally need
  **Razorpay Subscriptions** (recurring mandate + webhooks), which is a
  new API surface not yet touched by the Innate Frames codebase.
- **Must be multi-tenant from the ground up**: per-tenant data
  isolation, per-tenant subdomain (or custom domain) support, a
  platform-admin layer distinct from each editor's own admin panel,
  and platform-level subscription billing kept separate from each
  tenant's own shop/client payments.
- **Build as a brand-new, separate codebase** — not an extension of the
  single-tenant `innate-frames-site` repo.

### 3.4 Pricing (as originally proposed, not yet revised)
- ₹399–799 one-time — static portfolio only *(flagged as a leaky model
  against perpetual hosting cost — likely needs revision to a small
  recurring fee or a fee-with-expiry)*
- ₹199–299/month — full admin panel control
- ₹999–1399/month — complete client management + invoicing

Suggested additions not yet priced: a public showcase/gallery, a "team"
tier, a referral/affiliate program, tiered storage limits.

### 3.5 Open questions (explicitly not yet resolved — do not assume answers)
- Retainer overage policy: hard cap vs. soft cap + top-up invoice.
- Retainer unused-slot handling: rollover vs. expire vs. not a hard
  quota at all.
- Cross-model client dashboard: one unified view per client-editor
  relationship even if that relationship mixes billing types over time.
- Retainer cancellation mid-cycle: do unapproved deliverables stay
  locked, or does the client get to finish the cycle they already paid
  for?
- Revised pricing for the one-time static-portfolio tier.
- **Priyanshu has explicitly said there are "multiple more things" still
  to discuss before scoping is considered complete** — this list should
  grow as that discussion continues in the new project space, not be
  treated as final.

---

## 4. How we build things — the process to carry over

This is the exact working pattern used on the Innate Frames site project,
to be replicated here so the new project moves the same way:

1. **Docs first.** Maintain a running build log (equivalent of
   `docs/PHASES.md`) — every phase gets a dated entry describing what
   was built, decisions made, and bugs found. Also maintain
   `ARCHITECTURE.md`, `SECURITY.md`, `DESIGN.md`, and a top-level
   `CLAUDE.md` (or equivalent) that a fresh Claude Code session can read
   to get full context without re-explaining the project from scratch.
2. **Claude (this chat/project) acts as architect, reviewer, and prompt
   writer** — not the one running code. It drafts a scoped, explicit
   prompt for one phase of work at a time.
3. **Priyanshu runs that prompt in his own separate Claude Code session
   in VS Code** and does the actual implementation there.
4. **Priyanshu reports back a summary** of what was built, what
   decisions Claude Code made along the way, and any bugs/judgment
   calls it flagged.
5. **Claude reviews that report**, explicitly checking whether the
   prompt was fully followed (not just partially or reinterpreted as
   "re-verify old work"), flags anything that needs a decision or a
   fix, and only then drafts the **next** phase's prompt.
6. **Business/legal/content decisions with real stakes get asked, not
   assumed** — e.g. payment provider choice, tax/GST handling, feature
   scope for v1, data-delivery method for large files, whether to
   fabricate-vs-placeholder content like testimonials. These go through
   an explicit multiple-choice check-in before a prompt is written, not
   guessed.
7. **Git workflow**: normal work happens as commits directly on the
   active branch; when work was done on a separate branch that nothing
   is deploying from, it gets fast-forward merged into the deploy
   branch and pushed as a separate, deliberate step — Priyanshu has
   asked for this to be explained plainly when it comes up rather than
   assumed understood.
8. **Every non-trivial change gets verified before being considered
   done** — for this project specifically, given real money changes
   hands (subscriptions, invoices, unlocks), payment and unlock-gating
   logic should get the same end-to-end verification treatment the
   Innate Frames shop got (real test-mode purchase, signature-
   rejection testing, expiry testing) before being trusted.

---

## 5. Name suggestions (same exercise as choosing "Mnemo")

A few directions, all short, single-word-feeling, and aimed at evoking
either film/editing craft or the trust/delivery angle that's the real
differentiator. None of these have been checked for domain/trademark
availability yet — that's a step to do before settling on one.

- **Loupe** — a loupe is the magnifying tool film editors and
  photographers use to inspect frames closely; evokes careful review.
- **Dailies** — the film-industry term for raw footage reviewed by a
  director/client each day during a shoot; directly evokes the
  review-and-approve workflow.
- **Wrapframe** — "it's a wrap" (film industry term for a finished
  shoot) + "frame" (video, and echoes "Innate Frames" as a sister
  brand).
- **Keyframe** — a familiar editing term, but repurposed to mean the
  key moment a client approves and pays.
- **Relay** — evokes the handoff from editor to client, clean and
  short.
- **Verso** — the "back side" of a printed page in publishing; used
  loosely here to evoke the professional, behind-the-scenes handoff.
- **Proofreel** — literal: this is where clients "proof" (review/
  approve) a reel before it's finalized.
- **Handoff** — plain and literal, describes exactly what the platform
  does between editor and client.
- **Canopy** — evokes "covering" many editors under one platform;
  less literal, more brand-y.
- **Muxa** — invented/brandable, short, easy to say, no direct meaning
  baggage (similar spirit to "Mnemo").

If Priyanshu wants, next steps for naming: check `.com`/`.in` domain
availability and basic trademark conflicts for the shortlist before
committing.

---

## 6. Status

This file is a hand-off snapshot, not a finished spec. It should become
the seed of a new Claude Project (separate from the Innate Frames
chat/project), and the scoping conversation should continue there —
starting from Priyanshu's stated intent that there are more topics to
cover before any architecture sketch or build prompt gets written.
