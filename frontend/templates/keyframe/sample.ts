import type { EditorContent, PortfolioProject, Testimonial } from "@backend/db/types";

/**
 * Sample content for the Keyframe gallery (/demo/keyframe): a fictional
 * motion designer with work in every aspect ratio. The stills and loops in
 * public/templates/keyframe-demo are free-licensed stock (see CREDITS.md
 * there); the person, the clients and the projects are made up.
 */

const M = "/templates/keyframe-demo";

type Row = [slug: string, title: string, client: string, category: string, year: number, role: string, aspect: PortfolioProject["aspect"], video: boolean, description: string, featured?: boolean];

const ROWS: Row[] = [
  ["electric-elsewhere", "Electric Elsewhere", "Volta", "Motion design", 2026, "Direction, design, animation", "16:9", true, "A launch film for a running shoe that never shows the shoe. Light, speed and colour do the talking for thirty seconds, then the logo lands on the last beat.\n\nBuilt in Cinema 4D and Redshift, composited in After Effects. Every move shares one master curve, so the whole film breathes at the same rate.", true],
  ["paper-planes", "Paper Planes", "Kite Cinema", "Motion design", 2025, "Design, animation", "9:16", true, "Vertical teasers for a small cinema's spring season: folded paper that opens into each film's title.\n\nSix spots, each cut to eight seconds for stories and reels."],
  ["night-shift", "Night Shift", "Mono Records", "Motion design", 2026, "Art direction, animation", "16:9", true, "Visual identity in motion for an after-hours playlist series. A slow glow that never quite resolves, so it loops for as long as the music does."],
  ["moss", "Moss", "Arcade TV", "3D", 2025, "3D, lighting", "1:1", true, "A channel ident grown rather than animated: a simulation of moss spreading over a stone, art-directed frame by frame until it reads as calm instead of creepy."],
  ["open-season", "Open Season", "Northwind", "Explainers", 2025, "Direction, design", "16:9", false, "A ninety-second explainer for a travel app, told with blocks of colour that build the map one city at a time.\n\nScript to final mix in four weeks, with a cut-down for every platform."],
  ["lowlight", "Lowlight", "Halden", "3D", 2025, "Look development, animation", "9:16", true, "Product films for a lamp that's mostly glass. The brief was to make light the hero, so the camera never leaves the reflections."],
  ["tilt", "Tilt", "Volta", "Motion design", 2024, "Design, animation", "9:16", false, "A social system for a sportswear drop: one bold shape, tilted a few degrees each day for thirty days."],
  ["tide", "Tide", "Arcade TV", "Titles", 2024, "Title design", "9:16", true, "Opening titles for a documentary about the sea, adapted for vertical screens without losing the slow pull of the water."],
  ["the-long-room", "The Long Room", "Lumen Film Festival", "Titles", 2024, "Direction, title design", "2.39:1", true, "The festival's trailer and main titles. One long corridor of light, held for as long as the audience will let it.\n\nShot as a single virtual camera move, with the names placed where the light falls."],
  ["fieldwork", "Fieldwork", "Kiln", "3D", 2023, "3D, animation", "16:9", false, "Earth-toned forms for a ceramics studio's brand film, sculpted to feel thrown by hand rather than modelled."],
  ["hum", "Hum", "Sora Audio", "Motion design", 2023, "Design, animation", "16:9", false, "A sound brand made visible: the speaker's tuning curve turned into ribbons that move with the mix."],
];

export const KEYFRAME_PROJECTS: PortfolioProject[] = ROWS.map(([slug, title, client, category, year, role, aspect, video, description, featured = false], i) => ({
  id: `kf-${slug}`,
  editor_id: "demo",
  title,
  client_name: client,
  category,
  year,
  role,
  description,
  video_url: video ? `${M}/${slug}.mp4` : null,
  thumbnail_url: `${M}/${slug}.webp`,
  aspect,
  featured,
  published: true,
  sort_order: i,
}));

export const KEYFRAME_TESTIMONIALS: Testimonial[] = [
  { id: "kt1", editor_id: "demo", quote: "She found the one move that made the whole identity make sense.", author: "Lena Varga", role: "Creative director, Arcade TV", published: true, sort_order: 0 },
  { id: "kt2", editor_id: "demo", quote: "Thirty seconds, no product shot, and it sold out in a week.", author: "Dev Malhotra", role: "Brand lead, Volta", published: true, sort_order: 1 },
  { id: "kt3", editor_id: "demo", quote: "Every frame felt designed, not just animated.", author: "Ana Ribeiro", role: "Producer, Lumen Film Festival", published: true, sort_order: 2 },
];

export const KEYFRAME_PROFILE: { display_name: string; location: string; headline: string; bio: string; avatar_url: string; content: EditorContent } = {
  display_name: "Mira Kapoor",
  location: "Mumbai, India",
  headline: "Motion systems, title sequences and brand films for teams who care how things move.",
  bio: "Mira Kapoor is a motion designer in Mumbai. She builds motion systems, title sequences and brand films, from the first styleframe to the final render.\n\nSeven years in After Effects and Cinema 4D, mostly for brands that would rather be felt than explained. She cares about the curve more than the keyframe: timing is the difference between moving and alive.",
  avatar_url: `${M}/portrait.webp`,
  content: {
    services: [
      { title: "Motion systems", body: "" },
      { title: "Title sequences", body: "" },
      { title: "Brand films", body: "" },
      { title: "Explainers", body: "" },
    ],
    process: [
      { title: "Brief", body: "Goals, references, runtime and every ratio you need." },
      { title: "Styleframes", body: "Three directions as stills." },
      { title: "Animatic", body: "Timing locked to the track." },
      { title: "Animation", body: "Previews with frame-accurate notes." },
      { title: "Delivery", body: "Masters in every format." },
    ],
    stats: [
      { value: "7", label: "years" },
      { value: "140", label: "projects" },
      { value: "2", label: "festival selections" },
    ],
    socials: [
      { label: "Instagram", url: "https://instagram.com" },
      { label: "Vimeo", url: "https://vimeo.com" },
      { label: "Behance", url: "https://behance.net" },
    ],
    tools: ["After Effects", "Cinema 4D", "Redshift", "Houdini", "Figma"],
    availability: "Booking from November",
  },
};
