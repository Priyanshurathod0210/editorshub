import { describe, it, expect, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";
import { freshDb, as, one, type Db } from "./harness";
import { approve, canDownload, deliverable, makeClient, makeEditor, makeEngagement, makeReviewedDeliverable } from "./fixtures";

let db: Db;
let A: { uid: string; editorId: string };
let B: { uid: string; editorId: string };

beforeEach(async () => {
  db = await freshDb();
  A = await makeEditor(db, "asha");
  B = await makeEditor(db, "bilal");
});

const upsert = `insert into editor_payout_details(editor_id, upi_id, upi_payee_name, upi_qr_path, bank_account_name, bank_account_number, bank_ifsc, bank_name)
  values ($1,$2,$3,$4,$5,$6,$7,$8)`;
const qr = (editorId: string) => `${editorId}/payout/${randomUUID()}.png`;
const full = (editorId: string) => [editorId, "asha@okicici", "Asha Rao", qr(editorId), "Asha Rao", "50100123456789", "HDFC0001234", "HDFC Bank"];

describe("editor payout details", () => {
  it("an editor saves, edits and clears their own details", async () => {
    await as(db, "authenticated", A.uid, async () => {
      await db.query(upsert, full(A.editorId));
      expect((await db.query(`update editor_payout_details set upi_id='asha2@ybl' where editor_id=$1`, [A.editorId])).affectedRows).toBe(1);
      const r = await one(db, `select upi_id, bank_ifsc from editor_payout_details`);
      expect(r).toEqual({ upi_id: "asha2@ybl", bank_ifsc: "HDFC0001234" });
      expect((await db.query(`delete from editor_payout_details where editor_id=$1`, [A.editorId])).affectedRows).toBe(1);
    });
  });

  it("other editors and anon can't read or write them; admins can read", async () => {
    await as(db, "authenticated", A.uid, () => db.query(upsert, full(A.editorId)));
    await as(db, "authenticated", B.uid, async () => {
      expect((await db.query(`select * from editor_payout_details`)).rows).toHaveLength(0);
      expect((await db.query(`update editor_payout_details set upi_id='thief@ybl' where editor_id=$1`, [A.editorId])).affectedRows).toBe(0);
      expect((await db.query(`delete from editor_payout_details where editor_id=$1`, [A.editorId])).affectedRows).toBe(0);
      await expect(db.query(upsert, [A.editorId, "thief@ybl", "Thief", null, null, null, null, null])).rejects.toThrow(/row-level security|duplicate key/);
    });
    await as(db, "anon", null, async () => {
      await expect(db.query(`select * from editor_payout_details`)).rejects.toThrow(/permission denied/);
    });
    await db.query(`update profiles set is_platform_admin = true where id=$1`, [B.uid]);
    await as(db, "authenticated", B.uid, async () => {
      expect((await db.query(`select * from editor_payout_details`)).rows).toHaveLength(1);
      expect((await db.query(`update editor_payout_details set upi_id='admin@ybl'`)).affectedRows).toBe(0);
    });
  });

  it("an editor can't point their QR at another editor's files or anything outside payout/", async () => {
    await as(db, "authenticated", A.uid, async () => {
      const row = (path: string) => [A.editorId, "asha@okicici", "Asha", path, null, null, null, null];
      await expect(db.query(upsert, row(`${B.editorId}/payout/${randomUUID()}.png`))).rejects.toThrow(/check constraint/);
      await expect(db.query(upsert, row(`${A.editorId}/${randomUUID()}/master.mp4`))).rejects.toThrow(/check constraint/);
      await expect(db.query(upsert, row(`${A.editorId}/payout/../${randomUUID()}/x.png`))).rejects.toThrow(/check constraint/);
      await expect(db.query(upsert, row(`${A.editorId}/payout/qr.mp4`))).rejects.toThrow(/check constraint/);
    });
  });

  it("rejects malformed UPI IDs, IFSC codes and account numbers, and half-filled parts", async () => {
    const bad: unknown[][] = [
      [A.editorId, "asha", "Asha", null, null, null, null, null],
      [A.editorId, "asha@ok icici", "Asha", null, null, null, null, null],
      [A.editorId, "asha@okicici", null, null, null, null, null, null],
      [A.editorId, null, null, null, "Asha", "12345678", "HDFC0001234", null],
      [A.editorId, null, null, null, "Asha", "1234567890123456789", "HDFC0001234", null],
      [A.editorId, null, null, null, "Asha", "123456789", "HDFC1001234", null],
      [A.editorId, null, null, null, "Asha", "123456789", "hdfc0001234", null],
      [A.editorId, null, null, null, "Asha", "123456789", null, null],
      [A.editorId, null, null, null, null, null, null, "HDFC Bank"],
    ];
    await as(db, "authenticated", A.uid, async () => {
      for (const row of bad) await expect(db.query(upsert, row)).rejects.toThrow(/check constraint/);
    });
  });

  it("go when the editor is deleted", async () => {
    await as(db, "authenticated", A.uid, () => db.query(upsert, full(A.editorId)));
    await db.query(`delete from editors where id=$1`, [A.editorId]);
    expect((await db.query(`select * from editor_payout_details`)).rows).toHaveLength(0);
  });
});

describe("client's I've-paid note on an invoice", () => {
  it("is written by the service role only, and changes nothing about payment or unlock", async () => {
    const client = await makeClient(db, A.editorId);
    const g = await makeEngagement(db, A.editorId, client, "one_time");
    const { deliverableId, versionId } = await makeReviewedDeliverable(db, A.editorId, client, g);
    const r = await approve(db, deliverableId, versionId);
    expect(r.invoice_id).toBeTruthy();

    await as(db, "authenticated", A.uid, async () => {
      await expect(db.query(`update invoices set client_reported_paid_at = now(), client_payment_ref = 'x' where id=$1`, [r.invoice_id])).rejects.toThrow(/permission denied/);
      // The editor can read it.
      expect((await db.query(`select client_reported_paid_at from invoices where id=$1`, [r.invoice_id])).rows).toHaveLength(1);
    });
    await as(db, "authenticated", B.uid, async () => {
      expect((await db.query(`select client_payment_ref from invoices where id=$1`, [r.invoice_id])).rows).toHaveLength(0);
    });

    // What the portal action does, as service_role.
    await as(db, "service_role", null, () =>
      db.query(`update invoices set client_reported_paid_at = now(), client_payment_ref = '412345678901' where id=$1 and status='issued'`, [r.invoice_id]),
    );
    const inv = await one(db, `select status, paid_at, client_payment_ref, client_reported_paid_at from invoices where id=$1`, [r.invoice_id]);
    expect(inv.status).toBe("issued");
    expect(inv.paid_at).toBeNull();
    expect(inv.client_payment_ref).toBe("412345678901");
    expect(inv.client_reported_paid_at).toBeTruthy();
    expect((await deliverable(db, deliverableId)).unlocked_at).toBeNull();
    expect(await canDownload(db, deliverableId)).toBe(false);

    await expect(db.query(`update invoices set client_payment_ref = $2 where id=$1`, [r.invoice_id, "x".repeat(101)])).rejects.toThrow(/check constraint/);

    // The editor marks it paid the usual way: that's what unlocks.
    const total = (await one<{ total_paise: number }>(db, `select total_paise from invoices where id=$1`, [r.invoice_id])).total_paise;
    await db.query(`select mark_invoice_paid($1,'offline',null,$2)`, [r.invoice_id, total]);
    expect((await deliverable(db, deliverableId)).unlocked_at).not.toBeNull();
  });
});
