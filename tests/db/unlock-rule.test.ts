import { describe, it, expect, beforeEach } from "vitest";
import { freshDb, one, type Db } from "./harness";
import {
  makeEditor, makeClient, makeEngagement, makeReviewedDeliverable, approve, deliverable, canDownload,
} from "./fixtures";

let db: Db;
let editorId: string;
let clientId: string;

beforeEach(async () => {
  db = await freshDb();
  ({ editorId } = await makeEditor(db, "asha"));
  clientId = await makeClient(db, editorId);
});

const items = (xs: { deliverable_id?: string; description?: string; amount_paise: number }[]) => JSON.stringify(xs);

describe("one-time", () => {
  it("approval issues an invoice; paying it unlocks; nothing unlocks before", async () => {
    const g = await makeEngagement(db, editorId, clientId, "one_time");
    const { deliverableId, versionId } = await makeReviewedDeliverable(db, editorId, clientId, g, 450000);
    const r = await approve(db, deliverableId, versionId);
    expect(r.unlocked).toBe(false);
    expect(r.invoice_id).toBeTruthy();
    expect(await canDownload(db, deliverableId)).toBe(false);

    const inv = await one(db, `select total_paise, status, number from invoices where id=$1`, [r.invoice_id]);
    expect(inv).toMatchObject({ total_paise: 450000, status: "issued", number: "INV-0001" });

    await expect(db.query(`select mark_invoice_paid($1,'razorpay','pay_1',100)`, [r.invoice_id])).rejects.toThrow(/amount mismatch/);
    expect((await deliverable(db, deliverableId)).unlocked_at).toBeNull();

    const paid = await one<{ r: { unlocked: number } }>(db, `select mark_invoice_paid($1,'razorpay','pay_1',450000) as r`, [r.invoice_id]);
    expect(paid.r.unlocked).toBe(1);
    expect((await deliverable(db, deliverableId)).unlock_reason).toBe("invoice_paid");
    expect(await canDownload(db, deliverableId)).toBe(true);

    // A replayed webhook changes nothing.
    const again = await one<{ r: { already_paid: boolean } }>(db, `select mark_invoice_paid($1,'razorpay','pay_1',450000) as r`, [r.invoice_id]);
    expect(again.r.already_paid).toBe(true);
  });

  it("a free (price 0) deliverable unlocks on approval", async () => {
    const g = await makeEngagement(db, editorId, clientId, "one_time");
    const { deliverableId, versionId } = await makeReviewedDeliverable(db, editorId, clientId, g, 0);
    expect((await approve(db, deliverableId, versionId)).unlocked).toBe(true);
    expect((await deliverable(db, deliverableId)).unlock_reason).toBe("free");
    expect(await canDownload(db, deliverableId)).toBe(true);
  });

  it("only the latest processed version can be approved", async () => {
    const g = await makeEngagement(db, editorId, clientId, "one_time");
    const { deliverableId, versionId } = await makeReviewedDeliverable(db, editorId, clientId, g);
    await db.query(`select register_version($1,'masters/v2.mp4',1,null)`, [deliverableId]);
    await expect(approve(db, deliverableId, versionId)).rejects.toThrow(/latest ready version/);
  });

  it("price is frozen once invoiced; paid invoices can't be voided", async () => {
    const g = await makeEngagement(db, editorId, clientId, "one_time");
    const { deliverableId, versionId } = await makeReviewedDeliverable(db, editorId, clientId, g);
    const r = await approve(db, deliverableId, versionId);
    await expect(db.query(`update deliverables set price_paise = 1 where id=$1`, [deliverableId])).rejects.toThrow(/price is locked/);
    await db.query(`select mark_invoice_paid($1,'offline',null,null)`, [r.invoice_id]);
    await expect(db.query(`select void_invoice($1)`, [r.invoice_id])).rejects.toThrow(/cannot be voided/);
  });

  it("an approved deliverable accepts no new versions", async () => {
    const g = await makeEngagement(db, editorId, clientId, "one_time");
    const { deliverableId, versionId } = await makeReviewedDeliverable(db, editorId, clientId, g);
    await approve(db, deliverableId, versionId);
    await expect(db.query(`select register_version($1,'m',1,null)`, [deliverableId])).rejects.toThrow(/approved/);
  });
});

