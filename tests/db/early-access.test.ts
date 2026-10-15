import { describe, it, expect, beforeEach } from "vitest";
import { createHash, randomUUID } from "node:crypto";
import { freshDb, as, one, type Db } from "./harness";
import { makeEditor } from "./fixtures";

let db: Db;
let A: { uid: string; editorId: string };
let admin: string;

const hash = (code: string) => createHash("sha256").update(code).digest("hex");

async function makeCode(code: string, extra: Partial<{ max_uses: number; expires_at: string; disabled_at: string }> = {}) {
  const r = await one<{ id: string }>(
    db,
    `insert into early_access_codes(code_hash, hint, label, max_uses, expires_at, disabled_at) values ($1, right($2, 4), 'test', $3, $4, $5) returning id`,
    [hash(code), code, extra.max_uses ?? 1, extra.expires_at ?? null, extra.disabled_at ?? null],
  );
  return r.id;
}

const status = async (email: string) => (await one<{ s: string }>(db, `select early_access_status($1) as s`, [email])).s;
const signUp = (email: string) => db.query(`insert into auth.users(id, email) values ($1, $2)`, [randomUUID(), email]);

beforeEach(async () => {
  db = await freshDb();
  A = await makeEditor(db, "asha");
  const ad = await makeEditor(db, "root");
  admin = ad.uid;
  await db.query(`update profiles set is_platform_admin = true where id = $1`, [admin]);
});

