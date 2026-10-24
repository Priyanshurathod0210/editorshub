import { image, toggle, txt, type Group } from "../settings";

/** What an editor can change on Keyframe. Rail titles are the labels in the left column. */
export const KEYFRAME_SETTINGS: Group[] = [
  {
    key: "header",
    title: "Header",
    fields: [txt("nav_work", "Work link", "Work", 16), txt("nav_about", "About link", "About", 16), txt("nav_contact", "Contact link", "Contact", 16)],
  },
  {
    key: "hero",
    title: "Hero",
    hint: "Your name and headline come from Profile below.",
    fields: [toggle("show_lede", "Show your headline under the name")],
  },
  {
    key: "reel",
    title: "Reel",
    hint: "Plays your showreel link, or cuts one from your projects.",
    fields: [toggle("show_reel", "Show the reel"), txt("reel_title", "Rail title", "Reel", 16)],
  },
  { key: "work", title: "Work", fields: [txt("work_title", "Rail title", "Work", 16), toggle("show_filters", "Let visitors filter by type")] },
  {
    key: "about",
    title: "About",
    fields: [
      toggle("show_about", "Show this section"),
      txt("about_title", "Rail title", "About", 16),
      image("about_photo", "Portrait", "Leave empty to use your profile photo."),
      txt("services_label", "Services column", "Services", 24),
      toggle("show_clients", "List the clients from your projects"),
      txt("clients_label", "Clients column", "Clients", 24),
      txt("tools_label", "Tools column", "Tools", 24),
      txt("stats_label", "Numbers column", "In numbers", 24),
      txt("process_label", "Process heading", "Process", 24),
      toggle("show_quotes", "Show testimonials"),
    ],
  },
  { key: "contact", title: "Contact", fields: [txt("contact_title", "Rail title", "Contact", 16), toggle("show_form", "Show the contact form")] },
  {
    key: "footer",
    title: "Footer and project pages",
    fields: [toggle("show_timing", "Let visitors change the motion curve"), txt("top_label", "Back to top link", "Back to top", 24), txt("all_work_label", "Back link on a project", "All work", 24)],
  },
];
