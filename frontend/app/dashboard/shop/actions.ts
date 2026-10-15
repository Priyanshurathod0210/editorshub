"use server";

import { revalidatePath } from "next/cache";
import { requireEditor, requireFeature } from "@/server/auth";
import { attempt, check, optStr, str } from "@/server/actions";
import { rupeesToPaise } from "@backend/domain/money";
import type { ActionResult } from "@/components/action-form";
import { SHOP_ENABLED, SHOP_SOON_MESSAGE } from "@backend/config/features";

/** Every shop action refuses while the shop is switched off (backend/src/config/features.ts). */
function requireShopOpen() {
  if (!SHOP_ENABLED) throw new Error(SHOP_SOON_MESSAGE);
}

function fields(fd: FormData, editorId: string) {
  const price = rupeesToPaise(fd.get("price"));
  if (!price || price < 100) throw new Error("Price must be at least ₹1.");
  const file = optStr(fd, "file_path", 500);
  if (file && !file.startsWith(`${editorId}/`)) throw new Error("Unexpected file path.");
  return {
    title: str(fd, "title", 120) || "Untitled",
    description: optStr(fd, "description", 3000),
    price_paise: price,
    cover_url: optStr(fd, "cover_url", 500),
    file_path: file,
    published: fd.get("published") === "on",
  };
}

export async function createProduct(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    requireShopOpen();
    const { supabase, editor } = await requireEditor();
    await requireFeature(editor.id, "shop");
    const f = fields(fd, editor.id);
    if (f.published && !f.file_path) throw new Error("Upload the file before publishing.");
    const { error } = await supabase.from("products").insert({ ...f, editor_id: editor.id });
    check(error);
    revalidatePath("/dashboard/shop");
    revalidatePath("/", "layout");
    return "Product added.";
  });
}

export async function updateProduct(id: string, _: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    requireShopOpen();
    const { supabase, editor } = await requireEditor();
    const f = fields(fd, editor.id);
    if (f.published && !f.file_path) throw new Error("Upload the file before publishing.");
    const { error } = await supabase.from("products").update(f).eq("id", id);
    check(error);
    revalidatePath("/", "layout");
  });
}

export async function toggleShop(_: ActionResult, fd: FormData): Promise<ActionResult> {
  return attempt(async () => {
    requireShopOpen();
    const { supabase, editor } = await requireEditor();
    const on = fd.get("shop_enabled") === "on";
    if (on) await requireFeature(editor.id, "shop");
    const { error } = await supabase.from("editors").update({ shop_enabled: on }).eq("id", editor.id);
    check(error);
    revalidatePath("/", "layout");
    return on ? "Shop is visible on your site." : "Shop hidden.";
  });
}
