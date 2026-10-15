import { describe, it, expect, beforeEach } from "vitest";
import { randomUUID } from "node:crypto";
import { freshDb, as, one, type Db } from "./harness";
import { makeEditor } from "./fixtures";

let db: Db;
let A: { uid: string; editorId: string };
let B: { uid: string; editorId: string };
let adminUid: string;

const fp = (n: number) => n.toString(16).padStart(32, "0");
const record = (f: string, extra: Partial<{ source: string; message: string; stack: string | null; path: string | null; digest: string | null; editor: string | null }> = {}) =>
  one<{ id: string | null }>(db, `select record_error_event($1,$2,$3,$4,$5,$6,$7) as id`, [
    f, extra.source ?? "server", extra.message ?? "boom", extra.stack ?? null, extra.path ?? null, extra.digest ?? null, extra.editor ?? null,
  ]);

beforeEach(async () => {
  db = await freshDb();
  A = await makeEditor(db, "asha");
  B = await makeEditor(db, "bilal");
  adminUid = randomUUID();
  await db.query(`select approve_early_access_email('ops@test.dev', 'admin')`);
  await db.query(`insert into auth.users(id, email) values ($1, 'ops@test.dev')`, [adminUid]);
  await db.query(`update profiles set is_platform_admin = true where id = $1`, [adminUid]);
});

describe("feedback_reports", () => {
  it("checks message length, status and the resolved_at pairing", async () => {
    await expect(db.query(`insert into feedback_reports(editor_id, user_id, message) values ($1,$2,'   ')`, [A.editorId, A.uid])).rejects.toThrow(/check/);
    await expect(db.query(`insert into feedback_reports(editor_id, user_id, message) values ($1,$2,$3)`, [A.editorId, A.uid, "x".repeat(2001)])).rejects.toThrow(/check/);
    await expect(db.query(`insert into feedback_reports(editor_id, user_id, message, path) values ($1,$2,'hi',$3)`, [A.editorId, A.uid, "/" + "p".repeat(500)])).rejects.toThrow(/check/);
    const r = await one<{ id: string; status: string }>(db, `insert into feedback_reports(editor_id, user_id, message, path) values ($1,$2,'The invoice page hangs','/dashboard/invoices') returning id, status`, [A.editorId, A.uid]);
    expect(r.status).toBe("open");
    await expect(db.query(`update feedback_reports set status='resolved' where id=$1`, [r.id])).rejects.toThrow(/check/);
    await expect(db.query(`update feedback_reports set status='closed', resolved_at=now() where id=$1`, [r.id])).rejects.toThrow(/check/);
    await db.query(`update feedback_reports set status='resolved', resolved_at=now() where id=$1`, [r.id]);
  });

  it("editors read only their own reports and can't write any; admins read all; anon nothing", async () => {
    await db.query(`insert into feedback_reports(editor_id, user_id, message) values ($1,$2,'mine')`, [A.editorId, A.uid]);
    await db.query(`insert into feedback_reports(editor_id, user_id, message) values ($1,$2,'theirs')`, [B.editorId, B.uid]);
    await as(db, "authenticated", A.uid, async () => {
      expect((await db.query<{ message: string }>(`select message from feedback_reports`)).rows.map((r) => r.message)).toEqual(["mine"]);
      await expect(db.query(`insert into feedback_reports(editor_id, user_id, message) values ($1,$2,'forged')`, [A.editorId, A.uid])).rejects.toThrow(/permission denied/);
      await expect(db.query(`update feedback_reports set status='resolved', resolved_at=now()`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`delete from feedback_reports`)).rejects.toThrow(/permission denied/);
    });
    await as(db, "authenticated", adminUid, async () => {
      expect((await db.query(`select * from feedback_reports`)).rows).toHaveLength(2);
      await expect(db.query(`update feedback_reports set status='resolved', resolved_at=now()`)).rejects.toThrow(/permission denied/);
    });
    await as(db, "anon", null, async () => {
      await expect(db.query(`select * from feedback_reports`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`insert into feedback_reports(message) values ('spam')`)).rejects.toThrow(/permission denied/);
    });
  });

  it("keeps the report when the editor is deleted", async () => {
    await db.query(`insert into feedback_reports(editor_id, user_id, message) values ($1,$2,'mine')`, [A.editorId, A.uid]);
    await db.query(`delete from editors where id=$1`, [A.editorId]);
    expect(await one(db, `select editor_id, message from feedback_reports`)).toEqual({ editor_id: null, message: "mine" });
  });
});

