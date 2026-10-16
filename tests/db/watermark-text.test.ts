import { describe, it, expect, beforeEach } from "vitest";
import { freshDb, as, one, type Db } from "./harness";
import { makeEditor } from "./fixtures";

let db: Db;
let A: { uid: string; editorId: string };
let B: { uid: string; editorId: string };

beforeEach(async () => {
  db = await freshDb();
  A = await makeEditor(db, "asha");
  B = await makeEditor(db, "bilal");
});

describe("editor watermark text", () => {
  it("an editor sets and clears their own line", async () => {
    await as(db, "authenticated", A.uid, async () => {
      expect((await db.query(`update editors set watermark_text='Asha Rao Films · draft' where id=$1`, [A.editorId])).affectedRows).toBe(1);
      expect(await one(db, `select watermark_text from editors where id=$1`, [A.editorId])).toEqual({ watermark_text: "Asha Rao Films · draft" });
      expect((await db.query(`update editors set watermark_text=null where id=$1`, [A.editorId])).affectedRows).toBe(1);
    });
  });

  it("can't touch another editor's line", async () => {
    await as(db, "authenticated", B.uid, async () => {
      expect((await db.query(`update editors set watermark_text='pwned' where id=$1`, [A.editorId])).affectedRows).toBe(0);
    });
    expect(await one(db, `select watermark_text from editors where id=$1`, [A.editorId])).toEqual({ watermark_text: null });
  });

  it("rejects blank, over-long or control-character text", async () => {
    await as(db, "authenticated", A.uid, async () => {
      for (const bad of ["   ", "x".repeat(81), "line\nbreak"]) {
        await expect(db.query(`update editors set watermark_text=$1 where id=$2`, [bad, A.editorId])).rejects.toThrow(/check constraint/);
      }
    });
  });
});
