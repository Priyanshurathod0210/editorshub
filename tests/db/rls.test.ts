import { describe, it, expect, beforeEach } from "vitest";
import { freshDb, as, one, type Db } from "./harness";
import { makeEditor, makeClient, makeEngagement, makeReviewedDeliverable } from "./fixtures";

let db: Db;
let A: { uid: string; editorId: string };
let B: { uid: string; editorId: string };
let clientA: string;
let delivA: string;

beforeEach(async () => {
  db = await freshDb();
  A = await makeEditor(db, "asha");
  B = await makeEditor(db, "bilal");
  clientA = await makeClient(db, A.editorId);
  const g = await makeEngagement(db, A.editorId, clientA, "one_time");
  delivA = (await makeReviewedDeliverable(db, A.editorId, clientA, g)).deliverableId;
});

describe("tenant isolation", () => {
  it("editor B can't see or touch editor A's clients or deliverables", async () => {
    await as(db, "authenticated", B.uid, async () => {
      expect((await db.query(`select * from clients`)).rows).toHaveLength(0);
      expect((await db.query(`select * from deliverables`)).rows).toHaveLength(0);
      expect((await db.query(`select * from invoices`)).rows).toHaveLength(0);
      expect((await db.query(`update clients set name='pwned' where id=$1`, [clientA])).affectedRows).toBe(0);
      await expect(db.query(`insert into clients(editor_id, name) values ($1,'x')`, [A.editorId])).rejects.toThrow(/row-level security/);
    });
  });

  it("editor B can't attach a deliverable to A's engagement", async () => {
    const gA = await one<{ id: string }>(db, `select id from engagements where editor_id=$1`, [A.editorId]);
    const clientB = await makeClient(db, B.editorId, "Bee");
    await as(db, "authenticated", B.uid, async () => {
      await expect(
        db.query(`insert into deliverables(editor_id, engagement_id, client_id, title) values ($1,$2,$3,'x')`, [B.editorId, gA.id, clientB]),
      ).rejects.toThrow(/row-level security/);
    });
  });

  it("editor A sees own rows", async () => {
    await as(db, "authenticated", A.uid, async () => {
      expect((await db.query(`select * from clients`)).rows).toHaveLength(1);
      expect((await db.query(`select * from deliverables`)).rows).toHaveLength(1);
    });
  });

  it("an editor can't unlock work or mark invoices paid by writing columns or calling functions", async () => {
    await as(db, "authenticated", A.uid, async () => {
      await expect(db.query(`update deliverables set unlocked_at = now() where id=$1`, [delivA])).rejects.toThrow(/permission denied/);
      await expect(db.query(`update deliverables set status = 'approved' where id=$1`, [delivA])).rejects.toThrow(/permission denied/);
      await expect(db.query(`select mark_invoice_paid(gen_random_uuid(),'x',null,null)`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`select approve_deliverable($1,gen_random_uuid(),'x')`, [delivA])).rejects.toThrow(/permission denied/);
      await expect(
        db.query(`insert into invoices(editor_id, client_id, number, kind, status) values ($1,$2,'X','manual','paid')`, [A.editorId, clientA]),
      ).rejects.toThrow(/permission denied/);
    });
  });

  it("an editor can't make themselves platform admin, change plan, or unsuspend", async () => {
    await as(db, "authenticated", A.uid, async () => {
      await expect(db.query(`update profiles set is_platform_admin = true where id=$1`, [A.uid])).rejects.toThrow(/permission denied/);
      await expect(db.query(`update editor_subscriptions set plan_key='pro', status='active'`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`update editors set suspended=false`)).rejects.toThrow(/permission denied/);
    });
  });

  it("only service_role can read editors' payment secrets", async () => {
    await db.query(
      `insert into editor_payment_accounts(editor_id, razorpay_key_id, razorpay_key_secret_enc) values ($1,'rzp_test_x','enc')`,
      [A.editorId],
    );
    await as(db, "authenticated", A.uid, async () => {
      await expect(db.query(`select * from editor_payment_accounts`)).rejects.toThrow(/permission denied/);
    });
    await as(db, "anon", null, async () => {
      await expect(db.query(`select * from editor_payment_accounts`)).rejects.toThrow(/permission denied/);
    });
  });

  it("anon sees only published, unsuspended editors and their published work", async () => {
    await db.query(`insert into portfolio_projects(editor_id, title) values ($1,'Reel')`, [A.editorId]);
    const count = (sql: string) => as(db, "anon", null, async () => (await db.query(sql)).rows.length);
    expect(await count(`select * from editors`)).toBe(0);
    expect(await count(`select * from portfolio_projects`)).toBe(0);
    await db.query(`update editors set published = true where id=$1`, [A.editorId]);
    expect(await count(`select * from editors`)).toBe(1);
    expect(await count(`select * from portfolio_projects`)).toBe(1);
    expect(await count(`select * from clients`)).toBe(0);
    await db.query(`update editors set suspended = true where id=$1`, [A.editorId]);
    expect(await count(`select * from editors`)).toBe(0);
  });

  it("reserved slugs are rejected", async () => {
    await expect(makeEditor(db, "admin")).rejects.toThrow(/reserved/);
  });

  it("new editors start on a 14-day Pro trial", async () => {
    expect(await one(db, `select plan_key, status from editor_subscriptions where editor_id=$1`, [A.editorId]))
      .toMatchObject({ plan_key: "pro", status: "trialing" });
  });
});
