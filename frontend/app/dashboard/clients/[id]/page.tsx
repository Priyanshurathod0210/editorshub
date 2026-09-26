import Link from "next/link";
import { notFound } from "next/navigation";
import { requireEditor } from "@/server/auth";
import { currentPortalUrl } from "@backend/delivery/portal";
import { ActionForm, Submit } from "@/components/action-form";
import { CopyButton } from "@/components/copy-button";
import { Field, PageHeader, Section, StatusBadge, billingLabel, fmtDate } from "@/components/ui";
import { formatINR } from "@backend/domain/money";
import type { Client, Engagement, Invoice } from "@backend/db/types";
import { addEngagement, emailPortalLink, issuePortalLink, revokeLinks, updateClient } from "../actions";
import { EngagementFields } from "../engagement-fields";

export default async function ClientPage({ params }: PageProps<"/dashboard/clients/[id]">) {
  const { id } = await params;
  const { supabase, editor } = await requireEditor();
  const { data: client } = await supabase.from("clients").select("*").eq("id", id).maybeSingle<Client>();
  if (!client) notFound();
  const [{ data: engagements }, { data: invoices }, portal] = await Promise.all([
    supabase.from("engagements").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("invoices").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    currentPortalUrl(id),
  ]);

  return (
    <>
      <PageHeader title={client.name} description={[client.company, client.email].filter(Boolean).join(" · ")} back={{ href: "/dashboard/clients", label: "Clients" }} />

      <Section title="Client link" description="One private link to everything you deliver to this client, across every project and billing type.">
        {portal ? (
          <div className="flex flex-wrap items-center gap-3">
            <code className="max-w-full flex-1 truncate rounded-[8px] bg-surface-dark px-4 py-3 font-mono text-[13px] text-white">{portal.url}</code>
            <CopyButton value={portal.url} />
            <a href={portal.url} target="_blank" rel="noreferrer" className="btn btn-secondary btn-sm">
              Open as client ↗
            </a>
          </div>
        ) : (
          <p className="text-[14px] text-body">No active link. Create one below.</p>
        )}
        {portal && <p className="hint">{portal.expires_at ? `Expires ${fmtDate(portal.expires_at)}.` : "Never expires."}</p>}
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <ActionForm action={issuePortalLink.bind(null, client.id)} className="flex flex-wrap items-end gap-3">
            <Field label="Link lasts" name="expires">
              <select id="expires" name="expires" defaultValue="90" className="input w-40">
                <option value="7">7 days</option>
                <option value="30">30 days</option>
                <option value="90">90 days</option>
                <option value="0">Until revoked</option>
              </select>
            </Field>
            {client.email && (
              <label className="flex h-11 items-center gap-2 text-[14px]">
                <input type="checkbox" name="send" defaultChecked className="h-4 w-4 accent-black" /> Email it to {client.email}
              </label>
            )}
            <Submit variant={portal ? "secondary" : "primary"}>{portal ? "Replace link" : "Create link"}</Submit>
          </ActionForm>
          {portal && client.email && (
            <ActionForm action={emailPortalLink.bind(null, client.id)}>
              <Submit variant="secondary">Email current link</Submit>
            </ActionForm>
          )}
          {portal && (
            <ActionForm action={revokeLinks.bind(null, client.id)} confirm="Kill every link for this client? They'll lose access until you send a new one.">
              <Submit variant="danger">Revoke</Submit>
            </ActionForm>
          )}
        </div>
      </Section>

      <Section title="Projects">
        {(engagements ?? []).length === 0 ? (
          <p className="text-[14px] text-body">No projects yet.</p>
        ) : (
          <ul className="divide-y divide-hairline">
            {((engagements ?? []) as Engagement[]).map((g) => (
              <li key={g.id} className="flex items-center justify-between gap-3 py-3">
                <div>
                  <Link href={`/dashboard/engagements/${g.id}`} className="font-medium hover:underline">
                    {g.title}
                  </Link>
                  <p className="text-[13px] text-body">
                    {billingLabel(g.billing_type)}
                    {g.billing_type === "retainer" && ` · ${formatINR(g.retainer_amount_paise)}/mo${g.slots_per_cycle ? ` · ${g.slots_per_cycle} videos` : ""}`}
                  </p>
                </div>
                <StatusBadge status={g.status} />
              </li>
            ))}
          </ul>
        )}
        <details className="mt-5 rounded-[12px] border border-hairline-strong p-4">
          <summary className="cursor-pointer text-[14px] font-medium">Add another project</summary>
          <ActionForm action={addEngagement.bind(null, client.id)} className="mt-4 space-y-4">
            <EngagementFields defaults={{ overage: editor.default_overage_policy, rollover: editor.default_rollover_policy, cancel: editor.default_cancel_policy }} />
            <Submit>Add project</Submit>
          </ActionForm>
        </details>
      </Section>

      <Section title="Invoices">
        {(invoices ?? []).length === 0 ? (
          <p className="text-[14px] text-body">No invoices yet.</p>
        ) : (
          <table className="table">
            <tbody>
              {((invoices ?? []) as Invoice[]).map((i) => (
                <tr key={i.id}>
                  <td>
                    <Link href={`/dashboard/invoices/${i.id}`} className="font-mono text-[13px] hover:underline">
                      {i.number}
                    </Link>
                  </td>
                  <td className="text-body">{fmtDate(i.issued_at)}</td>
                  <td>
                    <StatusBadge status={i.status} />
                  </td>
                  <td className="text-right font-medium">{formatINR(i.total_paise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>

      <Section title="Details">
        <ActionForm action={updateClient.bind(null, client.id)} className="grid gap-5 md:grid-cols-2">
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
          <div className="md:col-span-2">
            <Field label="Private notes" name="notes">
              <textarea id="notes" name="notes" defaultValue={client.notes ?? ""} className="input" />
            </Field>
          </div>
          <div>
            <Submit>Save</Submit>
          </div>
        </ActionForm>
      </Section>
    </>
  );
}