describe("early access", () => {
  it("records a request once per email, fills gaps, never changes status or source", async () => {
    expect((await one(db, `select request_early_access('Mira@Studio.dev ', null, null, 'landing') as s`)).s).toBe("requested");
    await db.query(`select request_early_access('mira@studio.dev', 'Mira', 'Weddings', 'sign-in attempt')`);
    const r = await one(db, `select * from early_access_requests where email = 'mira@studio.dev'`);
    expect(r).toMatchObject({ name: "Mira", edits: "Weddings", source: "landing", status: "requested" });
    expect((await db.query(`select * from early_access_requests where email like 'mira%'`)).rows).toHaveLength(1);
    expect(await status("MIRA@studio.dev")).toBe("requested");
    expect(await status("nobody@x.dev")).toBe("none");
    expect(await status("asha@test.dev")).toBe("account");
  });

  it("blocks creating an auth user for an email that isn't approved", async () => {
    await expect(signUp("stranger@x.dev")).rejects.toThrow(/early access/);
    await db.query(`select request_early_access('waiting@x.dev', null, null, 'landing')`);
    await expect(signUp("waiting@x.dev")).rejects.toThrow(/early access/);
    await expect(db.query(`insert into auth.users(id, email) values ($1, null)`, [randomUUID()])).rejects.toThrow(/early access/);
    expect((await one(db, `select count(*)::int as n from profiles where email in ('stranger@x.dev','waiting@x.dev')`)).n).toBe(0);
  });

  it("an admin's approval lets the email sign up and marks it signed up; decline blocks again", async () => {
    await db.query(`select request_early_access('ravi@x.dev', 'Ravi', null, 'landing')`);
    const id = (await one<{ id: string }>(db, `select id from early_access_requests where email = 'ravi@x.dev'`)).id;
    await db.query(`select review_early_access($1, 'declined', $2)`, [id, admin]);
    await expect(signUp("ravi@x.dev")).rejects.toThrow(/early access/);
    await db.query(`select review_early_access($1, 'approved', $2)`, [id, admin]);
    expect(await one(db, `select status, approved_by, declined_at from early_access_requests where id = $1`, [id])).toEqual({ status: "approved", approved_by: admin, declined_at: null });
    await signUp("ravi@x.dev");
    expect((await one(db, `select signed_up_at from early_access_requests where id = $1`, [id])).signed_up_at).not.toBeNull();
    expect(await status("ravi@x.dev")).toBe("account");
  });

  it("only a platform admin can review, and only to a known status", async () => {
    await db.query(`select request_early_access('ravi@x.dev', null, null, 'landing')`);
    const id = (await one<{ id: string }>(db, `select id from early_access_requests where email = 'ravi@x.dev'`)).id;
    await expect(db.query(`select review_early_access($1, 'approved', $2)`, [id, A.uid])).rejects.toThrow(/platform admin/);
    await expect(db.query(`select review_early_access($1, 'vip', $2)`, [id, admin])).rejects.toThrow(/unknown status/);
    await expect(db.query(`select review_early_access($1, 'approved', $2)`, [randomUUID(), admin])).rejects.toThrow(/not found/);
  });

  it("a code approves an email atomically, counts uses, and stops at its limit", async () => {
    const code = await makeCode("ABCDE-FGHJK", { max_uses: 2 });
    await db.query(`select request_early_access('one@x.dev', null, null, 'sign-in attempt')`);
    await db.query(`select review_early_access((select id from early_access_requests where email='one@x.dev'), 'declined', $1)`, [admin]);
    expect((await one(db, `select redeem_early_access_code($1, 'one@x.dev') as r`, [hash("ABCDE-FGHJK")])).r).toBe("approved");
    expect(await one(db, `select status, code_id, source from early_access_requests where email='one@x.dev'`)).toEqual({ status: "approved", code_id: code, source: "sign-in attempt" });
    // Same email again: no use spent.
    expect((await one(db, `select redeem_early_access_code($1, 'one@x.dev') as r`, [hash("ABCDE-FGHJK")])).r).toBe("approved");
    expect((await one(db, `select uses from early_access_codes where id=$1`, [code])).uses).toBe(1);
    expect((await one(db, `select redeem_early_access_code($1, 'two@x.dev') as r`, [hash("ABCDE-FGHJK")])).r).toBe("approved");
    expect((await one(db, `select redeem_early_access_code($1, 'three@x.dev') as r`, [hash("ABCDE-FGHJK")])).r).toBe("invalid");
    expect((await one(db, `select uses from early_access_codes where id=$1`, [code])).uses).toBe(2);
    expect(await status("three@x.dev")).toBe("none");
    await signUp("two@x.dev");
    expect(await status("two@x.dev")).toBe("account");
  });

  it("refuses unknown, disabled and expired codes", async () => {
    await makeCode("DISAB-LEDXX", { disabled_at: new Date().toISOString() });
    await makeCode("EXPIR-EDXXX", { expires_at: new Date(Date.now() - 1000).toISOString() });
    for (const c of ["NOPE0-NOPE0", "DISAB-LEDXX", "EXPIR-EDXXX"]) {
      expect((await one(db, `select redeem_early_access_code($1, 'z@x.dev') as r`, [hash(c)])).r).toBe("invalid");
    }
    expect(await status("z@x.dev")).toBe("none");
  });

  it("open sign-up approves an email without undoing an earlier approval", async () => {
    await db.query(`select approve_early_access_email('open@x.dev', 'open sign-up')`);
    expect(await one(db, `select status, source from early_access_requests where email='open@x.dev'`)).toEqual({ status: "approved", source: "open sign-up" });
    await signUp("open@x.dev");
    expect(await status("open@x.dev")).toBe("account");
  });

  it("nobody but service_role can call the functions; only admins can read the tables, and never a code's hash", async () => {
    await makeCode("ABCDE-FGHJK");
    await db.query(`select request_early_access('mira@x.dev', null, null, 'landing')`);
    for (const role of ["anon", "authenticated"] as const) {
      await as(db, role, role === "anon" ? null : A.uid, async () => {
        await expect(db.query(`select request_early_access('a@x.dev', null, null, 'landing')`)).rejects.toThrow(/permission denied/);
        await expect(db.query(`select redeem_early_access_code($1, 'a@x.dev')`, [hash("ABCDE-FGHJK")])).rejects.toThrow(/permission denied/);
        await expect(db.query(`select early_access_status('a@x.dev')`)).rejects.toThrow(/permission denied/);
        await expect(db.query(`select approve_early_access_email('a@x.dev', 'admin')`)).rejects.toThrow(/permission denied/);
        await expect(db.query(`insert into early_access_requests(email, source, status) values ('a@x.dev', 'landing', 'approved')`)).rejects.toThrow(/permission denied/);
        await expect(db.query(`update early_access_codes set uses = 0`)).rejects.toThrow(/permission denied/);
      });
    }
    await as(db, "anon", null, async () => {
      await expect(db.query(`select email from early_access_requests`)).rejects.toThrow(/permission denied/);
    });
    await as(db, "authenticated", A.uid, async () => {
      expect((await db.query(`select email from early_access_requests`)).rows).toHaveLength(0);
      expect((await db.query(`select id from early_access_codes`)).rows).toHaveLength(0);
    });
    await as(db, "authenticated", admin, async () => {
      expect((await db.query(`select email from early_access_requests where email = 'mira@x.dev'`)).rows).toHaveLength(1);
      expect((await db.query(`select id, hint, uses from early_access_codes`)).rows).toHaveLength(1);
      await expect(db.query(`select code_hash from early_access_codes`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`update early_access_requests set status = 'approved'`)).rejects.toThrow(/permission denied/);
    });
  });
});
