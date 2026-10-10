import { describe, it, expect, beforeEach } from "vitest";
import { freshDb, as, one, type Db } from "./harness";
import { makeEditor } from "./fixtures";

let db: Db;
let A: { uid: string; editorId: string };
let B: { uid: string; editorId: string };
let project: string;

async function makeProject(editorId: string, thumb: string | null = null) {
  const p = await one<{ id: string }>(db, `insert into portfolio_projects(editor_id, title, thumbnail_url) values ($1,'Reel',$2) returning id`, [editorId, thumb]);
  return p.id;
}

const src = (editorId: string, name = "a.mov") => `${editorId}/portfolio/${name}`;

beforeEach(async () => {
  db = await freshDb();
  A = await makeEditor(db, "asha");
  B = await makeEditor(db, "bilal");
  project = await makeProject(A.editorId);
});

describe("portfolio video jobs", () => {
  it("queues, converts and points the project at the web copy, poster as thumbnail", async () => {
    expect((await one(db, `select queue_media_job($1,$2,5000,'reel.mov') as r`, [project, src(A.editorId)])).r).toBeNull();
    const j = await one<{ id: string; attempts: number; status: string }>(db, `select * from claim_media_job()`);
    expect(j).toMatchObject({ status: "processing", attempts: 1 });
    expect((await one(db, `select complete_media_job($1,$2,'https://x/v.mp4','https://x/p.jpg') as ok`, [j.id, src(A.editorId)])).ok).toBe(true);
    expect(await one(db, `select video_url, thumbnail_url from portfolio_projects where id=$1`, [project])).toEqual({ video_url: "https://x/v.mp4", thumbnail_url: "https://x/p.jpg" });
    expect((await one(db, `select status from media_jobs where project_id=$1`, [project])).status).toBe("ready");
  });

  it("keeps a thumbnail the editor chose", async () => {
    const p = await makeProject(A.editorId, "https://mine/thumb.png");
    await db.query(`select queue_media_job($1,$2,5000,null)`, [p, src(A.editorId)]);
    const j = await one<{ id: string }>(db, `select * from claim_media_job()`);
    await db.query(`select complete_media_job($1,$2,'https://x/v.mp4','https://x/p.jpg')`, [j.id, src(A.editorId)]);
    expect((await one(db, `select thumbnail_url from portfolio_projects where id=$1`, [p])).thumbnail_url).toBe("https://mine/thumb.png");
  });

  it("refuses an original outside the editor's own portfolio folder", async () => {
    await expect(db.query(`select queue_media_job($1,$2,5000,null)`, [project, src(B.editorId)])).rejects.toThrow(/does not belong/);
    await expect(db.query(`select queue_media_job($1,$2,5000,null)`, [project, `${A.editorId}/some-deliverable/master.mp4`])).rejects.toThrow(/does not belong/);
    await expect(db.query(`select queue_media_job($1,$2,5000,null)`, [project, `${A.editorId}/portfolio/../x/master.mp4`])).rejects.toThrow(/does not belong/);
  });

  it("a new upload replaces the job and hands back the old original; a stale conversion changes nothing", async () => {
    await db.query(`select queue_media_job($1,$2,5000,null)`, [project, src(A.editorId, "one.mov")]);
    const j = await one<{ id: string }>(db, `select * from claim_media_job()`);
    const r = await one(db, `select queue_media_job($1,$2,6000,null) as r`, [project, src(A.editorId, "two.mov")]);
    expect(r.r).toBe(src(A.editorId, "one.mov"));
    expect(await one(db, `select status, attempts, source_bytes from media_jobs where project_id=$1`, [project])).toEqual({ status: "pending", attempts: 0, source_bytes: 6000 });
    // The worker that was converting "one.mov" finishes late.
    expect((await one(db, `select complete_media_job($1,$2,'https://x/old.mp4',null) as ok`, [j.id, src(A.editorId, "one.mov")])).ok).toBe(false);
    expect((await one(db, `select video_url from portfolio_projects where id=$1`, [project])).video_url).toBeNull();
    await db.query(`select fail_media_job($1,$2,'late failure')`, [j.id, src(A.editorId, "one.mov")]);
    expect((await one(db, `select status, last_error from media_jobs where project_id=$1`, [project]))).toEqual({ status: "pending", last_error: null });
  });

  it("retries a failed conversion, then gives up after three attempts", async () => {
    await db.query(`select queue_media_job($1,$2,5000,null)`, [project, src(A.editorId)]);
    for (let i = 1; i <= 3; i++) {
      const j = await one<{ id: string; attempts: number }>(db, `select * from claim_media_job()`);
      expect(j.attempts).toBe(i);
      await db.query(`select fail_media_job($1,$2,'bad file')`, [j.id, src(A.editorId)]);
    }
    expect(await one(db, `select status, last_error from media_jobs where project_id=$1`, [project])).toEqual({ status: "failed", last_error: "bad file" });
    expect((await one(db, `select (claim_media_job()).id as id`)).id).toBeNull();
  });

  it("cancelling returns the original's path; deleting the project removes the job", async () => {
    await db.query(`select queue_media_job($1,$2,5000,null)`, [project, src(A.editorId)]);
    expect((await one(db, `select cancel_media_job($1) as p`, [project])).p).toBe(src(A.editorId));
    expect((await one(db, `select cancel_media_job($1) as p`, [project])).p).toBeNull();
    await db.query(`select queue_media_job($1,$2,5000,null)`, [project, src(A.editorId)]);
    await db.query(`delete from portfolio_projects where id=$1`, [project]);
    expect((await db.query(`select * from media_jobs`)).rows).toHaveLength(0);
  });

  it("editors read only their own jobs and can't write them or call the functions", async () => {
    await db.query(`select queue_media_job($1,$2,5000,null)`, [project, src(A.editorId)]);
    await as(db, "authenticated", A.uid, async () => {
      expect((await db.query(`select status from media_jobs`)).rows).toHaveLength(1);
      await expect(db.query(`update media_jobs set status='ready'`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`insert into media_jobs(editor_id, project_id, source_path, source_bytes) values ($1,$2,'x',1)`, [A.editorId, project])).rejects.toThrow(/permission denied/);
      await expect(db.query(`select queue_media_job($1,$2,1,null)`, [project, src(A.editorId)])).rejects.toThrow(/permission denied/);
      await expect(db.query(`select complete_media_job(gen_random_uuid(),'x','y','z')`)).rejects.toThrow(/permission denied/);
      await expect(db.query(`select claim_media_job()`)).rejects.toThrow(/permission denied/);
    });
    await as(db, "authenticated", B.uid, async () => {
      expect((await db.query(`select * from media_jobs`)).rows).toHaveLength(0);
    });
    await as(db, "anon", null, async () => {
      await expect(db.query(`select * from media_jobs`)).rejects.toThrow(/permission denied/);
    });
  });
});
