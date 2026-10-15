import { requirePlatformAdmin } from "@/server/auth";
import { createAdminClient } from "@backend/db/admin";
import { env } from "@backend/config/env";
import { Icon } from "@/components/icons/icon";
import { ActionForm, Submit } from "@/components/action-form";
import { Segmented } from "@/components/dash/segmented";
import { PageHeader, Section, StatusBadge, fmtDate } from "@/components/ui";
import { AdminTop } from "../admin-top";
import { approveEmail, disableCode, reviewRequest } from "./actions";
import { CodeForm } from "./code-form";
import "../admin.css";

export const metadata = { title: "Early access" };

type Request = {
  id: string;
  email: string;
  name: string | null;
  edits: string | null;
  source: string;
  status: "requested" | "approved" | "declined";
  created_at: string;
  approved_at: string | null;
  signed_up_at: string | null;
};
type Code = { id: string; hint: string; label: string | null; max_uses: number; uses: number; expires_at: string | null; disabled_at: string | null; created_at: string };

const FILTERS = ["requested", "approved", "declined", "all"] as const;
type Filter = (typeof FILTERS)[number];
const FILTER_LABEL: Record<Filter, string> = { requested: "Waiting", approved: "Approved", declined: "Declined", all: "All" };
const STATUS_BADGE = { requested: { s: "pending", l: "Requested" }, approved: { s: "approved", l: "Approved" }, declined: { s: "failed", l: "Declined" } } as const;

function codeState(c: Code) {
  if (c.disabled_at) return { s: "cancelled", l: "Disabled" };
  if (c.expires_at && new Date(c.expires_at).getTime() <= Date.now()) return { s: "expired", l: "Expired" };
  if (c.uses >= c.max_uses) return { s: "closed", l: "Used up" };
  return { s: "active", l: "Active" };
}

/**
 * Who asked for early access, who is approved, and the codes that let people
 * in. Reads with the service role after requirePlatformAdmin(); every write
 * is audited (actions.ts). Approving sends no email.
 */
