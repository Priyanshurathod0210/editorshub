import type { EditorContent, PortfolioProject, Testimonial } from "@backend/db/types";

/**
 * Clearly labelled SAMPLE content for the Keyframe gallery (/demo/keyframe):
 * a motion designer's profile, with work in every aspect ratio. The "videos"
 * are animated SVG loops (SMIL), so the sample moves without shipping any
 * video files. Not real people or clients.
 */

const svg = (w: number, h: number, body: string) =>
  `data:image/svg+xml;utf8,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${w} ${h}' width='${w}' height='${h}'>${body}</svg>`)}`;

// 2.39:1 title sequence: trajectories sweeping over a rising sun.
const northbound = svg(
  1200,
  502,
  `<defs><linearGradient id='s' x1='0' y1='0' x2='0' y2='1'><stop offset='0' stop-color='#0b1026'/><stop offset='1' stop-color='#26164a'/></linearGradient></defs>
<rect width='1200' height='502' fill='url(#s)'/>
<circle cx='860' cy='330' r='120' fill='none' stroke='#ff8a4c' stroke-width='2'><animate attributeName='cy' values='360;300;360' dur='8s' repeatCount='indefinite' calcMode='spline' keySplines='.6 0 .4 1;.6 0 .4 1'/></circle>
<circle cx='860' cy='330' r='72' fill='#ff8a4c' opacity='.9'><animate attributeName='cy' values='360;300;360' dur='8s' repeatCount='indefinite' calcMode='spline' keySplines='.6 0 .4 1;.6 0 .4 1'/></circle>
<rect y='380' width='1200' height='122' fill='#0b1026'/>
${[0, 1, 2, 3, 4, 5, 6].map((i) => `<path d='M-40 ${430 - i * 40} C 300 ${380 - i * 52}, 700 ${250 - i * 30}, 1240 ${150 - i * 26}' fill='none' stroke='#e8e4ff' stroke-opacity='${0.15 + i * 0.1}' stroke-width='1.5' stroke-dasharray='120 900'><animate attributeName='stroke-dashoffset' from='1020' to='0' dur='${3 + i * 0.35}s' repeatCount='indefinite'/></path>`).join("")}
<text x='70' y='462' fill='#e8e4ff' font-family='Arial, sans-serif' font-size='18' letter-spacing='9'>NORTHBOUND</text>`,
);

// 16:9 explainer: planets on paper, orbiting.
const planets = svg(
  960,
  540,
  `<rect width='960' height='540' fill='#efe6d4'/>
<g transform='translate(480 270)'>
<ellipse rx='300' ry='110' fill='none' stroke='#1c1a17' stroke-opacity='.25' stroke-dasharray='4 8'/>
<ellipse rx='190' ry='70' fill='none' stroke='#1c1a17' stroke-opacity='.25' stroke-dasharray='4 8'/>
<circle r='58' fill='#ff6b35'/><circle r='58' fill='none' stroke='#1c1a17' stroke-width='3'/>
<g><animateTransform attributeName='transform' type='rotate' from='0' to='360' dur='9s' repeatCount='indefinite'/><g transform='scale(1 .366)'><circle cx='300' r='60' fill='#1f8a8a'/></g></g>
<g><animateTransform attributeName='transform' type='rotate' from='360' to='0' dur='5s' repeatCount='indefinite'/><g transform='scale(1 .368)'><circle cx='190' r='46' fill='#1c1a17'/></g></g>
</g>
<rect x='60' y='60' width='120' height='10' fill='#1c1a17'/><rect x='60' y='80' width='70' height='10' fill='#ff6b35'/>`,
);

// 1:1 personal loop: a grid of squares turning in a wave.
const loop = svg(
  600,
  600,
  `<rect width='600' height='600' fill='#0d0c12'/>
