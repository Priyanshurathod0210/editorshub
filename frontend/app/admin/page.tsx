import { requirePlatformAdmin } from "@/server/auth";
import { createAdminClient } from "@backend/db/admin";
import { Icon } from "@/components/icons/icon";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader, Section, StatusBadge, fmtDate } from "@/components/ui";
import { formatINR } from "@backend/domain/money";
import { siteUrl } from "@backend/domain/tenant";
import { overridePlan, retryJob, setSuspended } from "./actions";
import { ErrorsSection, ProblemsSection, type ErrorRow, type ProblemRow } from "./reports";
import { AdminTop } from "./admin-top";
import "./admin.css";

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
  const [{ data: editors }, { data: subs }, { data: plans }, { data: jobs }, { data: events }, { count: clientCount }, { data: paid }, { data: problems }, { data: errors }, { count: waiting }] = await Promise.all([
    admin.from("editors").select("id,slug,display_name,published,suspended,created_at,owner_id").order("created_at", { ascending: false }).limit(500),
    admin.from("editor_subscriptions").select("*"),
    admin.from("plans").select("*"),
    admin.from("processing_jobs").select("*").in("status", ["failed", "processing", "pending"]).order("created_at", { ascending: false }).limit(50),
    admin.from("payment_events").select("*").order("created_at", { ascending: false }).limit(25),
    admin.from("clients").select("id", { count: "exact", head: true }),
    admin.from("invoices").select("total_paise").eq("status", "paid"),
    admin.from("feedback_reports").select("id,editor_id,path,message,user_agent,status,created_at,resolved_at").order("created_at", { ascending: false }).limit(100),
    admin.from("error_events").select("*").order("resolved").order("last_seen", { ascending: false }).limit(100),
    admin.from("early_access_requests").select("id", { count: "exact", head: true }).eq("status", "requested"),
  ]);
  const editorBy = new Map((editors ?? []).map((e) => [e.id as string, { slug: e.slug as string, display_name: e.display_name as string }]));
  const subBy = new Map((subs ?? []).map((s) => [s.editor_id, s]));
  const price = new Map((plans ?? []).map((p) => [p.key, p.price_paise as number]));
  const active = (subs ?? []).filter((s) => s.status === "active");
  const mrr = active.reduce((a, s) => a + (price.get(s.plan_key) ?? 0), 0);
  const gmv = (paid ?? []).reduce((a, i) => a + i.total_paise, 0);
  const root = process.env.NEXT_PUBLIC_ROOT_DOMAIN ?? "localhost:3000";
  const list = (editors ?? []).filter((e) => !q || e.slug.includes(q) || e.display_name.toLowerCase().includes(q));

  const failed = (jobs ?? []).filter((j) => j.status === "failed").length;

  return (
    <div className="pa">
      <AdminTop active="platform" waiting={waiting ?? 0} />
      <main className="pa-main" id="main">
        <PageHeader title="Platform" description="Every editor on Dailie, their plan, and the health of the pipeline." />
        <div className="card pa-figs">
          <div className="pa-fig">
            <p className="pa-fig-k">Editors</p>
            <p className="pa-fig-v tabular">{(editors ?? []).length}</p>
            <p className="pa-fig-s">{(editors ?? []).filter((e) => e.published).length} published</p>
          </div>
          <div className="pa-fig">
            <p className="pa-fig-k">Paying</p>
            <p className="pa-fig-v tabular">{active.length}</p>
            <p className="pa-fig-s">{(subs ?? []).filter((s) => s.status === "trialing").length} trialing</p>
          </div>
          <div className="pa-fig">
            <p className="pa-fig-k">MRR</p>
            <p className="pa-fig-v tabular">{formatINR(mrr)}</p>
            <p className="pa-fig-s">Active plans at list price</p>
          </div>
          <div className="pa-fig">
            <p className="pa-fig-k">Client GMV</p>
            <p className="pa-fig-v tabular">{formatINR(gmv)}</p>
            <p className="pa-fig-s">{clientCount ?? 0} clients, paid to editors</p>
          </div>
        </div>

        <div className="pa-cols pa-cols-gap">
          <ProblemsSection rows={(problems ?? []) as ProblemRow[]} editors={editorBy} />
          <ErrorsSection rows={(errors ?? []) as ErrorRow[]} editors={editorBy} />
        </div>

        <Section
          title="Editors"
          icon="clients"
          description={q ? `${list.length} matching "${q}"` : `${list.length} newest first`}
          actions={
            <form className="pa-search" role="search">
              <Icon name="search" size={15} />
              <input name="q" defaultValue={q} placeholder="Search slug or name" aria-label="Search editors" className="input" />
            </form>
          }
        >
          <div className="pa-table">
            <table className="table">
              <thead>
                <tr>
                  <th>Editor</th>
                  <th>Plan</th>
                  <th>Joined</th>
                  <th>Override plan</th>
                  <th className="text-right">Access</th>
                </tr>
              </thead>
              <tbody>
                {list.map((e) => {
                  const s = subBy.get(e.id);
                  return (
                    <tr key={e.id} className={e.suspended ? "pa-row-off" : ""}>
                      <td>
                        <span className="pa-ed">
                          <a href={siteUrl(e.slug, root, process.env.NEXT_PUBLIC_APP_URL ?? "")} target="_blank" rel="noreferrer">
                            {e.display_name}
                          </a>
                          <span>{e.slug}</span>
                        </span>
                      </td>
                      <td>
                        <span className="pa-plan">
                          <b>{s?.plan_key ?? "none"}</b>
                          <StatusBadge status={s?.status ?? "expired"} />
                          {e.suspended && <StatusBadge status="failed" label="Suspended" />}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-body">{fmtDate(e.created_at)}</td>
                      <td>
                        <ActionForm action={overridePlan.bind(null, e.id)} className="pa-ov">
                          <select name="plan_key" defaultValue={s?.plan_key} className="input" aria-label={`Plan for ${e.display_name}`}>
                            <option>portfolio</option>
                            <option>studio</option>
                            <option>pro</option>
                          </select>
                          <select name="status" defaultValue={s?.status} className="input" aria-label={`Status for ${e.display_name}`}>
                            <option>trialing</option>
                            <option>active</option>
                            <option>past_due</option>
                            <option>cancelled</option>
                            <option>expired</option>
                          </select>
                          <input name="days" defaultValue={30} className="input tabular" aria-label="Days" title="Days" />
                          <Submit variant="secondary" className="btn-sm">
                            Set
                          </Submit>
                        </ActionForm>
                      </td>
                      <td className="text-right">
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

        <div className="pa-cols">
          <Section title="Watermark queue" icon="watermark" description={(jobs ?? []).length ? `${(jobs ?? []).length} in the queue${failed ? `, ${failed} failed` : ""}` : undefined}>
            {(jobs ?? []).length === 0 ? (
              <p className="pa-quiet">Queue is empty.</p>
            ) : (
              <ul className="pa-jobs">
                {(jobs ?? []).map((j) => (
                  <li key={j.id} className={j.status === "failed" ? "is-failed" : ""}>
                    <div className="pa-job-m">
                      <StatusBadge status={j.status} />
                      <span>
                        Attempt {j.attempts} · {fmtDate(j.created_at, true)}
                      </span>
                    </div>
                    {j.status === "failed" ? (
                      <form action={retryJob.bind(null, j.id)}>
                        <button className="btn btn-secondary btn-sm">Retry</button>
                      </form>
                    ) : (
                      <span />
                    )}
                    {j.last_error && <p className="pa-job-err">{j.last_error}</p>}
                  </li>
                ))}
              </ul>
            )}
          </Section>
          <Section title="Payment events" icon="rupee" description="The latest 25, from checkouts, webhooks and offline records.">
            {(events ?? []).length === 0 ? (
              <p className="pa-quiet">No payment events yet.</p>
            ) : (
              <ul className="pa-events">
                {(events ?? []).map((e) => (
                  <li key={e.id}>
                    <span className={`pa-ev-t ${/fail|halt/.test(e.event_type) ? "is-bad" : ""}`}>{e.event_type}</span>
                    <span className="pa-ev-v tabular">{e.amount_paise != null ? formatINR(e.amount_paise) : ""}</span>
                    <span className="pa-ev-s">
                      {e.source} · {fmtDate(e.created_at, true)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Section>
        </div>
      </main>
    </div>
  );
}