export default async function EarlyAccessAdmin({ searchParams }: PageProps<"/admin/early-access">) {
  await requirePlatformAdmin();
  const sp = await searchParams;
  const filter: Filter = FILTERS.includes(sp.status as Filter) ? (sp.status as Filter) : "requested";
  const q = typeof sp.q === "string" ? sp.q.trim().toLowerCase().slice(0, 120) : "";
  const admin = createAdminClient();
  const count = (status: string) => admin.from("early_access_requests").select("id", { count: "exact", head: true }).eq("status", status);
  let list = admin.from("early_access_requests").select("id,email,name,edits,source,status,created_at,approved_at,signed_up_at").order("created_at", { ascending: false }).limit(500);
  if (filter !== "all") list = list.eq("status", filter);
  if (q) list = list.ilike("email", `%${q.replace(/[%_\\]/g, "\\$&")}%`);
  const [requested, approved, declined, joined, { data: rows, error }, { data: codes }] = await Promise.all([
    count("requested"),
    count("approved"),
    count("declined"),
    admin.from("early_access_requests").select("id", { count: "exact", head: true }).not("signed_up_at", "is", null),
    list,
    admin.from("early_access_codes").select("id,hint,label,max_uses,uses,expires_at,disabled_at,created_at").order("created_at", { ascending: false }).limit(200),
  ]);
  const n = { requested: requested.count ?? 0, approved: approved.count ?? 0, declined: declined.count ?? 0 };
  const requests = (rows ?? []) as Request[];
  const gate = env.earlyAccess();
  const href = (f: Filter) => `/admin/early-access?status=${f}${q ? `&q=${encodeURIComponent(q)}` : ""}`;

  return (
    <div className="pa">
      <AdminTop active="early-access" waiting={n.requested} />
      <main className="pa-main" id="main">
        <PageHeader
          title="Early access"
          description="Who asked to join, who is approved, and the codes that let people in. Approving sends no email: an approved address can sign up right away."
        />
        {error && (
          <p className="note note-warn pa-ea-warn">
            Early access tables aren&apos;t in the database yet. Run migration 0009 (npm run db:push) and reload.
          </p>
        )}
        <div className="card pa-figs">
          <div className="pa-fig">
            <p className="pa-fig-k">Waiting</p>
            <p className="pa-fig-v tabular">{n.requested}</p>
            <p className="pa-fig-s">Asked, not reviewed yet</p>
          </div>
          <div className="pa-fig">
            <p className="pa-fig-k">Approved</p>
            <p className="pa-fig-v tabular">{n.approved}</p>
            <p className="pa-fig-s">{joined.count ?? 0} have signed up</p>
          </div>
          <div className="pa-fig">
            <p className="pa-fig-k">Declined</p>
            <p className="pa-fig-v tabular">{n.declined}</p>
            <p className="pa-fig-s">Still on file</p>
          </div>
          <div className="pa-fig">
            <p className="pa-fig-k">Gate</p>
            <p className="pa-fig-v">{gate ? "On" : "Off"}</p>
            <p className="pa-fig-s">{gate ? "New accounts need approval or a code" : "Anyone can sign up (EARLY_ACCESS=off)"}</p>
          </div>
        </div>

        <Section
          title="Requests"
          icon="clients"
          description={`${requests.length}${requests.length === 500 ? "+" : ""} ${filter === "all" ? "in total" : FILTER_LABEL[filter].toLowerCase()}${q ? ` matching "${q}"` : ""}, newest first`}
          actions={
            <form className="pa-search" role="search">
              <input type="hidden" name="status" value={filter} />
              <Icon name="search" size={15} />
              <input name="q" defaultValue={q} placeholder="Search email" aria-label="Search requests by email" className="input" />
            </form>
          }
        >
          <div className="pa-ea-bar">
            <Segmented
              label="Filter requests"
              active={href(filter)}
              items={FILTERS.map((f) => ({ href: href(f), label: FILTER_LABEL[f], count: f === "all" ? n.requested + n.approved + n.declined : n[f] }))}
            />
            <ActionForm action={approveEmail} className="pa-ea-add" resetOnSuccess>
              <input name="email" type="email" required placeholder="Approve an email directly" aria-label="Email to approve" className="input" />
              <Submit variant="secondary" className="btn-sm" pendingLabel="Approving…">
                Approve
              </Submit>
            </ActionForm>
          </div>
          {requests.length === 0 ? (
            <p className="pa-quiet">{q ? "No requests match that search." : filter === "requested" ? "Nobody is waiting. New requests from the landing page and blocked sign-ins land here." : "Nothing here yet."}</p>
          ) : (
            <div className="pa-table">
              <table className="table pa-ea-table">
                <thead>
                  <tr>
                    <th>Email</th>
                    <th>Cuts</th>
                    <th>Source</th>
                    <th>Asked</th>
                    <th>Status</th>
                    <th className="text-right">Decision</th>
                  </tr>
                </thead>
                <tbody>
                  {requests.map((r) => (
                    <tr key={r.id}>
                      <td>
                        <span className="pa-ed">
                          <b className="pa-ea-email">{r.email}</b>
                          <span>{r.name || "No name given"}</span>
                        </span>
                      </td>
                      <td className="pa-ea-cuts">{r.edits || <span className="text-muted">-</span>}</td>
                      <td className="whitespace-nowrap text-body">{r.source}</td>
                      <td className="whitespace-nowrap text-body">{fmtDate(r.created_at)}</td>
                      <td>
                        <span className="pa-plan">
                          <StatusBadge status={STATUS_BADGE[r.status].s} label={STATUS_BADGE[r.status].l} />
                          {r.signed_up_at && <StatusBadge status="active" label="Signed up" />}
                        </span>
                      </td>
                      <td className="text-right">
                        <span className="pa-ea-acts">
                          {r.status !== "approved" && (
                            <form action={reviewRequest.bind(null, r.id, "approved")}>
                              <button className="btn btn-primary btn-sm">Approve</button>
                            </form>
                          )}
                          {r.status !== "declined" && !r.signed_up_at && (
                            <form action={reviewRequest.bind(null, r.id, "declined")}>
                              <button className="btn btn-secondary btn-sm">Decline</button>
                            </form>
                          )}
                          {r.status === "approved" && !r.signed_up_at && <span className="pa-ea-hint">Can sign up now</span>}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Section>

        <Section title="Codes" icon="unlock" description="A code lets whoever has it create an account with their own email, up to its number of uses.">
          <CodeForm />
          {(codes ?? []).length === 0 ? (
            <p className="pa-quiet pa-ea-gap">No codes yet.</p>
          ) : (
            <div className="pa-table pa-ea-gap">
              <table className="table pa-ea-table">
                <thead>
                  <tr>
                    <th>Code</th>
                    <th>Label</th>
                    <th className="text-right">Used</th>
                    <th>Expires</th>
                    <th>Status</th>
                    <th className="text-right" />
                  </tr>
                </thead>
                <tbody>
                  {((codes ?? []) as Code[]).map((c) => {
                    const st = codeState(c);
                    return (
                      <tr key={c.id} className={st.l === "Active" ? "" : "pa-ea-off"}>
                        <td className="font-mono whitespace-nowrap">•••••-•{c.hint}</td>
                        <td>{c.label || <span className="text-muted">-</span>}</td>
                        <td className="text-right font-mono tabular">
                          {c.uses} / {c.max_uses}
                        </td>
                        <td className="whitespace-nowrap text-body">{c.expires_at ? fmtDate(c.expires_at) : "Never"}</td>
                        <td>
                          <StatusBadge status={st.s} label={st.l} />
                        </td>
                        <td className="text-right">
                          {!c.disabled_at && (
                            <form action={disableCode.bind(null, c.id)}>
                              <button className="btn btn-danger btn-sm">Disable</button>
                            </form>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </Section>
      </main>
    </div>
  );
}
