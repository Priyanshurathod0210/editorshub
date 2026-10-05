import { revalidatePath } from "next/cache";
import { requireEditor } from "@/server/auth";
import { EmptyState, Monogram, PageHeader, fmtDate } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import { dayAgo } from "@/lib/time";
import "../invoices/invoices.css";

export const metadata = { title: "Messages" };

async function markRead(id: string) {
  "use server";
  const { supabase } = await requireEditor();
  await supabase.from("contact_messages").update({ read_at: new Date().toISOString() }).eq("id", id);
  revalidatePath("/dashboard/messages");
}

async function remove(id: string) {
  "use server";
  const { supabase } = await requireEditor();
  await supabase.from("contact_messages").delete().eq("id", id);
  revalidatePath("/dashboard/messages");
}

export default async function MessagesPage() {
  const { supabase } = await requireEditor();
  const { data } = await supabase.from("contact_messages").select("*").order("created_at", { ascending: false }).limit(200);
  const msgs = data ?? [];
  const unread = msgs.filter((m) => !m.read_at).length;
  return (
    <>
      <PageHeader title="Messages" description={msgs.length ? `Enquiries from the contact form on your site. ${unread ? `${unread} unread.` : "All read."}` : "Enquiries from the contact form on your site."} />
      {msgs.length === 0 ? (
        <div className="card">
          <EmptyState icon="messages" title="No messages yet" body="When someone writes to you from your portfolio, it lands here and in your inbox." />
        </div>
      ) : (
        <ul className="iv-inbox">
          {msgs.map((m) => (
            <li key={m.id}>
              <article className={`card iv-msg ${m.read_at ? "" : "is-new"}`} aria-label={`${m.read_at ? "" : "Unread: "}${m.name}`}>
                <header className="iv-msg-h">
                  <Monogram name={m.name} />
                  <div className="iv-msg-who">
                    <p className="iv-msg-name">
                      {!m.read_at && (
                        <>
                          <span className="iv-msg-new" aria-hidden="true" />
                          <span className="sr-only">Unread. </span>
                        </>
                      )}
                      {m.name}
                    </p>
                    <a href={`mailto:${m.email}`} className="iv-msg-mail">
                      {m.email}
                    </a>
                  </div>
                  <time className="iv-msg-time" dateTime={m.created_at} title={fmtDate(m.created_at, true)}>
                    {dayAgo(m.created_at)}
                  </time>
                </header>
                {m.budget && <span className="badge iv-msg-budget">Budget {m.budget}</span>}
                <p className="iv-msg-b">{m.message}</p>
                <div className="iv-msg-acts">
                  <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your enquiry")}`} className="btn btn-primary btn-sm">
                    <Icon name="mail" size={14} /> Reply
                  </a>
                  {!m.read_at && (
                    <form action={markRead.bind(null, m.id)}>
                      <button className="btn btn-secondary btn-sm">
                        <Icon name="check" size={14} weight={2.2} /> Mark read
                      </button>
                    </form>
                  )}
                  <form action={remove.bind(null, m.id)}>
                    <button className="btn btn-danger btn-sm" aria-label={`Delete message from ${m.name}`}>
                      Delete
                    </button>
                  </form>
                </div>
              </article>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
