import Link from "next/link";
import { requireEditor } from "@/server/auth";
import { EmptyState, PageHeader, billingLabel } from "@/components/ui";
import { formatINR } from "@backend/domain/money";

export const metadata = { title: "Clients" };

export default async function ClientsPage() {
  const { supabase } = await requireEditor();
  const [{ data: clients }, { data: engagements }, { data: invoices }] = await Promise.all([
    supabase.from("clients").select("*").eq("archived", false).order("created_at", { ascending: false }),
    supabase.from("engagements").select("id,client_id,billing_type,status"),
    supabase.from("invoices").select("client_id,total_paise,status").eq("status", "issued"),
  ]);
  const byClient = new Map<string, { types: Set<string>; open: number }>();
  for (const g of engagements ?? []) {
    const e = byClient.get(g.client_id) ?? { types: new Set(), open: 0 };
    if (g.status === "active") e.types.add(g.billing_type);
    byClient.set(g.client_id, e);
  }
  for (const i of invoices ?? []) {
    const e = byClient.get(i.client_id) ?? { types: new Set(), open: 0 };
    e.open += i.total_paise;
    byClient.set(i.client_id, e);
  }

  return (
    <>
      <PageHeader title="Clients" description="Everyone you deliver to. Each client gets one private link to all their work with you." actions={<Link href="/dashboard/clients/new" className="btn btn-primary">New client</Link>} />
      {(clients ?? []).length === 0 ? (
        <EmptyState title="No clients yet" body="Add a client, pick how they pay, and send them a private review link. No more Drive folders." action={<Link href="/dashboard/clients/new" className="btn btn-primary">Add your first client</Link>} />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table">
            <thead>
              <tr>
                <th>Client</th>
                <th>Active work</th>
                <th className="text-right">Outstanding</th>
              </tr>
            </thead>
            <tbody>
              {(clients ?? []).map((c) => {
                const s = byClient.get(c.id);
                return (
                  <tr key={c.id}>
                    <td>
                      <Link href={`/dashboard/clients/${c.id}`} className="font-medium hover:underline">
                        {c.name}
                      </Link>
                      <p className="text-[13px] text-body">{[c.company, c.email].filter(Boolean).join(" · ")}</p>
                    </td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {[...(s?.types ?? [])].map((t) => (
                          <span key={t} className="badge">
                            {billingLabel(t)}
                          </span>
                        ))}
                        {!s?.types.size && <span className="text-[13px] text-body">—</span>}
                      </div>
                    </td>
                    <td className="text-right font-medium">{s?.open ? formatINR(s.open) : "—"}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
