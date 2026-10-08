import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { PageHeader, billingLabel } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import { Ledger } from "@/components/desk/ledger";
import { Reel, State, type ReelCut } from "@/components/desk/state";
import { Blank } from "@/components/desk/ascii";
import { formatINR } from "@backend/domain/money";
import { dayAgo, requestNow } from "@/lib/time";
import "./clients.css";

export const metadata = { title: "Clients" };

type Row = { types: Set<string>; owed: number; needs: number; review: number; last: string; link: "live" | "expired" | "none"; cuts: ReelCut[] };

export default async function ClientsPage() {
  const { supabase } = await requireEditor();
  const [{ data: clients }, { data: engagements }, { data: invoices }, { data: delivs }, { data: links }] = await Promise.all([
    supabase.from("clients").select("id,name,company,email,created_at").eq("archived", false),
    supabase.from("engagements").select("client_id,billing_type,status"),
    supabase.from("invoices").select("client_id,total_paise").eq("status", "issued"),
    supabase.from("deliverables").select("id,client_id,status,updated_at").order("created_at"),
    supabase.from("client_access_links").select("client_id,expires_at").is("revoked_at", null),
  ]);
  const now = requestNow();
  const rows = new Map<string, Row>();
  for (const c of clients ?? []) rows.set(c.id, { types: new Set(), owed: 0, needs: 0, review: 0, last: c.created_at, link: "none", cuts: [] });
  for (const g of engagements ?? []) if (g.status === "active") rows.get(g.client_id)?.types.add(g.billing_type);
  for (const i of invoices ?? []) {
    const r = rows.get(i.client_id);
    if (r) r.owed += i.total_paise;
  }
  for (const d of delivs ?? []) {
    const r = rows.get(d.client_id);
    if (!r) continue;
    r.cuts.push({ id: d.id, status: d.status });
    if (d.status === "changes_requested") r.needs++;
    if (d.status === "in_review") r.review++;
    if (d.updated_at > r.last) r.last = d.updated_at;
  }
  for (const l of links ?? []) {
    const r = rows.get(l.client_id);
    if (!r) continue;
    if (!l.expires_at || new Date(l.expires_at).getTime() > now) r.link = "live";
    else if (r.link === "none") r.link = "expired";
  }

  // What needs you first, then what's waiting on the client, then the latest.
  const list = [...(clients ?? [])].sort((a, b) => {
    const x = rows.get(a.id)!, y = rows.get(b.id)!;
    return y.needs - x.needs || y.review - x.review || y.last.localeCompare(x.last);
  });
  const all = [...rows.values()];
  const owed = all.reduce((a, r) => a + r.owed, 0);
  const needs = all.filter((r) => r.needs > 0).length;
  const add = (
    <Link href="/dashboard/clients/new" className="btn btn-primary">
      <Icon name="plus" size={16} weight={2} /> New client
    </Link>
  );

  return (
    <>
      <PageHeader
        title="Clients"
        slate={
          list.length
            ? [
                `${list.length} ${list.length === 1 ? "client" : "clients"}`,
                needs > 0 && (
                  <span className="is-rec">
                    <i aria-hidden="true" />
                    {needs} {needs === 1 ? "needs" : "need"} you
                  </span>
                ),
                <>
                  <b className="num">{formatINR(owed)}</b> outstanding
                </>,
              ]
            : undefined
        }
        actions={list.length ? add : undefined}
      />
      {list.length === 0 ? (
        <Blank
          art="slate"
          title="No clients yet"
          body="Add a client and their first project, then send them one private link. Every cut, note and invoice for them lives behind it, without an account or a Drive folder."
          action={
            <Link href="/dashboard/clients/new" className="btn btn-primary">
              <Icon name="plus" size={16} weight={2} /> Add your first client
            </Link>
          }
        />
      ) : (
        <Ledger label="Clients" keys>
          <table className="ledger cl-table">
            <thead>
              <tr>
                <th scope="col">Client</th>
                <th scope="col">Cuts</th>
                <th scope="col">State</th>
                <th scope="col">Billing</th>
                <th scope="col">Link</th>
                <th scope="col">Last</th>
                <th scope="col" className="is-end">
                  Owed
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((c) => {
                const r = rows.get(c.id)!;
                const href = `/dashboard/clients/${c.id}`;
                return (
                  <tr key={c.id} data-href={href}>
                    <td className="cl-c-who">
                      <div className="ledger-main">
                        <Link href={href} data-row>
                          {c.name}
                        </Link>
                        <span>{c.company ?? c.email ?? ""}</span>
                      </div>
                    </td>
                    <td className="cl-c-cuts">
                      <Reel cuts={r.cuts} />
                    </td>
                    <td className="cl-c-state">
                      {r.needs > 0 ? (
                        <State status="changes_requested" label={r.needs === 1 ? "Asked for changes" : `${r.needs} change requests`} />
                      ) : r.review > 0 ? (
                        <State status="in_review" label={r.review === 1 ? "Reviewing a cut" : `Reviewing ${r.review} cuts`} />
                      ) : (
                        <State status="none" label="Up to date" />
                      )}
                    </td>
                    <td className="cl-c-bill is-meta" data-m="hide">
                      {r.types.size ? [...r.types].map(billingLabel).join(", ") : <span className="text-muted">No active project</span>}
                    </td>
                    <td className="cl-c-link" data-m="hide">
                      <State status={r.link} />
                    </td>
                    <td className="cl-c-last is-meta" data-m="hide">
                      {dayAgo(r.last)}
                    </td>
                    <td className="cl-c-owed is-end">
                      <span className={`num ${r.owed ? "" : "is-zero"}`}>
                        <span className="sr-only">Owed: </span>
                        {r.owed ? formatINR(r.owed) : "-"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </Ledger>
      )}
      {list.length > 0 && (
        <p className="cl-keys" aria-hidden="true">
          <kbd>j</kbd> <kbd>k</kbd> to move, <kbd>↵</kbd> to open
        </p>
      )}
    </>
  );
}
