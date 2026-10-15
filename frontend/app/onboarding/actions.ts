"use server";

import { redirect } from "next/navigation";
import { getUser } from "@/server/auth";
import { attempt, optStr, str } from "@/server/actions";
import { SLUG_RE } from "@backend/domain/tenant";
import { TEMPLATES } from "@/templates/registry";
import { CHARACTERS } from "@/components/characters";
import type { ActionResult } from "@/components/action-form";
import { LIMITS, within } from "@backend/portfolio/limits";

const DEFAULT_CONTENT = {
  services: [
    { title: "Long-form edit", body: "Documentaries, brand films and interviews, from selects to picture lock." },
    { title: "Short-form", body: "Reels, shorts and ad cutdowns built for the first three seconds." },
    { title: "Finishing", body: "Colour, sound polish and delivery masters for every platform." },
  ],
  process: [
    { title: "Brief", body: "We agree the story, the references and the deadline." },
    { title: "First cut", body: "You review a watermarked preview and leave notes on the exact frame." },
    { title: "Revisions", body: "I work through every note until you approve." },
    { title: "Delivery", body: "Full-quality files unlock the moment the invoice is settled." },
  ],
  stats: [],
  socials: [],
  tools: ["Premiere Pro", "DaVinci Resolve", "After Effects"],
};

export async function createEditor(_: ActionResult, fd: FormData): Promise<ActionResult> {
  let created = false;
  const res = await attempt(async () => {
    const { supabase, user } = await getUser();
    if (!user) throw new Error("Please sign in again.");
    const slug = str(fd, "slug", 32).toLowerCase();
    if (!SLUG_RE.test(slug)) throw new Error("Your address must be 3-32 lowercase letters, numbers or dashes, not starting or ending with a dash.");
    const template = str(fd, "template_key");
    const character = str(fd, "character_key");
    const headline = optStr(fd, "headline", 1000);
    const { error } = await supabase.from("editors").insert({
      owner_id: user.id,
      slug,
      display_name: within(str(fd, "display_name", 400), LIMITS.profile.display_name, "Your name") || "Untitled editor",
      headline: headline && within(headline, LIMITS.profile.headline, "The line about your work"),
      template_key: TEMPLATES.some((t) => t.key === template) ? template : "timecode",
      character_key: CHARACTERS.some((c) => c.key === character) ? character : "clapper",
      contact_email: user.email,
      content: DEFAULT_CONTENT,
    });
    if (error) {
      if (error.code === "23505") throw new Error("That address is taken. Try another.");
      if (error.message.includes("reserved")) throw new Error("That address is reserved. Try another.");
      throw new Error(error.message);
    }
    created = true;
  });
  if (created) redirect("/dashboard?welcome=1");
  return res;
}
