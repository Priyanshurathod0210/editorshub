import { describe, it, expect, beforeEach } from "vitest";
import { createHash } from "node:crypto";
import { freshDb, as, one, type Db } from "./harness";
import { makeEditor } from "./fixtures";

let db: Db;
let owner: string; // asha@test.dev
let other: string; // ravi@test.dev
let third: string; // mira@test.dev

const SECRET = "x".repeat(60); // stands in for the app-encrypted secret
const hashes = (n = 8) => Array.from({ length: n }, (_, i) => createHash("sha256").update(`rc${i}`).digest("hex"));
const flag = async (uid: string) => (await one<{ f: boolean }>(db, `select is_platform_admin as f from profiles where id = $1`, [uid])).f;
const enroll = (uid: string, step = 100, ownerEmail: string | null = null) =>
  one<{ r: { role: string; iat: number } }>(db, `select enroll_platform_member($1, $2, $3, $4, $5) as r`, [uid, SECRET, hashes(), step, ownerEmail]);
const attempt = async (uid: string) => (await one<{ n: number }>(db, `select platform_unlock_attempt($1) as n`, [uid])).n;
const success = async (uid: string, step: number) => (await one<{ t: string | null }>(db, `select platform_unlock_success($1, $2) as t`, [uid, step])).t;

beforeEach(async () => {
  db = await freshDb();
  owner = (await makeEditor(db, "asha")).uid;
  other = (await makeEditor(db, "ravi")).uid;
  third = (await makeEditor(db, "mira")).uid;
});