describe("open tab", () => {
  it("approval doesn't unlock; a batch invoice unlocks all its items together", async () => {
    const g = await makeEngagement(db, editorId, clientId, "open_tab");
    const a = await makeReviewedDeliverable(db, editorId, clientId, g, 100000, "A");
    const b = await makeReviewedDeliverable(db, editorId, clientId, g, 200000, "B");
    const c = await makeReviewedDeliverable(db, editorId, clientId, g, 300000, "C");
    for (const x of [a, b, c]) expect((await approve(db, x.deliverableId, x.versionId)).unlocked).toBe(false);

    const inv = await one<{ id: string }>(db, `select create_invoice($1,$2,$3,'batch',$4::jsonb) as id`, [
      editorId, clientId, g,
      items([{ deliverable_id: a.deliverableId, amount_paise: 100000 }, { deliverable_id: b.deliverableId, amount_paise: 200000 }]),
    ]);
    await expect(
      db.query(`select create_invoice($1,$2,$3,'batch',$4::jsonb)`, [editorId, clientId, g, items([{ deliverable_id: a.deliverableId, amount_paise: 1 }])]),
    ).rejects.toThrow(/already on an open invoice/);

    expect((await one(db, `select total_paise from invoices where id=$1`, [inv.id])).total_paise).toBe(300000);
    await db.query(`select mark_invoice_paid($1,'razorpay','pay_b',300000)`, [inv.id]);
    expect(await canDownload(db, a.deliverableId)).toBe(true);
    expect(await canDownload(db, b.deliverableId)).toBe(true);
    expect(await canDownload(db, c.deliverableId)).toBe(false);
  });

  it("voiding a batch invoice frees its deliverables for a new one", async () => {
    const g = await makeEngagement(db, editorId, clientId, "open_tab");
    const a = await makeReviewedDeliverable(db, editorId, clientId, g, 100000, "A");
    const payload = items([{ deliverable_id: a.deliverableId, amount_paise: 100000 }]);
    const inv = await one<{ id: string }>(db, `select create_invoice($1,$2,$3,'batch',$4::jsonb) as id`, [editorId, clientId, g, payload]);
    await db.query(`select void_invoice($1)`, [inv.id]);
    await expect(db.query(`select mark_invoice_paid($1,'razorpay','p',100000)`, [inv.id])).rejects.toThrow(/void/);
    await db.query(`select create_invoice($1,$2,$3,'batch',$4::jsonb)`, [editorId, clientId, g, payload]);
  });

  it("rejects deliverables that belong to a different client", async () => {
    const g = await makeEngagement(db, editorId, clientId, "open_tab");
    const a = await makeReviewedDeliverable(db, editorId, clientId, g, 100000, "A");
    const other = await makeClient(db, editorId, "Other");
    await expect(
      db.query(`select create_invoice($1,$2,null,'batch',$3::jsonb)`, [editorId, other, items([{ deliverable_id: a.deliverableId, amount_paise: 1 }])]),
    ).rejects.toThrow(/does not belong/);
  });
});

