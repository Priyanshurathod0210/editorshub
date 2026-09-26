import { requireEditor, planFor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { Field, PageHeader, Section } from "@/components/ui";
import Link from "next/link";
import { createClientWithEngagement } from "../actions";
import { EngagementFields } from "../engagement-fields";

export const metadata = { title: "New client" };

export default async function NewClient() {
  const { editor } = await requireEditor();
  const plan = await planFor(editor.id);
  if (!plan.active || !plan.features.client_delivery) {
    return (
      <>
        <PageHeader title="New client" back={{ href: "/dashboard/clients", label: "Clients" }} />
        <div className="card-dark p-8">
          <p className="display-sm">Client delivery is on the Pro plan</p>
          <p className="mt-2 max-w-lg text-[14px] text-on-dark-soft">Watermarked review, timestamped notes, invoices and paid unlocks for every client.</p>
          <Link href="/dashboard/settings#plan" className="btn mt-5 bg-white text-ink">
            See plans
          </Link>
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeader title="New client" back={{ href: "/dashboard/clients", label: "Clients" }} />
      <ActionForm action={createClientWithEngagement}>
        <Section title="Who">
          <div className="grid gap-5 md:grid-cols-2">
            <Field label="Name" name="name">
              <input id="name" name="name" required className="input" />
            </Field>
            <Field label="Email" name="email" hint="Where review links and invoices go.">
              <input id="email" name="email" type="email" className="input" />
            </Field>
            <Field label="Company" name="company">
              <input id="company" name="company" className="input" />
            </Field>
            <Field label="Phone" name="phone">
              <input id="phone" name="phone" className="input" />
            </Field>
          </div>
        </Section>
        <Section title="First project">
          <EngagementFields defaults={{ overage: editor.default_overage_policy, rollover: editor.default_rollover_policy, cancel: editor.default_cancel_policy }} />
        </Section>
        <Submit>Create client</Submit>
      </ActionForm>
    </>
  );
}
