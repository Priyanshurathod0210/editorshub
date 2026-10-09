import Link from "next/link";
import { requireEditor, planFor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader } from "@/components/ui";
import { Blank } from "@/components/desk/ascii";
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
        <Blank
          art="slate"
          title="Client delivery is on the Pro plan"
          body="Watermarked review with notes on the frame, invoices raised from approvals and retainers, and full-quality files that unlock the moment they're paid."
          action={
            <Link href="/dashboard/settings#plan" className="btn btn-primary">
              See plans
            </Link>
          }
        />
      </>
    );
  }
  return (
    <>
      <PageHeader title="New client" back={{ href: "/dashboard/clients", label: "Clients" }} slate={["01 Who they are", "02 How they pay"]} />
      <ActionForm action={createClientWithEngagement} className="sheet cl-new">
        <section aria-labelledby="cl-who-h">
          <div className="sheet-k">
            <h2 id="cl-who-h" className="cap">
              01 · Who
            </h2>
            <p>Their link, notes and invoices are addressed to this person.</p>
          </div>
          <div className="fields is-new">
            <div className="fld">
              <label htmlFor="name">Name</label>
              <input id="name" name="name" required maxLength={120} className="fld-in" autoComplete="off" autoFocus placeholder="Riya Sen" />
            </div>
            <div className="fld">
              <label htmlFor="email">Email</label>
              <input id="email" name="email" type="email" className="fld-in" autoComplete="off" placeholder="Where links and invoices go" />
            </div>
            <div className="fld">
              <label htmlFor="company">Company</label>
              <input id="company" name="company" maxLength={120} className="fld-in" autoComplete="off" placeholder="Optional" />
            </div>
            <div className="fld">
              <label htmlFor="phone">Phone</label>
              <input id="phone" name="phone" type="tel" className="fld-in num" autoComplete="off" placeholder="Optional" />
            </div>
          </div>
        </section>
        <section aria-labelledby="cl-first-h">
          <div className="sheet-k">
            <h2 id="cl-first-h" className="cap">
              02 · First project
            </h2>
            <p>What you&apos;re making for them, and how they pay for it. Add more projects later.</p>
          </div>
          <EngagementFields defaults={{ overage: editor.default_overage_policy, rollover: editor.default_rollover_policy, cancel: editor.default_cancel_policy }} />
        </section>
        <section className="cl-go">
          <div className="sheet-k" aria-hidden="true" />
          <div className="cl-go-row">
            <Submit pendingLabel="Creating…">Create client</Submit>
            <p>Next, you&apos;ll upload their first cut and send the link.</p>
          </div>
        </section>
      </ActionForm>
    </>
  );
}