describe("error_events and record_error_event()", () => {
  it("groups by fingerprint: counts, last seen, latest details", async () => {
    const first = await record(fp(1), { message: "TypeError: x is undefined", stack: "at a", path: "/dashboard", digest: "111" });
    await db.query(`update error_events set first_seen = now() - interval '1 day', last_seen = now() - interval '1 day'`);
    const second = await record(fp(1), { message: "TypeError: y is undefined", stack: "at b", path: "/dashboard/clients", editor: A.editorId });
    expect(second.id).toBe(first.id);
    const row = await one(db, `select count, message, stack, path, digest, editor_id, last_seen > first_seen as moved from error_events`);
    expect(row).toEqual({ count: 2, message: "TypeError: x is undefined", stack: "at b", path: "/dashboard/clients", digest: "111", editor_id: A.editorId, moved: true });
    await record(fp(2));
    expect((await db.query(`select * from error_events`)).rows).toHaveLength(2);
  });

  it("concurrent sightings of one error never lose a count or duplicate the group", async () => {
    await Promise.all(Array.from({ length: 25 }, () => record(fp(7), { source: "client" })));
    expect(await one(db, `select count(*)::int as groups, sum(count)::int as hits from error_events`)).toEqual({ groups: 1, hits: 25 });
  });

  it("reopens a resolved group when it happens again", async () => {
    await record(fp(3));
    await db.query(`update error_events set resolved = true`);
    await record(fp(3));
    expect(await one(db, `select resolved, count from error_events`)).toEqual({ resolved: false, count: 2 });
  });

  it("truncates long input, drops an unknown editor, rejects a bad source or fingerprint", async () => {
    await record(fp(4), { message: "m".repeat(5000), stack: "s".repeat(20000), path: "/" + "p".repeat(900), digest: "d".repeat(300), editor: randomUUID() });
    expect(await one(db, `select length(message) as m, length(stack) as s, length(path) as p, length(digest) as d, editor_id from error_events`)).toEqual({ m: 1000, s: 8000, p: 500, d: 100, editor_id: null });
    await expect(record(fp(5), { source: "browser" })).rejects.toThrow(/bad error source/);
    await expect(record("not-hex")).rejects.toThrow(/check/);
  });

  it("caps new groups at 500 an hour; known groups still count", async () => {
    await db.query(`insert into error_events(fingerprint, source, message) select lpad(to_hex(g), 32, '0'), 'client', 'flood' from generate_series(1000, 1499) g`);
    expect((await record(fp(9999))).id).toBeNull();
    expect((await one(db, `select count(*)::int as n from error_events where fingerprint = $1`, [fp(9999)])).n).toBe(0);
    const known = await record(fp(1000));
    expect(known.id).not.toBeNull();
    expect((await one(db, `select count from error_events where fingerprint = $1`, [fp(1000)])).count).toBe(2);
  });

  it("only admins read errors; nobody but service_role writes or records", async () => {
    await record(fp(6), { editor: A.editorId });
    await as(db, "authenticated", A.uid, async () => {
      expect((await db.query(`select * from error_events`)).rows).toHaveLength(0);
      await expect(db.query(`select record_error_event($1,'client','x',null,null,null,null)`, [fp(8)])).rejects.toThrow(/permission denied/);
      await expect(db.query(`insert into error_events(fingerprint, source, message) values ($1,'client','x')`, [fp(8)])).rejects.toThrow(/permission denied/);
      await expect(db.query(`update error_events set resolved = true`)).rejects.toThrow(/permission denied/);
    });
    await as(db, "authenticated", adminUid, async () => {
      expect((await db.query(`select * from error_events`)).rows).toHaveLength(1);
      await expect(db.query(`update error_events set resolved = true`)).rejects.toThrow(/permission denied/);
    });
    await as(db, "anon", null, async () => {
      await expect(db.query(`select * from error_events`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`select record_error_event($1,'client','x',null,null,null,null)`, [fp(8)])).rejects.toThrow(/permission denied/);
    });
    await as(db, "service_role", null, async () => {
      expect((await one(db, `select record_error_event($1,'worker','x',null,null,null,null) as id`, [fp(8)])).id).toBeTruthy();
    });
  });
});