${Array.from({ length: 36 }, (_, i) => {
    const x = 75 + (i % 6) * 90, y = 75 + Math.floor(i / 6) * 90, d = ((i % 6) + Math.floor(i / 6)) * 0.12;
    const c = ["#a69cff", "#ff7bd5", "#f6f5ef"][(i % 6 + Math.floor(i / 6)) % 3];
    return `<rect x='${x - 26}' y='${y - 26}' width='52' height='52' fill='${c}'><animateTransform attributeName='transform' type='rotate' values='0 ${x} ${y};90 ${x} ${y};90 ${x} ${y}' keyTimes='0;.5;1' dur='2.4s' begin='${d}s' repeatCount='indefinite' calcMode='spline' keySplines='.87 0 .13 1;0 0 1 1'/></rect>`;
  }).join("")}`,
);

// 9:16 social: bubbles rising through a bright band.
const fizz = svg(
  540,
  960,
  `<rect width='540' height='960' fill='#ff3b5c'/><rect y='560' width='540' height='400' fill='#ffd84a'/>
${Array.from({ length: 16 }, (_, i) => {
    const x = 40 + ((i * 97) % 460), r = 10 + ((i * 37) % 36), dur = 2.6 + ((i * 13) % 20) / 10;
    return `<circle cx='${x}' cy='1000' r='${r}' fill='none' stroke='#fff' stroke-width='4'><animate attributeName='cy' from='1010' to='-60' dur='${dur}s' begin='-${(i * 0.37).toFixed(2)}s' repeatCount='indefinite' calcMode='spline' keyTimes='0;1' keySplines='.4 0 .6 1'/></circle>`;
  }).join("")}
<text x='40' y='520' fill='#fff' font-family='Arial Black, Arial, sans-serif' font-weight='900' font-size='120'>FIZZ</text>`,
);

// 16:9 brand identity: a mark drawing itself on.
const signal = svg(
  960,
  540,
  `<rect width='960' height='540' fill='#f2f1ec'/>
<g transform='translate(480 270)' fill='none' stroke-linecap='round'>
${[150, 112, 74, 36].map((r, i) => `<circle r='${r}' stroke='${i % 2 ? "#1b2ae0" : "#111"}' stroke-width='14' stroke-dasharray='${(2 * Math.PI * r).toFixed(0)}' stroke-dashoffset='${(2 * Math.PI * r).toFixed(0)}' transform='rotate(${-90 + i * 40})'><animate attributeName='stroke-dashoffset' values='${(2 * Math.PI * r).toFixed(0)};0;0;${(-2 * Math.PI * r).toFixed(0)}' keyTimes='0;.45;.7;1' dur='4s' begin='${i * 0.15}s' repeatCount='indefinite' calcMode='spline' keySplines='.87 0 .13 1;0 0 1 1;.87 0 .13 1'/></circle>`).join("")}
</g>`,
);

// 4:5 kinetic type: lines sliding against each other.
const manifesto = svg(
  600,
  750,
  `<rect width='600' height='750' fill='#111'/>
