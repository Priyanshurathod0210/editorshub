import { requireEditor, planFor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { Field, PageHeader } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import Link from "next/link";
import { createClientWithEngagement } from "../actions";
import { EngagementFields } from "../engagement-fields";
import "../clients.css";

export const metadata = { title: "New client" };

export default async function NewClient() {
  const { editor } = await requireEditor();
  const plan = await planFor(editor.id);
  if (!plan.active || !plan.features.client_delivery) {
    return (
      <>
        <PageHeader title="New client" back={{ href: "/dashboard/clients", label: "Clients" }} />
        <div className="card-dark cl-gate">
          <p className="display-sm">Client delivery is on the Pro plan</p>
          <ul>
            {["Watermarked review with timestamped notes", "Invoices raised from approvals, batches and retainers", "Full-quality files unlock the moment they're paid"].map((t) => (
              <li key={t}>
                <Icon name="check" size={16} weight={2.2} /> {t}
              </li>
            ))}
          </ul>
          <Link href="/dashboard/settings#plan" className="btn btn-primary mt-6">
            See plans
          </Link>
        </div>
      </>
    );
  }
  return (
    <>
      <PageHeader title="New client" description="Two steps: who they are, then their first project and how it's billed." back={{ href: "/dashboard/clients", label: "Clients" }} />
      <ActionForm action={createClientWithEngagement}>
        <ol className="cl-steps">
          <li className="cl-step">
            <span className="cl-step-n" aria-hidden="true">
              01
            </span>
            <div>
              <h2 className="cl-step-h">Who</h2>
              <p className="cl-step-b">Their link, notes and invoices are addressed to this person.</p>
            </div>
            <div className="card cl-step-body">
              <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
                <Field label="Name" name="name">
                  <input id="name" name="name" required className="input" autoComplete="off" />
                </Field>
                <Field label="Email" name="email" hint="Where review links and invoices go.">
                  <input id="email" name="email" type="email" className="input" autoComplete="off" />
                </Field>
                <Field label="Company" name="company">
                  <input id="company" name="company" className="input" autoComplete="off" />
                </Field>
                <Field label="Phone" name="phone">
                  <input id="phone" name="phone" className="input" autoComplete="off" />
                </Field>
              </div>
            </div>
          </li>
          <li className="cl-step">
            <span className="cl-step-n" aria-hidden="true">
              02
            </span>
            <div>
              <h2 className="cl-step-h">First project</h2>
              <p className="cl-step-b">What you&apos;re making for them, and how they pay for it. You can add more projects later.</p>
            </div>
            <div className="card cl-step-body">
              <EngagementFields defaults={{ overage: editor.default_overage_policy, rollover: editor.default_rollover_policy, cancel: editor.default_cancel_policy }} />
            </div>
          </li>
          <li className="cl-step">
            <span className="cl-step-n is-go" aria-hidden="true">
              <Icon name="check" size={16} weight={2.4} />
            </span>
            <div className="cl-step-go">
              <Submit>Create client</Submit>
              <p>Next, you&apos;ll add their first video and send the link.</p>
            </div>
          </li>
        </ol>
      </ActionForm>
    </>
  );
}
