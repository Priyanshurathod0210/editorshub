import { requireEditor } from "@/server/auth";
import { ActionForm, Submit } from "@/components/action-form";
import { Disclose, EmptyState, Field, PageHeader, Section, StatusBadge, fmtDate } from "@/components/ui";
import { Icon } from "@/components/icons/icon";
import { FileUpload } from "@/components/file-upload";
import { formatINR } from "@backend/domain/money";
import type { Order, Product } from "@backend/db/types";
import { SHOP_ENABLED } from "@backend/config/features";
import { createProduct, toggleShop, updateProduct } from "./actions";
import "../invoices/invoices.css";

export const metadata = { title: "Shop" };

function ProductFields({ p }: { p?: Product }) {
  const key = p?.id ?? "new";
  return (
    <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
      <Field label="Title" name={`title-${key}`}>
        <input id={`title-${key}`} name="title" defaultValue={p?.title} required className="input" placeholder="Teal & Tungsten LUT pack" />
      </Field>
      <Field label="Price (₹)" name={`price-${key}`}>
        <input id={`price-${key}`} name="price" defaultValue={p ? p.price_paise / 100 : ""} required inputMode="decimal" className="input tabular" />
      </Field>
      <div className="md:col-span-2">
        <Field label="Description" name={`description-${key}`}>
          <textarea id={`description-${key}`} name="description" defaultValue={p?.description ?? ""} rows={3} className="input" />
        </Field>
      </div>
      <Field label="Cover image">
        <FileUpload purpose="cover" name="cover_url" defaultValue={p?.cover_url} accept="image/*" />
      </Field>
      <Field label="The file buyers get" hint="Zip it if there's more than one.">
        <FileUpload purpose="shop-file" name="file_path" defaultValue={p?.file_path} usePath label="Upload file" />
      </Field>
      <label className="toggle md:col-span-2">
        <input type="checkbox" name="published" defaultChecked={p?.published ?? false} className="switch" />
        <span className="toggle-t">
          Listed in shop
          <small>Buyers only see listed products that have a file attached.</small>
        </span>
      </label>
    </div>
  );
}

/** While the shop is switched off: what it will be, and nothing to click. */
function ComingSoon() {
  return (
    <>
      <PageHeader title="Shop" description="Sell LUTs, presets, templates or sound packs from your site." slate={["Coming soon"]} />
      <section className="card" aria-label="Shop">
        <EmptyState
          icon="shop"
          title="The shop is coming soon"
          body="Soon you'll be able to list digital products on your site, take payment into your own Razorpay account and send buyers a signed download link by email. Nothing to set up yet: we'll let you know when it opens."
        />
      </section>
    </>
  );
}

export default async function ShopPage() {
  if (!SHOP_ENABLED) {
    await requireEditor();
    return <ComingSoon />;
  }
  const { supabase, editor } = await requireEditor();
  const [{ data: products }, { data: orders }] = await Promise.all([
    supabase.from("products").select("*").order("sort_order").order("created_at"),
    supabase.from("orders").select("*").order("created_at", { ascending: false }).limit(100),
  ]);
  const ps = (products ?? []) as Product[];
  const os = (orders ?? []) as Order[];
  const title = new Map(ps.map((p) => [p.id, p.title]));
  const paid = os.filter((o) => o.status === "paid");
  const sales = paid.reduce((a, o) => a + o.amount_paise, 0);

  return (
    <>
      <PageHeader
        title="Shop"
        description="Sell LUTs, presets, templates or sound packs from your site. Paid straight into your Razorpay."
        actions={
          <a href="#add-product" className="btn btn-primary">
            <Icon name="plus" size={16} weight={2} /> Add product
          </a>
        }
      />

      <section className="card iv-shopbar" aria-label="Shop visibility">
        <ActionForm action={toggleShop}>
          <label className="toggle">
            <input type="checkbox" name="shop_enabled" defaultChecked={editor.shop_enabled} className="switch" />
            <span className="toggle-t">
              Show the shop on my site
              <small>{editor.shop_enabled ? "Visitors can buy from your site now." : "Hidden from visitors. Products stay as they are."}</small>
            </span>
          </label>
          <Submit variant="secondary" className="btn-sm">
            Save
          </Submit>
        </ActionForm>
        <div className="iv-shopbar-figs">
          <span>
            <b className="tabular">{formatINR(sales)}</b>
            from {paid.length} {paid.length === 1 ? "sale" : "sales"}
          </span>
          <span>
            <b className="tabular">{ps.filter((p) => p.published).length}</b>
            listed of {ps.length}
          </span>
        </div>
      </section>

      <Section title="Products" icon="shop">
        {ps.length === 0 ? (
          <EmptyState icon="shop" title="Nothing for sale yet" body="Add your first digital product below. Buyers pay with Razorpay and get a download link by email." />
        ) : (
          <ul className="iv-products">
            {ps.map((p) => (
              <li key={p.id}>
                <details className="iv-product">
                  <summary>
                    <span className="iv-cover" aria-hidden="true">
                      {p.cover_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img src={p.cover_url} alt="" />
                      ) : (
                        <Icon name="shop" size={18} />
                      )}
                    </span>
                    <span className="min-w-0">
                      <span className="iv-p-t">{p.title}</span>
                      <span className="iv-p-d">{p.description || (p.file_path ? "File attached" : "No file yet")}</span>
                    </span>
                    <span className="iv-p-price tabular">{formatINR(p.price_paise)}</span>
                    <StatusBadge status={p.published ? "active" : "draft"} label={p.published ? "Listed" : "Hidden"} />
                    <Icon name="arrow" size={15} className="iv-p-go" />
                  </summary>
                  <div className="iv-p-form">
                    <ActionForm action={updateProduct.bind(null, p.id)}>
                      <ProductFields p={p} />
                      <div className="mt-5">
                        <Submit variant="secondary">Save product</Submit>
                      </div>
                    </ActionForm>
                  </div>
                </details>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-5">
          <Disclose id="add-product" title="Add a product" open={ps.length === 0}>
            <ActionForm action={createProduct} resetOnSuccess>
              <ProductFields />
              <div className="mt-5">
                <Submit>Add product</Submit>
              </div>
            </ActionForm>
          </Disclose>
        </div>
      </Section>

      <Section title="Orders" icon="rupee" description={os.length ? "The last 100, newest first." : undefined}>
        {os.length === 0 ? (
          <p className="text-[14px] text-body">No orders yet. Sales show up here the moment they&apos;re paid.</p>
        ) : (
          <div className="iv-orders">
            <div className="iv-ocols" aria-hidden="true">
              <span>Product</span>
              <span>Buyer</span>
              <span>Date</span>
              <span>Downloads</span>
              <span>Status</span>
              <span className="text-right">Amount</span>
            </div>
            <ul className="iv-olist">
              {os.map((o) => (
                <li key={o.id} className="iv-order">
                  <span className="iv-order-p">{title.get(o.product_id) ?? "Removed product"}</span>
                  <span className="iv-buyer">
                    <span>{o.buyer_name ?? o.buyer_email.split("@")[0]}</span>
                    <span>{o.buyer_email}</span>
                  </span>
                  <span className="iv-order-d">{fmtDate(o.created_at)}</span>
                  <span className="iv-order-n tabular">
                    <span className="sr-only">Downloads: </span>
                    {o.status === "paid" ? `${o.download_count} of ${o.max_downloads}` : "-"}
                  </span>
                  <StatusBadge status={o.status} label={o.status === "created" ? "Not paid" : undefined} />
                  <span className="iv-order-v tabular">{formatINR(o.amount_paise)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </Section>
    </>
  );
}
