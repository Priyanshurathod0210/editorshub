import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { currentPortalUrl } from "@backend/delivery/portal";
import { ActionForm, Submit } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { Disclose, Field, Monogram, PageHeader, Section, StatusBadge, billingLabel, fmtDate } from "@/components/ui";
import { DepthIcon } from "@/components/icons/depth-icon";
import { Icon } from "@/components/icons/icon";
import { formatINR } from "@backend/domain/money";
import type { Client, Deliverable, Engagement, Invoice } from "@backend/db/types";
import { addEngagement, emailPortalLink, issuePortalLink, revokeLinks, updateClient } from "../actions";
import { EngagementFields } from "../engagement-fields";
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
  const first = client.name.split(" ")[0];

  return (
    <>
      <PageHeader
        title={
          <span className="cl-head">
            <Monogram name={client.name} large />
            <span>{client.name}</span>
          </span>
        }
        description={[client.company, client.email].filter(Boolean).join(" · ") || undefined}
        back={{ href: "/dashboard/clients", label: "Clients" }}
        actions={
          portal ? (
            <a href={portal.url} target="_blank" rel="noreferrer" className="btn btn-secondary">
              Open as client <Icon name="external" size={14} />
            </a>
          ) : undefined
        }
      />

      <div className="dash-split">
        <div className="dash-split-main">
          {(changes.length > 0 || open.length > 0) && (
            <section aria-labelledby="cl-needs-h">
              <h2 id="cl-needs-h" className="sr-only">
                Needs attention
              </h2>
              <div className="cl-needs">
                {changes.map((d) => (
                  <Link key={d.id} href={`/dashboard/deliverables/${d.id}`} className="cl-need is-rec">
                    <span className="cl-need-i" aria-hidden="true">
                      <Icon name="note" size={16} />
                    </span>
                    <span className="min-w-0">
                      <span className="cl-need-t">{d.title}</span>
                      <span className="cl-need-c">{first} asked for changes</span>
                    </span>
                    <StatusBadge status="changes_requested" />
                    <Icon name="arrow" size={16} className="cl-need-go" />
                  </Link>
                ))}
                {open.map((i) => (
                  <Link key={i.id} href={`/dashboard/invoices/${i.id}`} className="cl-need">
                    <span className="cl-need-i" aria-hidden="true">
                      <Icon name="invoices" size={16} />
                    </span>
                    <span className="min-w-0">
                      <span className="cl-need-t">
                        <span className="font-mono text-[13px]">{i.number}</span> waiting for payment
                      </span>
                      <span className="cl-need-c">{i.due_at ? `Due ${fmtDate(i.due_at)}` : `Issued ${fmtDate(i.issued_at)}`}</span>
                    </span>
                    <span className="cl-need-v tabular">{formatINR(i.total_paise)}</span>
                    <Icon name="arrow" size={16} className="cl-need-go" />
                  </Link>
                ))}
              </div>
            </section>
          )}

          <Section title="Projects" icon="work" description={projects.length ? undefined : "Each project has its own billing: one-time, a monthly retainer, or an open tab."}>
            {projects.length > 0 && (
              <ul className="dash-rows cl-projects mb-5">
                {projects.map((g) => {
                  const vs = videos.filter((d) => d.engagement_id === g.id);
                  const approved = vs.filter((d) => d.status === "approved").length;
                  return (
                    <li key={g.id}>
                      <span className="min-w-0">
                        <Link href={`/dashboard/engagements/${g.id}`} className="dash-stretch cl-p-name">
                          {g.title}
                        </Link>
                        <span className="cl-p-sub">
                          {billingLabel(g.billing_type)}
                          {g.billing_type === "retainer" && ` · ${formatINR(g.retainer_amount_paise)} a month${g.slots_per_cycle ? ` · ${g.slots_per_cycle} videos` : ""}`}
                        </span>
                      </span>
                      <span className="cl-progress">
                        {vs.length > 0 && (
                          <span className="cl-reel" aria-hidden="true">
                            {vs.map((d) => (
                              <i key={d.id} className={d.status === "approved" ? "is-done" : d.status === "changes_requested" ? "is-rec" : d.status === "in_review" ? "is-review" : ""} />
                            ))}
                          </span>
                        )}
                        <span className="tabular">{vs.length === 0 ? "No videos yet" : `${approved} of ${vs.length} approved`}</span>
                      </span>
                      <StatusBadge status={g.status} />
                    </li>
                  );
                })}
              </ul>
            )}
            <Disclose title={projects.length ? "Add another project" : "Add a project"} open={projects.length === 0}>
              <ActionForm action={addEngagement.bind(null, client.id)} className="space-y-5">
                <EngagementFields defaults={{ overage: editor.default_overage_policy, rollover: editor.default_rollover_policy, cancel: editor.default_cancel_policy }} />
                <Submit>Add project</Submit>
              </ActionForm>
            </Disclose>
          </Section>

          <Section title="Invoices" icon="invoices">
            {bills.length === 0 ? (
              <p className="text-[14px] text-body">No invoices yet. They&apos;re raised for you when {first} approves a cut, a retainer month starts, or you bill an open tab.</p>
            ) : (
              <ul className="dash-rows cl-inv">
                {bills.map((i) => (
                  <li key={i.id}>
                    <Link href={`/dashboard/invoices/${i.id}`} className="dash-stretch cl-inv-no">
                      {i.number}
                    </Link>
                    <span className="cl-inv-d">{i.issued_at ? `Issued ${fmtDate(i.issued_at)}` : "Not issued"}</span>
                    <StatusBadge status={i.status} />
                    <span className="cl-inv-v tabular">{formatINR(i.total_paise)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Section>

        </div>

        <aside className="dash-split-rail" aria-label="Client link and contact">
          <section className="card cl-portal" aria-labelledby="cl-portal-h">
            <div className="cl-portal-h">
              <h2 id="cl-portal-h">
                <DepthIcon name="globe" size={17} /> Client link
              </h2>
              <span className={`cl-live ${portal ? "" : "is-off"}`}>{portal ? "Live" : "Off"}</span>
            </div>
            <p className="cl-portal-b">One private link to everything you deliver to {first}, across every project and billing type.</p>
            {portal ? (
              <>
                <div className="cl-url">
                  <code title={portal.url}>{portal.url.replace(/^https?:\/\//, "")}</code>
                  <CopyButton value={portal.url} />
                </div>
                <div className="cl-portal-meta">
                  <span>{portal.expires_at ? `Expires ${fmtDate(portal.expires_at)}` : "Never expires"}</span>
                  <a href={portal.url} target="_blank" rel="noreferrer">
                    Open as client <Icon name="external" size={12} />
                  </a>
                </div>
              </>
            ) : (
              <p className="cl-portal-empty">No live link. Create one and send it: {first} sees every video, note and invoice in one place, without an account.</p>
            )}
            <ActionForm action={issuePortalLink.bind(null, client.id)} className="cl-portal-form">
              <Field label={portal ? "New link lasts" : "Link lasts"} name="expires">
                <select id="expires" name="expires" defaultValue="90" className="input">
                  <option value="7">7 days</option>
                  <option value="30">30 days</option>
                  <option value="90">90 days</option>
                  <option value="0">Until revoked</option>
                </select>
              </Field>
              {client.email && (
                <label className="toggle">
                  <input type="checkbox" name="send" defaultChecked className="switch" />
                  <span className="toggle-t">
                    Email it to {first}
                    <small>{client.email}</small>
                  </span>
                </label>
              )}
              <Submit variant={portal ? "secondary" : "primary"} className="w-full">
                {portal ? "Replace link" : "Create link"}
              </Submit>
              {portal && <p className="hint !mt-0">Replacing it stops the old link working.</p>}
            </ActionForm>
            {portal && (
              <div className="cl-portal-rest">
                {client.email && (
                  <ActionForm action={emailPortalLink.bind(null, client.id)}>
                    <Submit variant="secondary" className="btn-sm">
                      Email current link
                    </Submit>
                  </ActionForm>
                )}
                <ActionForm action={revokeLinks.bind(null, client.id)} confirm="Kill every link for this client? They'll lose access until you send a new one.">
                  <Submit variant="danger" className="btn-sm">
                    Revoke
                  </Submit>
                </ActionForm>
              </div>
            )}
          </section>

          <section className="card cl-facts" aria-labelledby="cl-facts-h">
            <h2 id="cl-facts-h">Contact</h2>
            <dl className="dash-kv">
              <div>
                <dt>Email</dt>
                <dd>{client.email ? <a className="link" href={`mailto:${client.email}`}>{client.email}</a> : "-"}</dd>
              </div>
              <div>
                <dt>Phone</dt>
                <dd>{client.phone ? <a className="link" href={`tel:${client.phone.replace(/\s/g, "")}`}>{client.phone}</a> : "-"}</dd>
              </div>
              <div>
                <dt>Company</dt>
                <dd>{client.company ?? "-"}</dd>
              </div>
              <div>
                <dt>Client since</dt>
                <dd>{fmtDate(client.created_at)}</dd>
              </div>
            </dl>
            {client.notes && <p className="cl-notes">{client.notes}</p>}
            <Disclose title="Edit details" icon="arrow">
              <ActionForm action={updateClient.bind(null, client.id)} className="grid gap-4">
                <Field label="Name" name="name">
                  <input id="name" name="name" defaultValue={client.name} required className="input" />
                </Field>
                <Field label="Email" name="email">
                  <input id="email" name="email" type="email" defaultValue={client.email ?? ""} className="input" />
                </Field>
                <Field label="Company" name="company">
                  <input id="company" name="company" defaultValue={client.company ?? ""} className="input" />
                </Field>
                <Field label="Phone" name="phone">
                  <input id="phone" name="phone" defaultValue={client.phone ?? ""} className="input" />
                </Field>
                <Field label="Private notes" name="notes">
                  <textarea id="notes" name="notes" defaultValue={client.notes ?? ""} className="input" />
                </Field>
                <div>
                  <Submit variant="secondary">Save details</Submit>
                </div>
              </ActionForm>
            </Disclose>
          </section>
        </aside>
      </div>
    </>
  );
}
