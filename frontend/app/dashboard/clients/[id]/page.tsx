import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { currentPortalUrl } from "@backend/delivery/portal";
import { ActionForm, Submit } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { PageHeader, billingLabel, fmtDate } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import { Ledger } from "@/components/desk/ledger";
import { Reel, State } from "@/components/desk/state";
import { Confirm } from "@/components/desk/confirm";
import { DeskForm } from "@/components/desk/desk-form";
import { formatINR } from "@backend/domain/money";
import type { Client, Deliverable, Engagement, Invoice } from "@backend/db/types";
import { addEngagement, emailPortalLink, issuePortalLink, revokeLinks, updateClient } from "../actions";
import { EngagementFields } from "../engagement-fields";
import { requestNow } from "@/lib/time";
import "../clients.css";

export default async function ClientPage({ params }: PageProps<"/dashboard/clients/[id]">) {
  const { id } = await params;
  const { supabase, editor } = await requireEditor();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle<Client>();
  if (!client) notFound();
  const [{ data: engagements }, { data: invoices }, portal, { data: delivs }] = await Promise.all([
    supabase.from("engagements").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("invoices").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    currentPortalUrl(id),
    supabase.from("deliverables").select("id,engagement_id,title,status,unlocked_at").eq("client_id", id).order("created_at"),
  ]);
  const projects = (engagements ?? []) as Engagement[];
  const bills = (invoices ?? []) as Invoice[];
  const videos = (delivs ?? []) as Pick<Deliverable, "id" | "engagement_id" | "title" | "status" | "unlocked_at">[];
  const changes = videos.filter((d) => d.status === "changes_requested");
  const open = bills.filter((i) => i.status === "issued");
  const owed = open.reduce((a, i) => a + i.total_paise, 0);
  const now = requestNow();
  const late = (i: Invoice) => !!i.due_at && new Date(i.due_at).getTime() < now;
  const host = portal?.url.replace(/^https?:\/\//, "");
  const defaults = { overage: editor.default_overage_policy, rollover: editor.default_rollover_policy, cancel: editor.default_cancel_policy };

  return (
    <>
      <PageHeader
        title={client.name}
        back={{ href: "/dashboard/clients", label: "Clients" }}
        slate={[
          changes.length > 0 && (
            <span className="is-rec">
              <i aria-hidden="true" />
              {changes.length} {changes.length === 1 ? "cut needs" : "cuts need"} you
            </span>
          ),
          `${projects.length} ${projects.length === 1 ? "project" : "projects"}`,
          owed > 0 && (
            <>
              <b className="num">{formatINR(owed)}</b> outstanding
            </>
          ),
          `Since ${fmtDate(client.created_at)}`,
        ]}
        actions={
          portal ? (
            <a href={portal.url} target="_blank" rel="noreferrer" className="qbtn">
              Open as client <Icon name="external" size={14} />
            </a>
          ) : undefined
        }
      />

      <div className="sheet">
        {(changes.length > 0 || open.length > 0) && (
          <section aria-labelledby="cl-needs-h">
            <div className="sheet-k">
              <h2 id="cl-needs-h" className="cap">
                Needs you
              </h2>
            </div>
            <Ledger label="What needs you">
              <table className="ledger cl-needs">
                <tbody>
                  {changes.map((d) => (
                    <tr key={d.id} data-href={`/dashboard/deliverables/${d.id}`}>
                      <td>
                        <div className="ledger-main">
                          <Link href={`/dashboard/deliverables/${d.id}`} data-row>
                            {d.title}
                          </Link>
                        </div>
                      </td>
                      <td className="is-fit">
                        <State status="changes_requested" label="Asked for changes" />
                      </td>
                      <td className="is-end is-fit" data-m="hide" />
                    </tr>
                  ))}
                  {open.map((i) => (
                    <tr key={i.id} data-href={`/dashboard/invoices/${i.id}`}>
                      <td>
                        <div className="ledger-main">
                          <Link href={`/dashboard/invoices/${i.id}`} data-row className="num">
                            {i.number}
                          </Link>
                          <span>{i.due_at ? `${late(i) ? "Was due" : "Due"} ${fmtDate(i.due_at)}` : `Issued ${fmtDate(i.issued_at)}`}</span>
                        </div>
                      </td>
                      <td className="is-fit">
                        <State status={late(i) ? "overdue" : "issued"} label={late(i) ? "Overdue" : "Waiting for payment"} />
                      </td>
                      <td className="is-end is-fit">
                        <span className="num">{formatINR(i.total_paise)}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Ledger>
          </section>
        )}

        <section aria-labelledby="cl-link-h">
          <div className="sheet-k">
            <h2 id="cl-link-h" className="cap">
              Client link
            </h2>
            <p>One private link to every cut, note and invoice you have for {client.name}, without an account.</p>
          </div>
          <div className="cl-link">
            {portal ? (
              <>
                <div className="cl-url">
                  <State status="live" className="cl-url-st" />
                  <code title={portal.url}>{host}</code>
                  <CopyButton value={portal.url} />
                </div>
                <p className="cl-url-meta">
                  {portal.expires_at ? `Works until ${fmtDate(portal.expires_at)}` : "Works until you revoke it"}
                  {client.email ? `. Goes to ${client.email}.` : "."}
                </p>
                <div className="qrow">
                  <a href={portal.url} target="_blank" rel="noreferrer" className="qbtn">
                    <Icon name="external" size={15} /> Open as client
                  </a>
                  {client.email && (
                    <ActionForm action={emailPortalLink.bind(null, client.id)} className="contents">
                      <Submit variant="quiet" pendingLabel="Sending…">
                        <Icon name="mail" size={15} /> Email it again
                      </Submit>
                    </ActionForm>
                  )}
                  <details className="cl-more">
                    <summary className="qbtn">
                      <Icon name="retainer" size={15} /> Replace with a new link
                    </summary>
                    <LinkForm clientId={client.id} email={client.email} replace />
                  </details>
                  <Confirm action={revokeLinks.bind(null, client.id)} label="Revoke" question="Stop this link working?" yes="Revoke link" icon="close" />
                </div>
              </>
            ) : (
              <LinkForm clientId={client.id} email={client.email} />
            )}
          </div>
        </section>

        <section aria-labelledby="cl-projects-h">
          <div className="sheet-k">
            <h2 id="cl-projects-h" className="cap">
              Projects
            </h2>
            <p>Each project is billed its own way: one-time, a monthly retainer, or an open tab.</p>
          </div>
          <div className="cl-stack">
            {projects.length > 0 && (
              <Ledger label="Projects">
                <table className="ledger cl-projects">
                  <thead>
                    <tr>
                      <th scope="col">Project</th>
                      <th scope="col">Billing</th>
                      <th scope="col">Cuts</th>
                      <th scope="col" className="is-end">
                        State
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {projects.map((g) => {
                      const vs = videos.filter((d) => d.engagement_id === g.id);
                      const href = `/dashboard/engagements/${g.id}`;
                      return (
                        <tr key={g.id} data-href={href}>
                          <td>
                            <div className="ledger-main">
                              <Link href={href} data-row>
                                {g.title}
                              </Link>
                            </div>
                          </td>
                          <td className="is-meta" data-m="hide">
                            {billingLabel(g.billing_type)}
                            {g.billing_type === "retainer" && (
                              <span className="text-muted">
                                {" "}
                                · <span className="num">{formatINR(g.retainer_amount_paise)}</span>/mo
                              </span>
                            )}
                          </td>
                          <td>
                            <Reel cuts={vs} />
                          </td>
                          <td className="is-end">
                            <State status={g.status} />
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </Ledger>
            )}
            <details className="cl-add" open={projects.length === 0}>
              <summary className="qbtn">
                <Icon name="plus" size={15} weight={2} /> {projects.length ? "Add a project" : "Add their first project"}
              </summary>
              <ActionForm action={addEngagement.bind(null, client.id)} className="cl-add-form">
                <EngagementFields defaults={defaults} />
                <div>
                  <Submit>Add project</Submit>
                </div>
              </ActionForm>
            </details>
          </div>
        </section>

        <section aria-labelledby="cl-inv-h">
          <div className="sheet-k">
            <h2 id="cl-inv-h" className="cap">
              Invoices
            </h2>
            <p>Raised when a cut is approved, a retainer month starts, or you bill an open tab.</p>
          </div>
          {bills.length === 0 ? (
            <p className="cl-none">No invoices yet.</p>
          ) : (
            <Ledger label="Invoices">
              <table className="ledger cl-invoices">
                <thead>
                  <tr>
                    <th scope="col">Number</th>
                    <th scope="col">Issued</th>
                    <th scope="col">State</th>
                    <th scope="col" className="is-end">
                      Amount
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {bills.map((i) => {
                    const href = `/dashboard/invoices/${i.id}`;
                    const status = i.status === "issued" && late(i) ? "overdue" : i.status;
                    return (
                      <tr key={i.id} data-href={href}>
                        <td>
                          <div className="ledger-main">
                            <Link href={href} data-row className="num">
                              {i.number}
                            </Link>
                          </div>
                        </td>
                        <td className="is-meta" data-m="hide">
                          {i.issued_at ? fmtDate(i.issued_at) : "Not issued"}
                        </td>
                        <td>
                          <State status={status} />
                        </td>
                        <td className="is-end">
                          <span className={`num ${i.status === "void" ? "is-zero" : ""}`}>{formatINR(i.total_paise)}</span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </Ledger>
          )}
        </section>

        <section aria-labelledby="cl-details-h">
          <div className="sheet-k">
            <h2 id="cl-details-h" className="cap">
              Details
            </h2>
            <p>Click any line to change it. Notes are private to you.</p>
          </div>
          <DeskForm action={updateClient.bind(null, client.id)} className="fields">
            <div className="fld">
              <label htmlFor="name">Name</label>
              <input id="name" name="name" defaultValue={client.name} required maxLength={120} className="fld-in" autoComplete="off" />
            </div>
            <div className="fld">
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" defaultValue={client.email ?? ""} placeholder="Where links and invoices go" className="fld-in" autoComplete="off" />
            </div>
            <div className="fld">
              <label htmlFor="company">Company</label>
              <input id="company" name="company" defaultValue={client.company ?? ""} placeholder="-" className="fld-in" autoComplete="off" />
            </div>
            <div className="fld">
              <label htmlFor="phone">Phone</label>
              <input id="phone" name="phone" type="tel" defaultValue={client.phone ?? ""} placeholder="-" className="fld-in num" autoComplete="off" />
            </div>
            <div className="fld">
              <label htmlFor="notes">Private notes</label>
              <textarea id="notes" name="notes" defaultValue={client.notes ?? ""} rows={3} placeholder="Anything you want to remember about working with them" className="fld-in" />
            </div>
          </DeskForm>
        </section>
      </div>
    </>
  );
}

/** Create (or replace) the client's link, and optionally email it. */
function LinkForm({ clientId, email, replace = false }: { clientId: string; email: string | null; replace?: boolean }) {
  return (
    <ActionForm action={issuePortalLink.bind(null, clientId)} className="cl-link-form">
      {!replace && <p className="cl-none">No live link. Create one and send it: they see every cut, note and invoice in one place.</p>}
      <div className="cl-link-row">
        <label className="cl-sel">
          <span>Works for</span>
          <select name="expires" defaultValue="90">
            <option value="7">7 days</option>
            <option value="30">30 days</option>
            <option value="90">90 days</option>
            <option value="0">Until revoked</option>
          </select>
        </label>
        {email && (
          <label className="cl-tick">
            <input type="checkbox" name="send" defaultChecked className="check" />
            <span>
              Email it to <b>{email}</b>
            </span>
          </label>
        )}
        <Submit variant={replace ? "secondary" : "primary"} pendingLabel="Creating…">
          {replace ? "Replace link" : "Create link"}
        </Submit>
      </div>
      {replace && <p className="cl-url-meta">The current link stops working as soon as the new one exists.</p>}
    </ActionForm>
  );
}
