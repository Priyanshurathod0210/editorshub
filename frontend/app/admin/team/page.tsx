import { lockedNow, requireAdmin } from "@/server/admin";
import { createAdminClient } from "@backend/db/admin";
import { ActionForm, Submit } from "@/components/action-form";
import { PageHeader, Section, StatusBadge, fmtDate } from "@/components/ui";
import { AdminTop } from "../admin-top";
import { addMember, removeMember, resetMember } from "./actions";
import "../admin.css";

export const metadata = { title: "Admin team" };

type Row = {
  user_id: string;
  email: string;
  role: "owner" | "admin";
  enrolled_at: string | null;
  locked_until: string | null;
  last_unlock_at: string | null;
  added_by: string | null;
  created_at: string;
};

/**
 * Who can open the admin console (D-37). Everyone on the team sees it; only
 * the owner adds, removes and resets. Reads with the service role after
 * requireAdmin(); the secret columns are never selected.
 */
export default async function TeamPage() {
  const { user, member } = await requireAdmin("/admin/team");
  const isOwner = member.role === "owner";
  const admin = createAdminClient();
  const [{ data }, { count: waiting }] = await Promise.all([
    admin.from("platform_team").select("user_id,email,role,enrolled_at,locked_until,last_unlock_at,added_by,created_at").order("role", { ascending: false }).order("created_at"),
    admin.from("early_access_requests").select("id", { count: "exact", head: true }).eq("status", "requested"),
  ]);
  const rows = (data ?? []) as Row[];
  const emailBy = new Map(rows.map((r) => [r.user_id, r.email]));

  return (
    <div className="pa">
      <AdminTop active="team" waiting={waiting ?? 0} />
      <main className="pa-main" id="main">
        <PageHeader
          title="Team"
          description={
            isOwner
              ? "Who can open the admin console. Each person signs in with their own Dailie account and their own authenticator app."
              : "Who can open the admin console. Only the owner can add, remove or reset people."
          }
        />

        <Section title="Members" icon="shield" description={`${rows.length} ${rows.length === 1 ? "person" : "people"}, the owner first`}>
          {isOwner && (
            <div className="pa-team-add">
              <ActionForm action={addMember} className="pa-ea-add" resetOnSuccess>
                <input name="email" type="email" required placeholder="Email of their Dailie account" aria-label="Email of the account to add" className="input" />
                <Submit variant="secondary" className="btn-sm" pendingLabel="Adding…">
                  Add to team
                </Submit>
              </ActionForm>
              <p className="pa-team-hint">
                They need a Dailie account first. No email is sent: let them know to open <b>/admin</b>, where they&apos;ll connect their own authenticator.
              </p>
            </div>
          )}
          <div className="pa-table">
            <table className="table pa-team-table">
              <thead>
                <tr>
                  <th>Person</th>
                  <th>Role</th>
                  <th>Authenticator</th>
                  <th>Added</th>
                  <th>Last unlock</th>
                  {isOwner && <th className="text-right" />}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => {
                  const locked = lockedNow(r.locked_until);
                  const self = r.user_id === user.id;
                  return (
                    <tr key={r.user_id}>
                      <td>
                        <span className="pa-ed">
                          <b className="pa-ea-email">
                            {r.email}
                            {self && <span className="pa-team-you"> · you</span>}
                          </b>
                          <span>{r.added_by ? `Added by ${emailBy.get(r.added_by) ?? "a former member"}` : r.role === "owner" ? "Set up the console" : "Added"}</span>
                        </span>
                      </td>
                      <td>
                        <span className={`pa-team-role ${r.role === "owner" ? "is-owner" : ""}`}>{r.role === "owner" ? "Owner" : "Admin"}</span>
                      </td>
                      <td>
                        {locked ? (
                          <StatusBadge status="past_due" label="Locked for now" />
                        ) : r.enrolled_at ? (
                          <StatusBadge status="active" label="Connected" />
                        ) : (
                          <StatusBadge status="pending" label="Not set up yet" />
                        )}
                      </td>
                      <td className="whitespace-nowrap text-body">{fmtDate(r.created_at)}</td>
                      <td className="whitespace-nowrap text-body">{r.last_unlock_at ? fmtDate(r.last_unlock_at, true) : "Never"}</td>
                      {isOwner && (
                        <td className="text-right">
                          <span className="pa-ea-acts">
                            {r.enrolled_at && (
                              <ActionForm
                                action={resetMember.bind(null, r.user_id)}
                                confirm={
                                  self
                                    ? "Reset your own authenticator? The console locks now and you'll set up a new one straight away."
                                    : `Reset ${r.email}'s authenticator? They'll set up a new one on their next visit.`
                                }
                              >
                                <Submit variant="secondary" className="btn-sm" pendingLabel="Resetting…">
                                  Reset authenticator
                                </Submit>
                              </ActionForm>
                            )}
                            {!self && r.role !== "owner" && (
                              <ActionForm
                                action={removeMember.bind(null, r.user_id)}
                                confirm={`Remove ${r.email} from the admin team? They lose access at once.`}
                              >
                                <Submit variant="danger" className="btn-sm" pendingLabel="Removing…">
                                  Remove
                                </Submit>
                              </ActionForm>
                            )}
                          </span>
                        </td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </Section>

        <Section title="How the console stays closed" icon="lock">
          <ul className="pa-team-rules">
            <li>Every opening asks for the current code from the person&apos;s authenticator app, in this browser session.</li>
            <li>It locks again after 15 minutes without use, after 8 hours in any case, when the browser closes, or with Lock in the top bar.</li>
            <li>Five wrong codes in a row lock that person out for 15 minutes. Every unlock, failure, lockout and team change is written to the audit log.</li>
            <li>Lost phone: use a recovery code, or the owner resets the authenticator here and the person connects a new one.</li>
          </ul>
        </Section>
      </main>
    </div>
  );
}