${["MOVE", "WITH", "INTENT", "MOVE", "WITH", "INTENT"].map((w, i) => `<text y='${120 + i * 118}' fill='${i % 3 === 2 ? "#ffd84a" : "#f6f5ef"}' font-family='Arial Black, Arial, sans-serif' font-weight='900' font-size='132' letter-spacing='-4'>${w} ${w}<animate attributeName='x' values='${i % 2 ? -420 : 20};${i % 2 ? 20 : -420};${i % 2 ? -420 : 20}' dur='7s' repeatCount='indefinite' calcMode='spline' keySplines='.87 0 .13 1;.87 0 .13 1'/></text>`).join("")}`,
);

const P = (i: number, title: string, client: string, category: string, year: number, role: string, thumb: string, aspect: PortfolioProject["aspect"], description: string, featured = false): PortfolioProject => ({
  id: `demo-kf-${i}`,
  editor_id: "demo",
  title,
  client_name: client,
  category,
  year,
  role,
  description,
  video_url: null,
  thumbnail_url: thumb,
  aspect,
  featured,
  published: true,
  sort_order: i,
});

export const KEYFRAME_PROJECTS: PortfolioProject[] = [
  P(0, "Northbound", "Sample Network", "Title sequence", 2026, "Design, animation", northbound, "2.39:1", "Sample project. Main titles for a six-part travel series: eleven cards, one rising sun, and a set of trajectories that carry the names across the frame. Built in After Effects with a single master curve so every move shares one rhythm.", true),
  P(1, "Paper Planets", "Sample Labs", "Explainer", 2026, "Direction, animation", planets, "16:9", "Sample project. A ninety-second explainer for a science app, drawn as paper cut-outs and animated in Cavalry. Every orbit is a real ratio, slowed down so a ten-year-old can follow it."),
  P(2, "Loop Theory", "Personal", "Loop", 2025, "Everything", loop, "1:1", "Sample project. A daily loop: thirty-six squares, one turn each, offset by a frame. The whole piece is a study in how much a single easing curve can carry."),
  P(3, "Fizz", "Sample Drinks", "Social", 2025, "Animation", fizz, "9:16", "Sample project. Six vertical spots for a soda launch, cut to four seconds each for Reels and Shorts. The bubbles are procedural; the timing is not."),
  P(4, "Signal ID", "Sample Radio", "Brand identity", 2025, "Logo animation, toolkit", signal, "16:9", "Sample project. An animated identity for a radio network: the mark draws itself on in one breath, with a toolkit of stings, bumpers and lower thirds for the in-house team."),
  P(5, "Move With Intent", "Sample Agency", "Kinetic type", 2024, "Type, animation", manifesto, "4:5", "Sample project. A kinetic type manifesto for an agency's anniversary, set in one heavy grotesque and animated line against line."),
];

export const KEYFRAME_TESTIMONIALS: Testimonial[] = [
  { id: "kt1", editor_id: "demo", quote: "Turned a forty-page brand book into thirty seconds people actually watched.", author: "Sample Creative Director", role: "Sample Agency", published: true, sort_order: 0 },
  { id: "kt2", editor_id: "demo", quote: "Every frame felt designed, not just animated.", author: "Sample Producer", role: "Sample Network", published: true, sort_order: 1 },
];

export const KEYFRAME_PROFILE: { headline: string; bio: string; content: EditorContent } = {
  headline: "Motion designer and animator. Type that moves, brands that breathe.",
  bio: "Sample profile. Seven years of title sequences, brand systems and loops for the feed, mostly in After Effects and Cinema 4D. I care about the curve more than the keyframe: timing is the difference between moving and alive.",
  content: {
    services: [
      { title: "Title sequences", body: "Main titles, end crawls and everything between, built to the edit." },
      { title: "Brand motion", body: "Logo animation and a motion toolkit your team can actually use." },
      { title: "Explainers", body: "Script to final mix. Complicated ideas, ninety seconds, no jargon." },
      { title: "Social loops", body: "Vertical, square and wide cutdowns that hold a thumb in four seconds." },
    ],
    process: [
      { title: "Brief", body: "Goals, references, runtime and every aspect ratio you'll need." },
      { title: "Styleframes", body: "Three directions as still frames. Pick one, mix two." },
      { title: "Animatic", body: "Timing locked to the voice-over or the track." },
      { title: "Animation", body: "Watermarked previews with frame-accurate notes." },
      { title: "Delivery", body: "Masters in every format the moment you're settled." },
    ],
    stats: [
      { value: "60+", label: "pieces animated" },
      { value: "7", label: "years in motion" },
      { value: "24", label: "frames a second, always" },
    ],
    socials: [
      { label: "Instagram", url: "https://instagram.com" },
      { label: "Vimeo", url: "https://vimeo.com" },
      { label: "Behance", url: "https://behance.net" },
    ],
    tools: ["After Effects", "Cinema 4D", "Illustrator", "Cavalry", "Blender", "Premiere Pro"],
    availability: "Booking November",
  },
};
