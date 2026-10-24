import { image, toggle, txt, type Group } from "../settings";

/** What an editor can change on Timecode. Section labels are its timeline markers. */
export const TIMECODE_SETTINGS: Group[] = [
  {
    key: "header",
    title: "Header",
    fields: [txt("nav_work", "Work link", "Work", 16), txt("nav_about", "About link", "About", 16), txt("nav_cta", "Button", "Book an edit", 24)],
  },
  {
    key: "hero",
    title: "Hero",
    hint: "Your name and headline come from Profile below.",
    fields: [toggle("show_location", "Show your location"), toggle("show_availability", "Show your availability")],
  },
  {
    key: "featured",
    title: "Featured film",
    hint: "The project marked Featured in Work, or your first one.",
    fields: [toggle("show_featured", "Show the featured film"), txt("featured_label", "Marker", "FEATURED", 24)],
  },
  {
    key: "work",
    title: "Work",
    fields: [txt("work_label", "Marker", "WORK", 24), toggle("show_count", "Add the number of clips to the marker")],
  },
  {
    key: "about",
    title: "About",
    fields: [
      toggle("show_about", "Show this section"),
      txt("about_label", "Marker", "ABOUT", 24),
      image("about_photo", "Photo on the monitor", "Leave empty to use your profile photo."),
      txt("camera_label", "Monitor label", "CAM A", 16),
      toggle("show_tools", "List your tools"),
      toggle("show_stats", "Show your numbers"),
    ],
  },
  {
    key: "services",
    title: "Services",
    hint: "The services themselves are in Sections below.",
    fields: [toggle("show_services", "Show this section"), txt("services_label", "Marker", "WHAT I CUT", 24)],
  },
  {
    key: "process",
    title: "Process",
    fields: [toggle("show_process", "Show this section"), txt("process_label", "Marker", "HOW IT RUNS", 24)],
  },
  {
    key: "quotes",
    title: "Testimonials",
    fields: [toggle("show_quotes", "Show this section"), txt("quotes_label", "Marker", "SUBTITLES", 24)],
  },
  {
    key: "contact",
    title: "Contact",
    fields: [
      txt("contact_label", "Marker", "EXPORT", 24),
      txt("contact_line1", "Heading", "Got footage?", 40),
      txt("contact_line2", "Heading, second line", "Let's cut it.", 40),
      txt("contact_button", "Send button", "Render & send ▸", 28),
      txt("contact_note", "Note beside the form", "Replies within a day. Every project gets a private review link with frame-accurate notes.", 200, { lines: 3 }),
      toggle("show_email", "Show your email"),
    ],
  },
  {
    key: "footer",
    title: "Footer and project pages",
    fields: [txt("footer_text", "Footer line", "END OF SEQUENCE", 40), txt("back_label", "Back link on a project", "◂ Back to timeline", 32), txt("next_label", "Next project label", "NEXT CLIP", 24)],
  },
];