describe("admin team: owner bootstrap", () => {
  it("the account named by ADMIN_OWNER_EMAIL becomes the owner, and only while there is none", async () => {
    await expect(enroll(owner, 100, null)).rejects.toThrow(/can't set up/);
    await expect(enroll(other, 100, "asha@test.dev")).rejects.toThrow(/can't set up/);
    const r = await enroll(owner, 100, " Asha@Test.dev ");
    expect(r.r.role).toBe("owner");
    expect(Number(r.r.iat)).toBeGreaterThan(0);
    expect(await one(db, `select email, role, last_used_step::int as s, enrolled_at is not null as e from platform_team where user_id = $1`, [owner])).toEqual({
      email: "asha@test.dev",
      role: "owner",
      s: 100,
      e: true,
    });
    expect(await flag(owner)).toBe(true);
    // Once there's an owner nobody else self-enrolls, not even with the right email or flag.
    await db.query(`update profiles set is_platform_admin = true where id = $1`, [other]);
    await expect(enroll(other, 100, "ravi@test.dev")).rejects.toThrow(/Only the owner/);
    await expect(enroll(owner, 101, "asha@test.dev")).rejects.toThrow(/already has an authenticator/);
  });

  it("an account already flagged as platform admin can become owner without the env; stray flags are cleared", async () => {
    await db.query(`update profiles set is_platform_admin = true where id in ($1, $2)`, [owner, other]);
    expect((await enroll(owner, 5)).r.role).toBe("owner");
    expect(await flag(owner)).toBe(true);
    expect(await flag(other)).toBe(false);
  });

  it("only one owner can exist", async () => {
    await enroll(owner, 1, "asha@test.dev");
    await expect(db.query(`insert into platform_team(user_id, email, role) values ($1, 'ravi@test.dev', 'owner')`, [other])).rejects.toThrow(/unique|duplicate/);
  });

  it("refuses a missing secret or malformed recovery hashes", async () => {
    await expect(db.query(`select enroll_platform_member($1, 'short', $2, 1, 'asha@test.dev')`, [owner, hashes()])).rejects.toThrow(/missing secret/);
    await expect(db.query(`select enroll_platform_member($1, $2, $3, 1, 'asha@test.dev')`, [owner, SECRET, ["nothex"]])).rejects.toThrow(/recovery/);
    await expect(db.query(`select enroll_platform_member($1, $2, $3, 1, 'asha@test.dev')`, [owner, SECRET, []])).rejects.toThrow(/recovery/);
  });
});

describe("admin team: members", () => {
  beforeEach(async () => {
    await enroll(owner, 100, "asha@test.dev");
  });

  it("the owner adds an existing account by email; the member enrolls their own authenticator", async () => {
    await expect(db.query(`select add_platform_member($1, 'nobody@x.dev')`, [owner])).rejects.toThrow(/No Dailie account uses nobody@x.dev/);
    const uid = (await one<{ u: string }>(db, `select add_platform_member($1, ' RAVI@test.dev') as u`, [owner])).u;
    expect(uid).toBe(other);
    expect(await flag(other)).toBe(true);
    expect(await one(db, `select role, added_by, enrolled_at from platform_team where user_id = $1`, [other])).toEqual({ role: "admin", added_by: owner, enrolled_at: null });
    await expect(db.query(`select add_platform_member($1, 'ravi@test.dev')`, [owner])).rejects.toThrow(/already on the team/);
    expect((await enroll(other, 7)).r.role).toBe("admin");
  });

  it("only the enrolled owner changes the team", async () => {
    await db.query(`select add_platform_member($1, 'ravi@test.dev')`, [owner]);
    await enroll(other, 7);
    await expect(db.query(`select add_platform_member($1, 'mira@test.dev')`, [other])).rejects.toThrow(/Only the owner/);
    await expect(db.query(`select remove_platform_member($1, $2)`, [other, owner])).rejects.toThrow(/Only the owner/);
    await expect(db.query(`select reset_platform_member_totp($1, $2)`, [other, owner])).rejects.toThrow(/Only the owner/);
    await expect(db.query(`select add_platform_member($1, 'mira@test.dev')`, [third])).rejects.toThrow(/Only the owner/);
  });

  it("removing a member clears their flag; the owner can't remove themselves", async () => {
    await db.query(`select add_platform_member($1, 'ravi@test.dev')`, [owner]);
    await expect(db.query(`select remove_platform_member($1, $1)`, [owner])).rejects.toThrow(/can't remove yourself/);
    expect((await one(db, `select remove_platform_member($1, $2) as e`, [owner, other])).e).toBe("ravi@test.dev");
    expect(await flag(other)).toBe(false);
    expect(await flag(owner)).toBe(true);
    await expect(db.query(`select remove_platform_member($1, $2)`, [owner, other])).rejects.toThrow(/Not on the team/);
  });

  it("reset clears the authenticator and voids open sessions; the member re-enrolls", async () => {
    await db.query(`select add_platform_member($1, 'ravi@test.dev')`, [owner]);
    await enroll(other, 7);
    const before = (await one(db, `select sessions_after from platform_team where user_id = $1`, [other])).sessions_after;
    await db.query(`select reset_platform_member_totp($1, $2)`, [owner, other]);
    const r = await one(db, `select totp_secret_enc, recovery_hashes, enrolled_at, last_used_step, sessions_after from platform_team where user_id = $1`, [other]);
    expect(r).toMatchObject({ totp_secret_enc: null, recovery_hashes: [], enrolled_at: null, last_used_step: null });
    expect(new Date(r.sessions_after).getTime()).toBeGreaterThanOrEqual(new Date(before).getTime());
    expect(await flag(other)).toBe(true);
    expect(await attempt(other)).toBe(-2);
    expect((await enroll(other, 9)).r.role).toBe("admin");
  });
});

describe("admin team: unlocking", () => {
  beforeEach(async () => {
    await enroll(owner, 100, "asha@test.dev");
  });

  it("a code's step is accepted once; the same or an older step is a replay", async () => {
    expect(await attempt(owner)).toBe(1);
    expect(await success(owner, 100)).toBeNull(); // the enrolment code itself
    expect(await success(owner, 101)).not.toBeNull();
    expect(await success(owner, 101)).toBeNull();
    expect(await success(owner, 99)).toBeNull();
    const r = await one(db, `select failed_attempts, last_used_step::int as s, last_unlock_at is not null as u from platform_team where user_id = $1`, [owner]);
    expect(r).toEqual({ failed_attempts: 0, s: 101, u: true });
  });

  it("five attempts without a match lock the member for 15 minutes; a lock that ran out starts over", async () => {
    for (let i = 1; i <= 5; i++) expect(await attempt(owner)).toBe(i);
    expect(await attempt(owner)).toBe(-1);
    const until = (await one(db, `select extract(epoch from locked_until - now())::int as s from platform_team where user_id = $1`, [owner])).s;
    expect(until).toBeGreaterThan(14 * 60);
    expect(until).toBeLessThanOrEqual(15 * 60);
    await db.query(`update platform_team set locked_until = now() - interval '1 second' where user_id = $1`, [owner]);
    expect(await attempt(owner)).toBe(1);
    expect((await one(db, `select locked_until from platform_team where user_id = $1`, [owner])).locked_until).toBeNull();
  });

  it("a match on the fifth attempt still opens and clears the lock", async () => {
    for (let i = 1; i <= 5; i++) await attempt(owner);
    expect(await success(owner, 200)).not.toBeNull();
    expect(await one(db, `select failed_attempts, locked_until from platform_team where user_id = $1`, [owner])).toEqual({ failed_attempts: 0, locked_until: null });
  });

  it("a recovery code works once", async () => {
    const h = hashes()[3];
    expect((await one(db, `select platform_use_recovery_code($1, $2) as t`, [owner, h])).t).not.toBeNull();
    expect((await one(db, `select platform_use_recovery_code($1, $2) as t`, [owner, h])).t).toBeNull();
    expect((await one(db, `select cardinality(recovery_hashes) as n from platform_team where user_id = $1`, [owner])).n).toBe(7);
    expect((await one(db, `select platform_use_recovery_code($1, $2) as t`, [other, hashes()[0]])).t).toBeNull();
  });

  it("lock moves sessions_after forward", async () => {
    await db.query(`update platform_team set sessions_after = now() - interval '1 hour' where user_id = $1`, [owner]);
    await db.query(`select platform_lock_sessions($1)`, [owner]);
    expect((await one(db, `select sessions_after > now() - interval '1 minute' as ok from platform_team where user_id = $1`, [owner])).ok).toBe(true);
  });
});

describe("admin team: access from the API roles", () => {
  beforeEach(async () => {
    await enroll(owner, 100, "asha@test.dev");
    await db.query(`select add_platform_member($1, 'ravi@test.dev')`, [owner]);
  });

  it("nobody but service_role calls the functions", async () => {
    for (const [role, uid] of [["authenticated", third], ["authenticated", owner], ["anon", null]] as const) {
      await as(db, role, uid, async () => {
        await expect(db.query(`select add_platform_member($1, 'mira@test.dev')`, [owner])).rejects.toThrow(/permission denied/);
        await expect(db.query(`select enroll_platform_member($1, $2, $3, 1, null)`, [third, SECRET, hashes()])).rejects.toThrow(/permission denied/);
        await expect(db.query(`select platform_unlock_success($1, 999)`, [owner])).rejects.toThrow(/permission denied/);
        await expect(db.query(`select platform_unlock_attempt($1)`, [owner])).rejects.toThrow(/permission denied/);
        await expect(db.query(`select reset_platform_member_totp($1, $2)`, [owner, other])).rejects.toThrow(/permission denied/);
      });
    }
    await as(db, "service_role", null, async () => {
      expect((await db.query(`select platform_unlock_attempt($1)`, [owner])).rows).toHaveLength(1);
    });
  });

  it("nobody writes the table through the API, and the secret columns are never readable", async () => {
    await as(db, "authenticated", third, async () => {
      await expect(db.query(`insert into platform_team(user_id, email, role) values ($1, 'mira@test.dev', 'owner')`, [third])).rejects.toThrow(/permission denied/);
      expect((await db.query(`select user_id, email from platform_team`)).rows).toHaveLength(0);
    });
    await as(db, "authenticated", owner, async () => {
      await expect(db.query(`update platform_team set role = 'owner' where user_id = $1`, [other])).rejects.toThrow(/permission denied/);
      await expect(db.query(`delete from platform_team`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`select totp_secret_enc from platform_team`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`select recovery_hashes from platform_team`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`select * from platform_team`)).rejects.toThrow(/permission denied/);
      // Admins (flagged by membership) may list who is on the team.
      expect((await db.query(`select user_id, email, role, enrolled_at from platform_team order by role desc`)).rows).toHaveLength(2);
    });
    await as(db, "anon", null, async () => {
      await expect(db.query(`select email from platform_team`)).rejects.toThrow(/permission denied/);
    });
  });

  it("a deleted account leaves the team", async () => {
    await db.query(`delete from auth.users where id = $1`, [other]);
    expect((await one(db, `select count(*)::int as n from platform_team where user_id = $1`, [other])).n).toBe(0);
  });
});
