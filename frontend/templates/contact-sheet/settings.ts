import { image, toggle, txt, type Group } from "../settings";

/** What an editor can change on Contact Sheet. */
export const CONTACT_SHEET_SETTINGS: Group[] = [
  {
    key: "header",
    title: "Header",
    fields: [txt("nav_work", "Work link", "Proofs", 16), txt("nav_about", "About link", "About", 16), txt("nav_cta", "Button", "Commission", 24)],
  },
  {
    key: "hero",
    title: "Hero",
    hint: "Your name and headline come from Profile below.",
    fields: [
      txt("kicker", "Line above your name", "Proof sheet no.", 32, { hint: "The sheet number and your location follow it." }),
      toggle("show_location", "Show your location"),
      toggle("show_strip", "Show the film strip of your projects"),
      toggle("show_availability", "Show your availability stamp"),
    ],
  },
  {
    key: "work",
    title: "Work",
    fields: [txt("work_title", "Heading", "Proofs", 32), txt("work_note", "Note beside it", "Circled in red: the ones I'd show you first.", 90)],
  },
  {
    key: "about",
    title: "About",
    fields: [
      toggle("show_about", "Show this section"),
      image("about_photo", "Portrait", "Leave empty to use your profile photo."),
      txt("tools_prefix", "Before your tools", "Cuts on", 24),
      toggle("show_stats", "Show your numbers"),
    ],
  },
  { key: "services", title: "Services", fields: [toggle("show_services", "Show this section"), txt("services_title", "Heading", "Services", 32)] },
  { key: "process", title: "Process", fields: [toggle("show_process", "Show this section"), txt("process_title", "Heading", "In the darkroom", 32)] },
  { key: "quotes", title: "Testimonials", fields: [toggle("show_quotes", "Show the pinned notes")] },
  {
    key: "contact",
    title: "Contact",
    fields: [
      txt("contact_line1", "Heading", "Send me", 40),
      txt("contact_line2", "Heading, second line", "your rushes.", 40),
      txt("contact_button", "Send button", "Send to the lab", 28),
      txt("contact_alt", "Before your email", "Or write to", 32),
    ],
  },
  {
    key: "footer",
    title: "Footer and project pages",
    fields: [txt("footer_text", "Footer, before the year", "Sheet", 32), txt("back_label", "Back link on a project", "← Back to the sheet", 32), txt("next_label", "Next project label", "Next frame →", 24)],
  },
];
