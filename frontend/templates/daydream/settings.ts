import { image, select, toggle, txt, type Group, type Item, type ListField } from "../settings";
import { CAREER_ART } from "./scene";

const milestone = (year: string, when: string, title: string, org: string, text: string, tags: string, img: string): Item => ({ year, when, title, org, text, tags, image: img });

const MILESTONES: ListField = {
  kind: "list",
  key: "milestones",
  label: "Milestones",
  item: "Milestone",
  max: 8,
  hint: "Newest first. Each one gets its own panel on the path.",
  fields: [
    txt("year", "Year", "", 6, { placeholder: "2026" }),
    txt("when", "Label", "", 40, { placeholder: "2022 to now" }),
    txt("title", "Title", "", 60),
    txt("org", "Where", "", 50),
    txt("text", "What happened", "", 220, { lines: 3 }),
    txt("tags", "Tags", "", 80, { hint: "Comma separated, up to three." }),
    image("image", "Picture", "Square, with a clear background, works best."),
  ],
  default: [
    milestone("2026", "2026", "Stories with a point of view", "Independent video editor", "Brand films, documentaries and music videos, shaped from first assembly through final delivery.", "Story edit, Colour, Sound", CAREER_ART[0]),
    milestone("2022", "2022 to now", "A desk of my own", "Independent practice", "Working with directors and small teams to give every film a clear voice and a distinctive rhythm.", "Remote collaboration, Film, Social", CAREER_ART[1]),
    milestone("2020", "2020 to 2022", "Finding the story in the rushes", "Studio chapter", "Learning to organise the chaos, build a strong assembly and make feedback part of the process.", "Offline editing, Versions, Finishing", CAREER_ART[2]),
    milestone("2018", "2018 to 2020", "Learning to listen first", "The early projects", "Small crews, short films and long evenings learning why a cut works, and when a shot should linger.", "Short films, Documentary, Collaboration", CAREER_ART[3]),
    milestone("2016", "2016", "The first timeline", "Where it began", "A camera, a laptop and the discovery that two ordinary shots can make something extraordinary together.", "Curiosity, First cuts, Practice", CAREER_ART[4]),
  ],
};

const note = (quote: string, title: string, source: string): Item => ({ quote, title, source });

const NOTES: ListField = {
  kind: "list",
  key: "notes",
  label: "Editing notes",
  item: "Note",
  max: 6,
  hint: "Visitors catch these from the floating bubbles around your portrait.",
  fields: [txt("quote", "Note", "", 160, { lines: 3 }), txt("title", "Title", "", 40), txt("source", "Small print", "", 40)],
  default: [
    note("Find the emotional spine first. The best-looking shot is not always the shot the story needs.", "Story before spectacle", "A note from the editing desk"),
    note("A breath, a glance, the room between two words. Sometimes rhythm means leaving the moment alone.", "Give it room to breathe", "An editing principle"),
    note("Sound carries the image into the next scene. I often start a transition with my ears.", "Listen to the cut", "A sound design principle"),
    note("Keep the project tidy enough that another editor can open it and immediately understand the story.", "Care travels with the files", "A handoff principle"),
    note("Watch it once without stopping. When you forget the timeline and feel the film, the edit is getting close.", "Watch like an audience", "A finishing principle"),
  ],
};

const desk = (key: string, label: string, say: string, pop = "") => [txt(`desk_${key}`, label, say, 110, { lines: 2 }), ...(pop ? [txt(`pop_${key}`, `${label}: pop-up when clicked`, pop, 40)] : [])];

