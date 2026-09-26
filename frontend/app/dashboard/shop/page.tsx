import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { EmptyState, Field, PageHeader, Section, StatusBadge, fmtDate } from "@/components/ui";
import { FileUpload } from "@/components/file-upload";
import { formatINR } from "@backend/domain/money";
import type { Order, Product } from "@backend/db/types";
import { createProduct, toggleShop, updateProduct } from "./actions";

export const metadata = { title: "Shop" };

function ProductFields({ p }: { p?: Product }) {
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Field label="Title" name="title">
        <input id="title" name="title" defaultValue={p?.title} required className="input" placeholder="Teal & Tungsten LUT pack" />
      </Field>
      <Field label="Price (₹)" name="price">
        <input id="price" name="price" defaultValue={p ? p.price_paise / 100 : ""} required inputMode="decimal" className="input" />
      </Field>
      <div className="md:col-span-2">
        <Field label="Description" name="description">
          <textarea id="description" name="description" defaultValue={p?.description ?? ""} rows={3} className="input" />
        </Field>
      </div>
      <Field label="Cover image">
        <FileUpload purpose="cover" name="cover_url" defaultValue={p?.cover_url} accept="image/*" />
      </Field>
      <Field label="The file buyers get" hint="Zip it if there's more than one.">
        <FileUpload purpose="shop-file" name="file_path" defaultValue={p?.file_path} usePath label="Upload file" />
      </Field>
      <label className="flex items-center gap-2 text-[14px]">
        <input type="checkbox" name="published" defaultChecked={p?.published ?? false} className="h-4 w-4 accent-black" /> Listed in shop
      </label>
    </div>
  );
}

export default async function ShopPage() {
  const { supabase, editor } = await requireEditor();
  const [{ data: products }, { data: orders }] = await Promise.all([
    supabase.from("products").select("*").order("sort_order").order("created_at"),
    supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(100),
  ]);
  const ps = (products ?? []) as Product[];
  const os = (orders ?? []) as Order[];
  const title = new Map(ps.map((p) => [p.id, p.title]));

  return (
    <>
      <PageHeader title="Shop" description="Sell LUTs, presets, templates or sound packs from your site. Paid straight into your Razorpay." />
      <Section title="Shop visibility">
        <ActionForm action={toggleShop} className="flex flex-wrap items-center gap-4">
          <label className="flex items-center gap-2 text-[14px]">
            <input type="checkbox" name="shop_enabled" defaultChecked={editor.shop_enabled} className="h-4 w-4 accent-black" /> Show the shop on my site
          </label>
          <Submit variant="secondary">Save</Submit>
        </ActionForm>
      </Section>
      <Section title="Products">
        {ps.length === 0 ? (
          <EmptyState title="Nothing for sale yet" body="Add your first digital product below." />
        ) : (
          <div className="space-y-3">
            {ps.map((p) => (
              <details key={p.id} className="rounded-[12px] border border-hairline-strong p-4">
                <summary className="flex cursor-pointer items-center justify-between gap-3">
                  <span className="font-medium">{p.title}</span>
                  <span className="flex items-center gap-3 text-[14px]">
                    {formatINR(p.price_paise)} <StatusBadge status={p.published ? "active" : "draft"} label={p.published ? "Listed" : "Hidden"} />
                  </span>
                </summary>
                <ActionForm action={updateProduct.bind(null, p.id)} className="mt-4">
                  <ProductFields p={p} />
                  <div className="mt-4">
                    <Submit variant="secondary">Save</Submit>
                  </div>
                </ActionForm>
              </details>
            ))}
          </div>
        )}
        <details className="mt-5 rounded-[12px] border border-dashed border-hairline-strong p-4" open={ps.length === 0}>
          <summary className="cursor-pointer text-[14px] font-medium">Add a product</summary>
          <ActionForm action={createProduct} resetOnSuccess className="mt-4">
            <ProductFields />
            <div className="mt-4">
              <Submit>Add product</Submit>
            </div>
          </ActionForm>
        </details>
      </Section>
      <Section title="Orders">
        {os.length === 0 ? (
          <p className="text-[14px] text-body">No orders yet.</p>
        ) : (
          <table className="table">
            <tbody>
              {os.map((o) => (
                <tr key={o.id}>
                  <td>{title.get(o.product_id)}</td>
                  <td className="text-body">{o.buyer_email}</td>
                  <td className="text-body">{fmtDate(o.created_at)}</td>
                  <td>
                    <StatusBadge status={o.status === "paid" ? "paid" : o.status} />
                  </td>
                  <td className="text-right">{formatINR(o.amount_paise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </Section>
    </>
  );
}
