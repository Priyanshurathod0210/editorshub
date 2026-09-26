import { revalidatePath } from "next/cache";
import { requireEditor } from "@/server/auth";
import { EmptyState, PageHeader, fmtDate } from "@/components/ui";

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
  return (
    <>
      <PageHeader title="Messages" description="Enquiries from the contact form on your site." />
      {(data ?? []).length === 0 ? (
        <EmptyState title="No messages yet" body="When someone writes to you from your portfolio, it lands here and in your inbox." />
      ) : (
        <ul className="space-y-3">
          {(data ?? []).map((m) => (
            <li key={m.id} className={`card p-5 ${m.read_at ? "" : "border-ink"}`}>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="font-semibold">
                  {m.name}{" "}
                  <a href={`mailto:${m.email}`} className="link font-normal">
                    {m.email}
                  </a>
                </p>
                <p className="text-[13px] text-body">{fmtDate(m.created_at, true)}</p>
              </div>
              {m.budget && <p className="mt-1 text-[13px] text-body">Budget: {m.budget}</p>}
              <p className="mt-3 whitespace-pre-wrap text-[14px]">{m.message}</p>
              <div className="mt-4 flex gap-2">
                <a href={`mailto:${m.email}?subject=${encodeURIComponent("Re: your enquiry")}`} className="btn btn-primary btn-sm">
                  Reply
                </a>
                {!m.read_at && (
                  <form action={markRead.bind(null, m.id)}>
                    <button className="btn btn-secondary btn-sm">Mark read</button>
                  </form>
                )}
                <form action={remove.bind(null, m.id)}>
                  <button className="btn btn-danger btn-sm">Delete</button>
                </form>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
