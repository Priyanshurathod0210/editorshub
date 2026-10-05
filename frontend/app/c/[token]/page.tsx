import Link from "next/link";
import { requirePortal } from "@backend/delivery/portal";
import { createAdminClient } from "@backend/db/admin";
import { PREVIEW_TTL } from "@backend/delivery/storage";
import { formatINR } from "@backend/domain/money";
import { ActionForm, Submit } from "@/components/action-form";
import { StatusBadge, billingLabel, fmtDate } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import { CONSENT_POINTS } from "@backend/domain/consent";
import type { Deliverable, DeliverableVersion, Engagement, Invoice, RetainerCycle } from "@backend/db/types";
import { acceptConsent } from "./actions";
import { requestNow } from "@/lib/time";

export default async function PortalHome({ params }: PageProps<"/c/[token]">) {
  const { token } = await params;
  const s = await requirePortal(token);
  const admin = createAdminClient();
  const [{ data: eng }, { data: dels }, { data: invs }, { data: cycles }] = await Promise.all([
    admin.from("engagements").select("*").eq("client_id", s.client.id).order("created_at", { ascending: false }),
    admin.from("deliverables").select("*").eq("client_id", s.client.id).order("created_at", { ascending: false }),
    admin.from("invoices").select("*").eq("client_id", s.client.id).in("status", ["issued", "paid"]).order("created_at", { ascending: false }),
    admin.from("retainer_cycles").select("*").eq("editor_id", s.editor.id).eq("status", "paid"),
  ]);
  const engagements = (eng ?? []) as Engagement[];
  const deliverables = (dels ?? []) as Deliverable[];
  const invoices = (invs ?? []) as Invoice[];
  const open = invoices.filter((i) => i.status === "issued");
  const needsConsent = engagements.filter((g) => g.billing_type === "open_tab" && !g.consent_accepted_at && g.status !== "cancelled");
  const now = requestNow();
  const toReview = deliverables.filter((d) => d.status === "in_review").length;
  const owed = open.reduce((a, i) => a + i.total_paise, 0);
  const first = s.client.name.split(" ")[0];

  // Poster frames of each shared cut, so the page shows the work. Posters come
  // from the watermarked previews the client can already watch.
  const hidden = new Set(needsConsent.map((g) => g.id));
  const shown = deliverables.filter((d) => d.current_version_id && d.status !== "draft" && !hidden.has(d.engagement_id));
  const posters = new Map<string, string>();
  if (shown.length) {
    const { data: vs } = await admin
      .from("deliverable_versions")
      .select("id,poster_path")
      .in(
        "id",
        shown.map((d) => d.current_version_id!),
      );
    const withPoster = ((vs ?? []) as Pick<DeliverableVersion, "id" | "poster_path">[]).filter((v) => v.poster_path);
    if (withPoster.length) {
      const { data: urls } = await admin.storage.from("previews").createSignedUrls(
        withPoster.map((v) => v.poster_path!),
        PREVIEW_TTL,
      );
      const byPath = new Map((urls ?? []).map((u) => [u.path, u.signedUrl]));
      for (const v of withPoster) {
        const u = byPath.get(v.poster_path!);
        if (u) posters.set(v.id, u);
      }
    }
  }

  function clientState(d: Deliverable) {
    if (d.unlocked_at) return <StatusBadge status="unlocked" label="Ready to download" />;
    if (d.status === "approved") return <StatusBadge status="waiting" label={d.awaiting_cycle ? "Unlocks when month is paid" : "Unlocks when paid"} />;
    if (d.status === "in_review") return <StatusBadge status="in_review" label="Ready for review" />;
    if (d.status === "changes_requested") return <StatusBadge status="changes_requested" label="Being revised" />;
    return <StatusBadge status="draft" label="In progress" />;
  }

  return (
    <>
      <h1 className="pt-hi">
        Hi {first}
        <em>.</em>
      </h1>
      <p className="pt-lede">
        {toReview > 0 ? (
          <>
            <b>
              {toReview} {toReview === 1 ? "cut is" : "cuts are"}
            </b>{" "}
            waiting for your review.
          </>
        ) : (
          <>Everything from {s.editor.display_name} lives here.</>
        )}
        {open.length > 0 && (
          <>
            {" "}
            <b>
              {open.length} {open.length === 1 ? "invoice" : "invoices"}
            </b>{" "}
            to pay.
          </>
        )}
      </p>

      <div className="pt-home">
        {needsConsent.map((g) => (
          <section key={g.id} className="card pt-consent" aria-labelledby={`consent-${g.id}`}>
            <p className="pt-consent-k">Before we start · {g.title}</p>
            <h2 id={`consent-${g.id}`} className="pt-consent-h">
              How this project works
            </h2>
            <ul>
              {CONSENT_POINTS.map((p) => (
                <li key={p}>
                  <Icon name="check" size={15} weight={2.2} />
                  {p}
                </li>
              ))}
            </ul>
            <ActionForm action={acceptConsent.bind(null, token, g.id)}>
              <label className="pt-agree">
                <input type="checkbox" name="agree" required className="check" />I understand and want to continue.
              </label>
              <div className="mt-4">
                <Submit>Continue</Submit>
              </div>
            </ActionForm>
          </section>
        ))}

        {open.length > 0 && (
          <section className="card pt-pay" aria-labelledby="pt-pay-h">
            <div className="pt-pay-h">
              <h2 id="pt-pay-h">
                <i aria-hidden="true" /> To pay
              </h2>
              <p>
                <b className="tabular">{formatINR(owed)}</b> in {open.length} {open.length === 1 ? "invoice" : "invoices"}. Files unlock the moment it&apos;s paid.
              </p>
            </div>
            {open.map((i) => {
              const late = i.due_at && new Date(i.due_at).getTime() < now;
              return (
                <div key={i.id} className="pt-bill">
                  <div>
                    <p className="pt-bill-no">{i.number}</p>
                    <p className={`pt-bill-d ${late ? "is-late" : ""}`}>{i.due_at ? `${late ? "Was due" : "Due"} ${fmtDate(i.due_at)}` : `Sent ${fmtDate(i.issued_at)}`}</p>
                  </div>
                  <p className="pt-bill-v tabular">{formatINR(i.total_paise)}</p>
                  <Link href={`/c/${token}/invoices/${i.id}`} className="btn btn-primary">
                    View and pay
                  </Link>
                </div>
              );
            })}
          </section>
        )}

        {engagements
          .filter((g) => !needsConsent.includes(g))
          .map((g) => {
            const ds = deliverables.filter((d) => d.engagement_id === g.id);
            const cycle = (cycles as RetainerCycle[] | null)?.find((c) => c.engagement_id === g.id && new Date(c.period_start).getTime() <= now && new Date(c.period_end).getTime() > now);
            return (
              <section key={g.id} className="card pt-proj" aria-labelledby={`proj-${g.id}`}>
                <div className="pt-proj-h">
                  <div>
                    <h2 id={`proj-${g.id}`}>{g.title}</h2>
                    <p>
                      {billingLabel(g.billing_type)}
                      {g.billing_type === "retainer" && ` · ${formatINR(g.retainer_amount_paise)} a month`}
                      {g.billing_type === "retainer" && cycle && ` · ${cycle.slots_allowed == null ? `${cycle.slots_used} delivered this month` : `${cycle.slots_used} of ${cycle.slots_allowed} used this month`}`}
                      {g.billing_type === "retainer" && !cycle && g.status !== "cancelled" && " · this month isn't paid yet"}
                    </p>
                  </div>
                  {g.status !== "active" && <StatusBadge status={g.status} />}
                </div>
                {ds.length === 0 ? (
                  <p className="pt-proj-empty">Nothing shared yet. You&apos;ll get an email when the first cut is ready.</p>
                ) : (
                  <ul className="dash-rows pt-vids">
                    {ds.map((d) => {
                      const clickable = d.current_version_id && d.status !== "draft";
                      const poster = d.current_version_id ? posters.get(d.current_version_id) : undefined;
                      return (
                        <li key={d.id} className="pt-vid">
                          <span className={`pt-poster ${d.status === "in_review" ? "is-review" : ""}`} aria-hidden="true">
                            {poster ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img src={poster} alt="" loading="lazy" />
                            ) : (
                              <Icon name={d.unlocked_at ? "unlock" : "play"} size={18} />
                            )}
                          </span>
                          <span className="min-w-0">
                            {clickable ? (
                              <Link href={`/c/${token}/d/${d.id}`} className="dash-stretch pt-vid-t">
                                {d.title}
                              </Link>
                            ) : (
                              <span className="pt-vid-t">{d.title}</span>
                            )}
                            <span className="pt-vid-p tabular">{g.billing_type === "retainer" && !d.price_paise ? "Included in retainer" : formatINR(d.price_paise)}</span>
                          </span>
                          <span className="pt-vid-a">
                            {clientState(d)}
                            {d.unlocked_at && (
                              <a href={`/c/${token}/download/${d.id}`} className="btn btn-primary btn-sm">
                                <Icon name="download" size={14} /> Download
                              </a>
                            )}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </section>
            );
          })}

        {invoices.some((i) => i.status === "paid") && (
          <section aria-labelledby="pt-paid-h">
            <h2 id="pt-paid-h" className="pt-sec-h">
              Paid invoices
            </h2>
            <ul className="card dash-rows pt-paid">
              {invoices
                .filter((i) => i.status === "paid")
                .map((i) => (
                  <li key={i.id}>
                    <Link href={`/c/${token}/invoices/${i.id}`} className="dash-stretch pt-paid-no">
                      {i.number}
                    </Link>
                    <span className="pt-paid-d">Paid {fmtDate(i.paid_at)}</span>
                    <span className="pt-paid-v tabular">{formatINR(i.total_paise)}</span>
                  </li>
                ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
