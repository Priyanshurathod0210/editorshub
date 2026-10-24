import { image, toggle, txt, type Group } from "../settings";

/** What an editor can change on Broadcast. */
export const BROADCAST_SETTINGS: Group[] = [
  {
    key: "header",
    title: "Header",
    fields: [
      toggle("show_channel", "Show the channel number"),
      txt("nav_work", "Work link", "Rundown", 16),
      txt("nav_about", "About link", "Profile", 16),
      txt("nav_cta", "Button", "On air", 24),
    ],
  },
  {
    key: "hero",
    title: "Hero",
    hint: "Your name and headline come from Profile below.",
    fields: [
      toggle("show_clock", "Show the on-air clock"),
      toggle("show_location", "Show your location"),
      toggle("show_availability", "Show your availability"),
      toggle("show_bars", "Show the colour bars"),
      toggle("show_ticker", "Show the ticker of clients and titles"),
    ],
  },
  { key: "sections", title: "Section numbers", fields: [toggle("show_numbers", "Number the sections 01, 02, 03")] },
  { key: "work", title: "Work", fields: [txt("work_title", "Heading", "Rundown", 24)] },
  {
    key: "about",
    title: "About",
    fields: [toggle("show_about", "Show this section"), txt("about_title", "Heading", "Profile", 24), image("about_photo", "Portrait", "Leave empty to use your profile photo."), toggle("show_stats", "Show your numbers")],
  },
  { key: "services", title: "Services", fields: [toggle("show_services", "Show this section"), txt("services_title", "Heading", "Formats", 24)] },
  { key: "process", title: "Process", fields: [toggle("show_process", "Show this section"), txt("process_title", "Heading", "Countdown", 24)] },
  { key: "quotes", title: "Testimonials", fields: [toggle("show_quotes", "Show this section")] },
  {
    key: "contact",
    title: "Contact",
    fields: [txt("contact_cue", "Cue", "Stand by…", 32), txt("contact_heading", "Heading", "Go live.", 32), txt("contact_button", "Send button", "Transmit", 24), toggle("show_email", "Show your email")],
  },
  {
    key: "footer",
    title: "Footer and project pages",
    fields: [txt("footer_text", "Footer sign-off", "Signal off.", 32), txt("back_label", "Back link on a project", "← Rundown", 32), txt("next_label", "Next project label", "Up next", 24)],
  },
];
