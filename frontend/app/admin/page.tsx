import Link from "next/link";
import { requirePlatformAdmin } from "@/server/auth";
import { createAdminClient } from "@backend/db/admin";
import { Wordmark } from "@/components/wordmark";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader, Section, Stat, StatusBadge, fmtDate } from "@/components/ui";
import { formatINR } from "@backend/domain/money";
import { siteUrl } from "@backend/domain/tenant";
import { overridePlan, retryJob, setSuspended } from "./actions";

export const metadata = { title: "Platform admin" };

/**
 * Platform admin. Separate from every editor's own dashboard. Reads via the
 * service role after requirePlatformAdmin(); every write is audited.
 * Grant access with: update profiles set is_platform_admin = true where email = '…';
 */
export default async function AdminPage({ searchParams }: PageProps<"/admin">) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase() : "";
  const admin = createAdminClient();
  const [{ data: editors }, { data: subs }, { data: plans }, { data: jobs }, { data: events }, { count: clientCount }, { data: paid }] = await Promise.all([
    admin.from("editors").select("id,slug,display_name,published,suspended,created_at,owner_id").order("created_at", { ascending: false }).limit(500),
    admin.from("editor_subscriptions").select("*"),
    admin.from("plans").select("*"),
    admin.from("processing_jobs").select("*").in("status", ["failed", "processing", "pending"]).order("created_at", { ascending: false }).limit(50),
    admin.from("payment_events").select("*").order("created_at", { ascending: false }).limit(25),
    admin.from("clients").select("id", { count: "exact", head: true }),
    admin.from("invoices").select("total_paise").eq("status", "paid"),
  ]);
  const subBy = new Map((subs ?? []).map((s) => [s.editor_id, s]));
  const price = new Map((plans ?? []).map((p) => [p.key, p.price_paise as number]));
  const active = (subs ?? []).filter((s) => s.status === "active");
  const mrr = active.reduce((a, s) => a + (price.get(s.plan_key) ?? 0), 0);
  const gmv = (paid ?? []).reduce((a, i) => a + i.total_paise, 0);
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  const list = (editors ?? []).filter((e) => !q || e.slug.includes(q) || e.display_name.toLowerCase().includes(q));

  return (
    <div className="min-h-screen bg-canvas-soft">
      <header className="flex h-16 items-center justify-between border-b border-hairline-strong bg-canvas px-6">
        <Wordmark />
        <span className="badge badge-dark">Platform admin</span>
      </header>
      <main className="mx-auto max-w-[1200px] px-4 py-8 md:px-8">
        <PageHeader title="Platform" description="Every editor on Dailies, their plan, and the health of the pipeline." />
        <div className="mb-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="Editors" value={(editors ?? []).length} sub={`${(editors ?? []).filter((e) => e.published).length} published`} />
          <Stat label="Paying" value={active.length} sub={`${(subs ?? []).filter((s) => s.status === "trialing").length} trialing`} />
          <Stat label="MRR" value={formatINR(mrr)} sub="active plans × list price" />
          <Stat label="Client GMV" value={formatINR(gmv)} sub={`${clientCount ?? 0} clients, paid to editors`} />
        </div>

        <Section title="Editors" actions={<form><input name="q" defaultValue={q} placeholder="Search slug or name" className="input h-9 w-56 text-[13px]" /></form>}>
          <div className="overflow-x-auto">
            <table className="table">
              <thead>
                <tr>
                  <th>Editor</th>
                  <th>Plan</th>
                  <th>Joined</th>
                  <th>Override</th>
                  <th />
                </tr>
              </thead>
              <tbody>
                {list.map((e) => {
                  const s = subBy.get(e.id);
                  return (
                    <tr key={e.id}>
                      <td>
                        <a href={siteUrl(e.slug, root, process.env.NEXT_PUBLIC_APP_URL ?? "")} target="_blank" rel="noreferrer" className="font-medium hover:underline">
                          {e.display_name}
                        </a>
                        <p className="font-mono text-[12px] text-body">{e.slug}</p>
                      </td>
                      <td>
                        {s?.plan_key} <StatusBadge status={s?.status ?? "expired"} />
                        {e.suspended && <StatusBadge status="failed" label="Suspended" />}
                      </td>
                      <td className="text-body">{fmtDate(e.created_at)}</td>
                      <td>
                        <ActionForm action={overridePlan.bind(null, e.id)} className="flex items-center gap-1">
                          <select name="plan_key" defaultValue={s?.plan_key} className="input h-8 w-24 px-2 text-[12px]">
                            <option>portfolio</option>
                            <option>studio</option>
                            <option>pro</option>
                          </select>
                          <select name="status" defaultValue={s?.status} className="input h-8 w-24 px-2 text-[12px]">
                            <option>trialing</option>
                            <option>active</option>
                            <option>past_due</option>
                            <option>cancelled</option>
                            <option>expired</option>
                          </select>
                          <input name="days" defaultValue={30} className="input h-8 w-14 px-2 text-[12px]" aria-label="days" />
                          <Submit variant="secondary" className="btn-sm">
                            Set
                          </Submit>
                        </ActionForm>
                      </td>
                      <td>
                        <form action={setSuspended.bind(null, e.id, !e.suspended)}>
                          <button className={`btn btn-sm ${e.suspended ? "btn-secondary" : "btn-danger"}`}>{e.suspended ? "Restore" : "Suspend"}</button>
                        </form>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>

        <div className="grid gap-6 lg:grid-cols-2">
          <Section title="Watermark queue">
            {(jobs ?? []).length === 0 ? (
              <p className="text-[14px] text-body">Queue is empty.</p>
            ) : (
              <ul className="space-y-3 text-[13px]">
                {(jobs ?? []).map((j) => (
                  <li key={j.id} className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <StatusBadge status={j.status} /> <span className="text-body">attempt {j.attempts} · {fmtDate(j.created_at, true)}</span>
                      {j.last_error && <p className="mt-1 truncate font-mono text-[11px] text-error-ink">{j.last_error}</p>}
                    </div>
                    {j.status === "failed" && (
                      <form action={retryJob.bind(null, j.id)}>
                        <button className="btn btn-secondary btn-sm">Retry</button>
                      </form>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Payment events">
            <ul className="space-y-2 text-[13px]">
              {(events ?? []).map((e) => (
                <li key={e.id} className="flex justify-between gap-3">
                  <span className="font-mono">{e.event_type}</span>
                  <span className="text-body">
                    {e.source} · {fmtDate(e.created_at, true)}
                  </span>
                </li>
              ))}
            </ul>
          </Section>
        </div>
        <p className="mt-6 text-[13px] text-body">
          <Link href="/dashboard" className="link">
            Back to my dashboard
          </Link>
        </p>
      </main>
    </div>
  );
}
