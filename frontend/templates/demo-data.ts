import type { Editor, PortfolioProject, Testimonial } from "@backend/db/types";
import { resolveTheme } from "./registry";
import type { SiteData } from "./types";
import { DAYDREAM_PROFILE, DAYDREAM_PROJECTS, DAYDREAM_SETTINGS_SAMPLE, DAYDREAM_TESTIMONIALS } from "./daydream/sample";
import { KEYFRAME_PROFILE, KEYFRAME_PROJECTS, KEYFRAME_TESTIMONIALS } from "./keyframe/sample";

/**
 * Clearly-labelled SAMPLE content for the public template gallery (/demo/*)
 * and for design review without a database. Not real people or clients.
 */

// Procedural "film stills": layered gradients, no stock imagery.
function still(a: string, b: string, c: string, seed: number) {
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='960' height='600' viewBox='0 0 960 600'>
<defs><linearGradient id='g' x1='0' y1='0' x2='1' y2='1'><stop offset='0' stop-color='${a}'/><stop offset='1' stop-color='${b}'/></linearGradient>
<radialGradient id='r' cx='${0.3 + (seed % 5) * 0.1}' cy='${0.35 + (seed % 3) * 0.1}' r='.6'><stop offset='0' stop-color='${c}' stop-opacity='.85'/><stop offset='1' stop-color='${c}' stop-opacity='0'/></radialGradient></defs>
<rect width='960' height='600' fill='url(#g)'/><rect width='960' height='600' fill='url(#r)'/>
<rect y='${380 + (seed % 4) * 30}' width='960' height='3' fill='${c}' opacity='.35'/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

const P = (i: number, title: string, client: string, category: string, year: number, role: string, colors: [string, string, string], featured = false, aspect: PortfolioProject["aspect"] = "16:9"): PortfolioProject => ({
  id: `demo-${i}`,
  editor_id: "demo",
  title,
  client_name: client,
  category,
  year,
  role,
  description: "Sample project. Cut from 14 hours of observational footage into a 6-minute film, with a sound design pass and a grade that keeps the monsoon light honest.",
  video_url: null,
  thumbnail_url: still(...colors, i + 3),
  aspect,
  featured,
  published: true,
  sort_order: i,
});

export const DEMO_PROJECTS: PortfolioProject[] = [
  P(0, "Salt & Monsoon", "Sample Studio", "Documentary", 2026, "Editor, colour", ["#1d2b34", "#c78a4a", "#f2c98a"], true),
  P(1, "Night Market", "Sample Brand", "Commercial", 2026, "Editor", ["#0e0d1a", "#6d2a5c", "#ff7a59"]),
  P(2, "Last Local", "Sample Records", "Music video", 2025, "Editor, VFX", ["#101a14", "#2f6b4a", "#b7f5c9"]),
  P(3, "Ferry at 5", "Sample Films", "Short film", 2025, "Editor", ["#2a2522", "#8e7d6b", "#e9dcc5"]),
  P(4, "Brass", "Sample Festival", "Brand film", 2024, "Editor, sound", ["#2b1b0e", "#b86b1e", "#ffd08a"]),
  P(5, "Terrace Sessions", "Sample Label", "Live", 2024, "Multicam editor", ["#101624", "#35507a", "#9cc3ff"], false, "9:16"),
];

export const DEMO_TESTIMONIALS: Testimonial[] = [
  { id: "t1", editor_id: "demo", quote: "The review link alone saved us a week of back-and-forth. Notes on the exact frame, fixed by morning.", author: "Sample Producer", role: "Sample Studio", published: true, sort_order: 0 },
  { id: "t2", editor_id: "demo", quote: "Found the story in footage we'd given up on.", author: "Sample Director", role: null, published: true, sort_order: 1 },
];

export function demoSite(templateKey: string, palette?: string, display?: string): SiteData {
  const editor: Editor = {
    id: "00000000-0000-0000-0000-000000000000",
    owner_id: "demo",
    slug: "sample",
    custom_domain: null,
    display_name: "Mira Kapoor",
    headline: "Documentary and commercial editor cutting stories that breathe.",
    bio: "Sample profile. I've spent nine years in edit suites from Mumbai to Lisbon, cutting documentaries, brand films and the occasional music video that nobody asked for but everyone watched. I like long takes, honest sound, and endings that land.",
    location: "Mumbai, IN",
    contact_email: "hello@example.com",
    avatar_url: null,
    character_key: "clapper",
    template_key: templateKey,
    theme: { palette, display },
    content: {
      services: [
        { title: "Documentary", body: "From 40 hours of rushes to a story with a spine." },
        { title: "Commercial", body: "15s, 30s, 60s and every cutdown in between." },
        { title: "Music video", body: "Rhythm first, then everything else." },
      ],
      process: [
        { title: "Brief", body: "References, runtime, deadline, done in one call." },
        { title: "First cut", body: "A watermarked preview with frame-accurate notes." },
        { title: "Revisions", body: "Every note, addressed and tracked." },
        { title: "Delivery", body: "Masters unlock the moment you're settled." },
      ],
      stats: [
        { value: "120+", label: "films delivered" },
        { value: "9", label: "years in the chair" },
        { value: "48h", label: "average first cut" },
      ],
      socials: [
        { label: "Instagram", url: "https://instagram.com" },
        { label: "Vimeo", url: "https://vimeo.com" },
      ],
      tools: ["Premiere Pro", "DaVinci Resolve", "After Effects", "Pro Tools"],
      availability: "Booking November",
    },
    published: true,
    shop_enabled: false,
    suspended: false,
    default_overage_policy: "topup_invoice",
    default_rollover_policy: "expire",
    default_cancel_policy: "finish_cycle",
    invoice_prefix: "INV",
    gstin: null,
    business_address: null,
    watermark_text: null,
    created_at: new Date().toISOString(),
  };
  const t = resolveTheme(templateKey, { palette, display });
  // Keyframe is for motion designers, so its sample is a motion designer's site.
  if (templateKey === "keyframe") {
    const k = { ...editor, ...KEYFRAME_PROFILE };
    return { editor: k, projects: KEYFRAME_PROJECTS, testimonials: KEYFRAME_TESTIMONIALS, products: [], ...t, base: `/demo/${templateKey}`, preview: true };
  }
  // Daydream's sample is Template 1's fictional editor, with Priyanshu's own stills and films.
  if (templateKey === "daydream") {
    const d = { ...editor, ...DAYDREAM_PROFILE };
    const dt = resolveTheme(templateKey, { palette, display }, DAYDREAM_SETTINGS_SAMPLE);
    return { editor: d, projects: DAYDREAM_PROJECTS, testimonials: DAYDREAM_TESTIMONIALS, products: [], ...dt, base: `/demo/${templateKey}`, preview: true };
  }
  return { editor, projects: DEMO_PROJECTS, testimonials: DEMO_TESTIMONIALS, products: [], ...t, base: `/demo/${templateKey}`, preview: true };
}
