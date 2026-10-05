import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { EmptyState, Monogram, PageHeader, billingLabel } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import { formatINR } from "@backend/domain/money";
import { dayAgo, requestNow } from "@/lib/time";
import "./clients.css";

export const metadata = { title: "Clients" };

type Row = { types: Map<string, number>; open: number; needs: number; review: number; last: string; link: "live" | "expired" | "none" };

export default async function ClientsPage() {
  const { supabase } = await requireEditor();
  const [{ data: clients }, { data: engagements }, { data: invoices }, { data: delivs }, { data: links }] = await Promise.all([
    supabase.from("clients").select("*").eq("archived", false).order("created_at", { ascending: false }),
    supabase.from("engagements").select("id,client_id,billing_type,status"),
    supabase.from("invoices").select("client_id,total_paise,status").eq("status", "issued"),
    supabase.from("deliverables").select("client_id,status,updated_at"),
    supabase.from("client_access_links").select("client_id,expires_at").is("revoked_at", null),
  ]);
  const now = requestNow();
  const byClient = new Map<string, Row>();
  const row = (id: string, created: string) => {
    let r = byClient.get(id);
    if (!r) byClient.set(id, (r = { types: new Map(), open: 0, needs: 0, review: 0, last: created, link: "none" }));
    return r;
  };
  for (const c of clients ?? []) row(c.id, c.created_at);
  for (const g of engagements ?? []) {
    const r = byClient.get(g.client_id);
    if (r && g.status === "active") r.types.set(g.billing_type, (r.types.get(g.billing_type) ?? 0) + 1);
  }
  for (const i of invoices ?? []) {
    const r = byClient.get(i.client_id);
    if (r) r.open += i.total_paise;
  }
  for (const d of delivs ?? []) {
    const r = byClient.get(d.client_id);
    if (!r) continue;
    if (d.status === "changes_requested") r.needs++;
    if (d.status === "in_review") r.review++;
    if (d.updated_at > r.last) r.last = d.updated_at;
  }
  for (const l of links ?? []) {
    const r = byClient.get(l.client_id);
    if (!r) continue;
    const live = !l.expires_at || new Date(l.expires_at).getTime() > now;
    if (live) r.link = "live";
    else if (r.link === "none") r.link = "expired";
  }

  const list = clients ?? [];
  const outstanding = [...byClient.values()].reduce((a, r) => a + r.open, 0);
  const waiting = [...byClient.values()].reduce((a, r) => a + r.needs, 0);

  return (
    <>
      <PageHeader
        title="Clients"
        description="Everyone you deliver to. Each client gets one private link to all their work with you."
        actions={
          <Link href="/dashboard/clients/new" className="btn btn-primary">
            <Icon name="plus" size={16} weight={2} /> New client
          </Link>
        }
      />
      {list.length === 0 ? (
        <div className="card">
          <EmptyState
            icon="clients"
            title="No clients yet"
            body="Add a client, pick how they pay, and send them a private review link. No more Drive folders."
            action={
              <Link href="/dashboard/clients/new" className="btn btn-primary">
                Add your first client
              </Link>
            }
          />
        </div>
      ) : (
        <section className="card cl-list" aria-labelledby="cl-list-h">
          <div className="cl-list-top">
            <h2 id="cl-list-h">
              {list.length} {list.length === 1 ? "client" : "clients"}
            </h2>
            <p>
              {waiting > 0 && (
                <span className="cl-rec">
                  {waiting} waiting on you<span aria-hidden="true"> · </span>
                </span>
              )}
              <span className="tabular">{formatINR(outstanding)}</span> outstanding
            </p>
          </div>
          <div className="cl-cols" aria-hidden="true">
            <span />
            <span>Client</span>
            <span>Projects</span>
            <span>Status</span>
            <span>Client link</span>
            <span>Last activity</span>
            <span className="text-right">Outstanding</span>
          </div>
          <ul className="dash-rows cl-rows">
            {list.map((c) => {
              const r = byClient.get(c.id)!;
              return (
                <li key={c.id} className="cl-row">
                  <Monogram name={c.name} />
                  <span className="cl-who">
                    <Link href={`/dashboard/clients/${c.id}`} className="dash-stretch cl-name">
                      {c.name}
                    </Link>
                    <span className="cl-sub">{c.company ?? c.email ?? "No company or email yet"}</span>
                  </span>
                  <span className="cl-types">
                    <span className="sr-only">Projects: </span>
                    {r.types.size === 0 ? (
                      <span className="cl-none">No active projects</span>
                    ) : (
                      [...r.types].map(([t, n]) => (
                        <span key={t} className="badge">
                          {billingLabel(t)}
                          {n > 1 && <span className="tabular"> ×{n}</span>}
                        </span>
                      ))
                    )}
                  </span>
                  <span className="cl-state">
                    {r.needs > 0 ? (
                      <span className="cl-flag is-rec">{r.needs === 1 ? "Asked for changes" : `${r.needs} change requests`}</span>
                    ) : r.review > 0 ? (
                      <span className="cl-flag is-review">{r.review === 1 ? "Reviewing a cut" : `Reviewing ${r.review} cuts`}</span>
                    ) : (
                      <span className="cl-flag">Up to date</span>
                    )}
                  </span>
                  <span className={`cl-link is-${r.link}`}>
                    <span className="sr-only">Client link: </span>
                    {r.link === "live" ? "Live" : r.link === "expired" ? "Expired" : "No link"}
                  </span>
                  <span className="cl-last">
                    <span className="sr-only">Last activity: </span>
                    {dayAgo(r.last)}
                  </span>
                  <span className={`cl-owed tabular ${r.open ? "" : "is-zero"}`}>
                    <span className="sr-only">Outstanding: </span>
                    {r.open ? formatINR(r.open) : "-"}
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </>
  );
}
