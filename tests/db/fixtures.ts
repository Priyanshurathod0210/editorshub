import { randomUUID } from "node:crypto";
import { as, one, type Db } from "./harness";

export async function makeEditor(db: Db, slug: string) {
  const uid = randomUUID();
  // New accounts need an approved email (0009_early_access.sql).
  await db.query(`select approve_early_access_email($1, 'admin')`, [`${slug}@test.dev`]);
  await db.query(`insert into auth.users(id, email) values ($1, $2)`, [uid, `${slug}@test.dev`]);
  const e = await as(db, "authenticated", uid, () =>
    one<{ id: string }>(db, `insert into editors(owner_id, slug, display_name) values ($1,$2,$3) returning id`, [uid, slug, slug]),
  );
  return { uid, editorId: e.id };
}

export async function makeClient(db: Db, editorId: string, name = "Acme") {
  const c = await one<{ id: string }>(
    db,
    `insert into clients(editor_id, name, email) values ($1,$2,$3) returning id`,
    [editorId, name, `${name.toLowerCase()}@client.dev`],
  );
  return c.id;
}

type EngagementExtra = Partial<{
  retainer_amount_paise: number;
  slots_per_cycle: number | null;
  overage_price_paise: number;
  overage_policy: string;
  rollover_policy: string;
  cancel_policy: string;
}>;

export async function makeEngagement(
  db: Db,
  editorId: string,
  clientId: string,
  billing: "one_time" | "retainer" | "open_tab",
  extra: EngagementExtra = {},
) {
  const g = await one<{ id: string }>(
    db,
    `insert into engagements(editor_id, client_id, title, billing_type, retainer_amount_paise, slots_per_cycle,
       overage_price_paise, overage_policy, rollover_policy, cancel_policy)
     values ($1,$2,$3,$4,$5,$6,$7,$8::overage_policy,$9::rollover_policy,$10::cancel_policy) returning id`,
    [
      editorId, clientId, `${billing} work`, billing,
      extra.retainer_amount_paise ?? (billing === "retainer" ? 2500000 : null),
      extra.slots_per_cycle === undefined ? (billing === "retainer" ? 2 : null) : extra.slots_per_cycle,
      extra.overage_price_paise ?? null, extra.overage_policy ?? null,
      extra.rollover_policy ?? null, extra.cancel_policy ?? null,
    ],
  );
  return g.id;
}

/** Deliverable with one processed version, sitting in review. */
export async function makeReviewedDeliverable(
  db: Db, editorId: string, clientId: string, engagementId: string, price = 300000, title = "Cut",
) {
  const d = await one<{ id: string }>(
    db,
    `insert into deliverables(editor_id, engagement_id, client_id, title, price_paise) values ($1,$2,$3,$4,$5) returning id`,
    [editorId, engagementId, clientId, title, price],
  );
  const v = await one<{ id: string }>(db, `select register_version($1, 'masters/x.mp4', 1000, null) as id`, [d.id]);
  const j = await one<{ id: string }>(db, `select (claim_processing_job()).id as id`);
  await db.query(`select complete_processing_job($1, 'previews/x.mp4', 'previews/x.jpg', 12.5)`, [j.id]);
  return { deliverableId: d.id, versionId: v.id };
}

export async function approve(db: Db, deliverableId: string, versionId: string) {
  const r = await one<{ r: { unlocked: boolean; invoice_id: string | null; awaiting_cycle: boolean } }>(
    db, `select approve_deliverable($1,$2,'client:test') as r`, [deliverableId, versionId],
  );
  return r.r;
}

export async function deliverable(db: Db, id: string) {
  return one<{
    status: string; unlocked_at: string | null; unlock_reason: string | null;
    awaiting_cycle: boolean; retainer_cycle_id: string | null;
  }>(db, `select * from deliverables where id = $1`, [id]);
}

export async function canDownload(db: Db, id: string) {
  return (await one<{ ok: boolean }>(db, `select deliverable_download_allowed($1) as ok`, [id])).ok;
}