describe("retainer", () => {
  const openCycle = (g: string, ref: string) =>
    db.query(
      `select open_retainer_cycle($1, now() - interval '1 day', now() + interval '29 days', $2, 2500000, null)`,
      [g, ref],
    );

  it("approval unlocks at once inside a paid cycle and uses a slot", async () => {
    const g = await makeEngagement(db, editorId, clientId, "retainer", { slots_per_cycle: 2 });
    await openCycle(g, "pay_c1");
    const a = await makeReviewedDeliverable(db, editorId, clientId, g, 0, "A");
    expect((await approve(db, a.deliverableId, a.versionId)).unlocked).toBe(true);
    expect(await canDownload(db, a.deliverableId)).toBe(true);
    expect((await one(db, `select slots_used from retainer_cycles where engagement_id=$1`, [g])).slots_used).toBe(1);
    const n = await one(db, `select count(*)::int n from invoices where engagement_id=$1 and kind='retainer_cycle' and status='paid'`, [g]);
    expect(n.n).toBe(1);
  });

  it("no paid cycle (failed autopay) => approved work waits, then unlocks when a cycle is paid", async () => {
    const g = await makeEngagement(db, editorId, clientId, "retainer", { slots_per_cycle: 2 });
    const a = await makeReviewedDeliverable(db, editorId, clientId, g, 0, "A");
    await db.query(`select record_retainer_failure($1,'pay_fail')`, [g]);
    expect(await approve(db, a.deliverableId, a.versionId)).toMatchObject({ unlocked: false, awaiting_cycle: true });
    expect(await canDownload(db, a.deliverableId)).toBe(false);
    await openCycle(g, "pay_c1");
    expect(await canDownload(db, a.deliverableId)).toBe(true);
  });

  it("soft cap: past the slot count, a top-up invoice unlocks on payment", async () => {
    const g = await makeEngagement(db, editorId, clientId, "retainer", {
      slots_per_cycle: 1, overage_price_paise: 500000, overage_policy: "topup_invoice",
    });
    await openCycle(g, "pay_c1");
    const a = await makeReviewedDeliverable(db, editorId, clientId, g, 0, "A");
    const b = await makeReviewedDeliverable(db, editorId, clientId, g, 0, "B");
    expect((await approve(db, a.deliverableId, a.versionId)).unlocked).toBe(true);
    const rb = await approve(db, b.deliverableId, b.versionId);
    expect(rb.unlocked).toBe(false);
    expect(await one(db, `select kind, total_paise from invoices where id=$1`, [rb.invoice_id])).toMatchObject({ kind: "overage", total_paise: 500000 });
    await db.query(`select mark_invoice_paid($1,'razorpay','pay_o',500000)`, [rb.invoice_id]);
    expect(await canDownload(db, b.deliverableId)).toBe(true);
  });

  it("hard cap: past the slot count, work waits for the next paid cycle", async () => {
    const g = await makeEngagement(db, editorId, clientId, "retainer", { slots_per_cycle: 1, overage_policy: "hard_cap" });
    await db.query(`select open_retainer_cycle($1, now() - interval '20 days', now() + interval '1 hour', 'pay_c1', 2500000, null)`, [g]);
    const a = await makeReviewedDeliverable(db, editorId, clientId, g, 0, "A");
    const b = await makeReviewedDeliverable(db, editorId, clientId, g, 0, "B");
    await approve(db, a.deliverableId, a.versionId);
    expect(await approve(db, b.deliverableId, b.versionId)).toMatchObject({ unlocked: false, awaiting_cycle: true, invoice_id: null });
    await db.query(`update retainer_cycles set period_end = now() - interval '1 second' where engagement_id = $1`, [g]);
    await db.query(`select open_retainer_cycle($1, now() - interval '1 second', now() + interval '1 month', 'pay_c2', 2500000, null)`, [g]);
    expect(await canDownload(db, b.deliverableId)).toBe(true);
    expect((await one(db, `select slots_used from retainer_cycles where razorpay_payment_id='pay_c2'`)).slots_used).toBe(1);
  });

  it("a prepaid future cycle drains the queue once it starts (worker tick)", async () => {
    const g = await makeEngagement(db, editorId, clientId, "retainer", { slots_per_cycle: 1, overage_policy: "hard_cap" });
    const a = await makeReviewedDeliverable(db, editorId, clientId, g, 0, "A");
    await approve(db, a.deliverableId, a.versionId);
    await db.query(`select open_retainer_cycle($1, now() + interval '1 hour', now() + interval '1 month', 'pay_future', 1, null)`, [g]);
    expect(await canDownload(db, a.deliverableId)).toBe(false);
    await db.query(`update retainer_cycles set period_start = now() - interval '1 minute' where razorpay_payment_id='pay_future'`);
    expect((await one(db, `select drain_all_retainer_queues() as n`)).n).toBe(1);
    expect(await canDownload(db, a.deliverableId)).toBe(true);
  });

  it("rollover carries unused slots (capped at one cycle); expire doesn't", async () => {
    const g = await makeEngagement(db, editorId, clientId, "retainer", { slots_per_cycle: 3, rollover_policy: "rollover" });
    await db.query(`select open_retainer_cycle($1, now() - interval '31 days', now() - interval '1 day', 'pay_c1', 1, null)`, [g]);
    await db.query(`select open_retainer_cycle($1, now() - interval '1 day', now() + interval '29 days', 'pay_c2', 1, null)`, [g]);
    expect(await one(db, `select slots_allowed, carried_over from retainer_cycles where razorpay_payment_id='pay_c2'`)).toMatchObject({ slots_allowed: 6, carried_over: 3 });

    const g2 = await makeEngagement(db, editorId, clientId, "retainer", { slots_per_cycle: 3, rollover_policy: "expire" });
    await db.query(`select open_retainer_cycle($1, now() - interval '31 days', now() - interval '1 day', 'pay_d1', 1, null)`, [g2]);
    await db.query(`select open_retainer_cycle($1, now() - interval '1 day', now() + interval '29 days', 'pay_d2', 1, null)`, [g2]);
    expect((await one(db, `select slots_allowed from retainer_cycles where razorpay_payment_id='pay_d2'`)).slots_allowed).toBe(3);
  });

  it("a replayed subscription.charged doesn't open a second cycle", async () => {
    const g = await makeEngagement(db, editorId, clientId, "retainer");
    await openCycle(g, "pay_same");
    await openCycle(g, "pay_same");
    expect((await one(db, `select count(*)::int n from retainer_cycles where engagement_id=$1`, [g])).n).toBe(1);
  });

  it("cancel finish_cycle keeps the paid month usable; lock_immediately stops new unlocks", async () => {
    const g = await makeEngagement(db, editorId, clientId, "retainer", { cancel_policy: "finish_cycle" });
    await openCycle(g, "pay_f");
    await db.query(`select cancel_retainer($1)`, [g]);
    const a = await makeReviewedDeliverable(db, editorId, clientId, g, 0, "A");
    expect((await approve(db, a.deliverableId, a.versionId)).unlocked).toBe(true);

    const g2 = await makeEngagement(db, editorId, clientId, "retainer", { cancel_policy: "lock_immediately" });
    await openCycle(g2, "pay_l");
    const pre = await makeReviewedDeliverable(db, editorId, clientId, g2, 0, "Pre");
    expect((await approve(db, pre.deliverableId, pre.versionId)).unlocked).toBe(true);
    await db.query(`select cancel_retainer($1)`, [g2]);
    const b = await makeReviewedDeliverable(db, editorId, clientId, g2, 0, "B");
    expect((await approve(db, b.deliverableId, b.versionId)).unlocked).toBe(false);
    expect(await canDownload(db, pre.deliverableId)).toBe(true); // already-paid work stays yours
  });

  it("a retainer invoice paid at checkout funds a cycle", async () => {
    const g = await makeEngagement(db, editorId, clientId, "retainer");
    const inv = await one<{ id: string }>(db, `select create_invoice($1,$2,$3,'retainer_cycle',$4::jsonb) as id`, [
      editorId, clientId, g, items([{ description: "Month 1", amount_paise: 2500000 }]),
    ]);
    await db.query(`select mark_invoice_paid($1,'razorpay','pay_rc',2500000)`, [inv.id]);
    expect(await one(db, `select status, invoice_id from retainer_cycles where engagement_id=$1`, [g])).toMatchObject({ status: "paid", invoice_id: inv.id });
  });
});

describe("shop downloads", () => {
  it("are capped, expire, and need a paid order", async () => {
    const p = await one<{ id: string }>(db, `insert into products(editor_id, title, price_paise, file_path, published) values ($1,'LUTs',49900,'x/y.zip',true) returning id`, [editorId]);
    const o = await one<{ id: string }>(db, `insert into orders(editor_id, product_id, buyer_email, amount_paise, max_downloads) values ($1,$2,'b@x.dev',49900,2) returning id`, [editorId, p.id]);
    const take = async () => (await db.query(`select * from consume_order_download('h1')`)).rows.length;
    expect(await take()).toBe(0); // unpaid
    await expect(db.query(`select mark_order_paid($1,'pay_s',100,'h1',now() + interval '7 days')`, [o.id])).rejects.toThrow(/amount mismatch/);
    await db.query(`select mark_order_paid($1,'pay_s',49900,'h1',now() + interval '7 days')`, [o.id]);
    expect(await take()).toBe(1);
    expect(await take()).toBe(1);
    expect(await take()).toBe(0); // cap of 2 reached
    await db.query(`update orders set download_count = 0, download_expires_at = now() - interval '1 second' where id=$1`, [o.id]);
    expect(await take()).toBe(0); // expired
  });
});