/** What an editor can change on Daydream. */
export const DAYDREAM_SETTINGS: Group[] = [
  {
    key: "header",
    title: "Header",
    hint: "Your name and photo come from Profile below.",
    fields: [
      txt("role", "Under your name", "Video editor & storyteller", 40),
      txt("nav_work", "Work link", "Work", 14),
      txt("nav_path", "Path link", "Path", 14),
      txt("nav_about", "About link", "About", 14),
      txt("nav_contact", "Contact link", "Contact", 14),
      { kind: "link", key: "cv_url", label: "CV", default: null, pdf: true, hint: "Upload a PDF or paste a link. Without one, there's no CV link." },
      txt("nav_cv", "CV link label", "CV", 14),
    ],
  },
  {
    key: "hero",
    title: "Hero",
    hint: "The big line is your headline from Profile.",
    fields: [
      txt("hero_intro", "Line under the headline", "", 260, { lines: 3, hint: "Left empty, the first paragraph of your About is used." }),
      txt("scroll_hint", "Scroll prompt", "Scroll into the laptop", 32),
      txt("jump_label", "Skip link", "or jump to the work", 32),
    ],
  },
  {
    key: "desk",
    title: "Desk objects",
    hint: "Each object on the desk shows a note when hovered.",
    fields: [
      ...desk("laptop", "Laptop", "Where rushes become stories. Scroll to step inside."),
      ...desk("plane", "Paper plane", "Send me a note. Click and my email flies to your clipboard."),
      ...desk("coffee", "Coffee", "Every good edit starts with a coffee and a conversation.", "Coffee, then the first assembly"),
      ...desk("plant", "Plant", "Some stories need time to grow. So do edits.", "Water, light, patience"),
      ...desk("notebook", "Notebook", "Story before spectacle. Open my latest featured film."),
      ...desk("keyboard", "Keyboard", "J, K, L. A few keys and a thousand tiny decisions.", "One frame can change everything"),
      ...desk("headphones", "Headphones", "Half of every cut is sound. I edit with my ears first.", "Listen to the cut"),
      ...desk("reel", "Film reel", "Every project ends up here. Open the newest one."),
    ],
  },
  {
    key: "work",
    title: "Selected work",
    hint: "Your projects come from Work. Featured ones go first.",
    fields: [
      txt("work_title", "Heading", "Selected work", 40),
      txt("work_note", "Note beside it", "Sample edits, newest first.", 60),
      select("work_count", "Cards in the laptop", "4", [["3", "3"], ["4", "4"], ["5", "5"], ["6", "6"]], "The rest go to the shelf below."),
      txt("read_label", "Card button", "Read the case", 24),
      txt("rest_title", "Last card heading", "More from the studio.", 40),
      txt("rest_text", "Last card text", "Finishing details, social hooks, motion loops and films made for the love of it.", 120, { lines: 2 }),
      txt("rest_label", "Last card button", "See the rest", 24),
    ],
  },
  {
    key: "more",
    title: "Also on the desk",
    fields: [
      toggle("show_more", "Show the rest of your projects"),
      txt("more_title", "Heading", "Also on the desk", 40),
      txt("more_note", "Note beside it", "Finishing details, quick cuts, motion loops and personal films.", 90),
      select("more_style", "Card pictures", "auto", [
        ["auto", "The project's thumbnail"],
        ["props", "Desk props, one per card"],
      ]),
      txt("story_label", "Card link", "Read the story", 24),
    ],
  },
  {
    key: "path",
    title: "Path",
    fields: [toggle("show_path", "Show your path"), txt("path_title", "Heading", "The path so far", 40), txt("path_note", "Line under it", "Newest first. A journey from the first timeline to an independent editing desk.", 120), MILESTONES],
  },
  {
    key: "about",
    title: "About",
    hint: "The paragraphs are your About from Profile; the chips are your services and tools.",
    fields: [
      txt("about_title", "Heading", "I think in sequences, listen for the rhythm, and keep cutting until the story feels like itself.", 120, { lines: 2 }),
      select("portrait", "Portrait", "drawn", [
        ["drawn", "The drawn editor (blinks and follows the cursor)"],
        ["photo", "My profile photo"],
      ]),
      txt("tag1", "Tag 1 around the portrait", "Storyteller at heart", 28),
      txt("tag2", "Tag 2", "Thinks in sequences", 28),
      txt("tag3", "Tag 3", "Powerlifter", 28),
      txt("tag4", "Tag 4", "Keen eye for detail", 28),
      txt("feature_title", "Middle card heading", "From first cut to final frame", 40),
      txt("feature_text", "Middle card text", "Story, colour, sound and motion. The details that make a film feel complete.", 110, { lines: 2 }),
    ],
  },
  {
    key: "notes",
    title: "Editing notes game",
    fields: [toggle("show_notes", "Float notes around the portrait"), select("notes_from", "Notes", "notes", [["notes", "My editing notes below"], ["kudos", "My testimonials"]]), NOTES],
  },
  {
    key: "hobby",
    title: "Off screen",
    fields: [
      toggle("show_hobby", "Show the barbell card"),
      txt("hobby_title", "Heading", "Off screen, I powerlift", 40),
      txt("hobby_text", "Text", "A little desk break. Editing and lifting share a rule: build it one deliberate rep at a time. Tap to load the bar.", 160, { lines: 2 }),
      txt("hobby_steps", "Steps", "Watch, Cut, Colour, Mix, Lift", 60, { hint: "Comma separated. One lights up with each tap." }),
    ],
  },
  {
    key: "contact",
    title: "Contact",
    fields: [
      txt("contact_title", "Heading", "Send me a paper plane.", 40),
      txt("contact_intro", "Line after your email", "Or, if you have a minute, pull the plane back and land it in the mailbox.", 140, { lines: 2 }),
      toggle("show_game", "Show the paper plane game"),
      select("sky", "Sky", "auto", [
        ["auto", "Follows the visitor's time of day"],
        ["day", "Golden afternoon"],
        ["dusk", "Dusk"],
        ["night", "Night"],
      ]),
      txt("mailbox_label", "Mailbox label", "My mailbox", 20),
      txt("landed_text", "When the plane lands", "Landed. Your note is on its way. My email is copied for you too.", 100),
      toggle("show_form", "Show a message form too", false),
    ],
  },
  {
    key: "footer",
    title: "Footer and extras",
    fields: [
      txt("footer_line", "Footer line", "Psst, type hire.", 60),
      toggle("show_hire", "Typing “hire” opens a short summary of you"),
      txt("back_label", "Back link on a case", "Back to all work", 24),
      txt("next_label", "Next case label", "Next case", 24),
    ],
  },
];
