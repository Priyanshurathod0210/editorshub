import { notFound } from "next/navigation";
import { loadSite } from "@/server/site";
import { templateModule } from "@/templates";
import { BuyButton } from "@/templates/site-forms";
import { formatINR } from "@backend/domain/money";
import { Paused } from "../paused";
import { SHOP_ENABLED } from "@backend/config/features";

export default async function ShopPage({ params }: PageProps<"/s/[site]/shop">) {
  const { site } = await params;
  const s = await loadSite(site);
  if (!s) notFound();
  if ("paused" in s) return <Paused name={s.name} />;
  if (!SHOP_ENABLED || !s.editor.shop_enabled || s.products.length === 0) notFound();
  const T = templateModule(s.template.key);
  return (
    <T.Frame site={s} title="Shop">
      <div className="shop-grid">
        {s.products.map((p) => (
          <article key={p.id} className="shop-item">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {p.cover_url && <img src={p.cover_url} alt="" />}
            <h2>{p.title}</h2>
            <p className="shop-price">{formatINR(p.price_paise)}</p>
            {p.description && <p className="shop-desc">{p.description}</p>}
            <BuyButton productId={p.id} label={`Buy · ${formatINR(p.price_paise)}`} />
          </article>
        ))}
      </div>
    </T.Frame>
  );
}
