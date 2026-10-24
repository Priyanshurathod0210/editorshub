# The Editor's Desk

A video editor portfolio template with an illustrated floating desk, a scroll into the laptop, cinematic project stories and a paper-plane contact game. It adapts the layout and interaction system of the portfolio inspected at **anubhuti.design**, linked from the supplied Wall of Portfolios page.

The included identity, career, nine projects and film deliverables are fictional sample content. Four generated cinematic images have short, silent motion studies so the local video players work immediately.

## Open locally

Install Node.js if it is not already available, then open this folder in a terminal:

```sh
npm run dev
```

Open **http://127.0.0.1:4173**. No dependency installation or build step is required. Use the server rather than opening the HTML as a file; the portrait and video behavior use normal HTTP asset requests.

To check the source:

```sh
npm run check
npm test
```

## Make it yours

1. Edit **dist/portfolio.js**. Start with `name`, `firstName`, `lastName`, `role`, `email`, `social`, `headline` and `bio`. The same file contains selected projects, additional projects, milestones, editing notes and all nine case stories. Preserve project IDs unless you also update their links.
2. Replace the sample files in **dist/media/** with your own films and stills. H.264 MP4 gives a broadly compatible baseline. Set each story's video `v`, `poster`, `cap` and optional `phone`/`wide` fields. The supplied MP4s are eight-second silent pans/zooms of generated stills; they are not finished client films.
3. Replace the project thumbnails in **dist/renders/**: `v3-c1.jpg` through `v3-c4.jpg` and their corresponding `-lg.webp` hero files. Keep the existing dimensions/aspect ratios for the closest composition.
4. Replace **dist/renders/avatar.jpg**, **dist/favicon.png**, and **dist/renders/portrait.svg**. The portrait animation expects the SVG structure, IDs and face groups already in that file. A static alternative can retain the image and omit the animated `.vme` element in `sections.js`.
5. Replace **dist/site/Editor-Profile.pdf** with your CV. Edit the longer About paragraphs, skill names, contact introduction and hiring-summary details in **dist/sections.js**. Desk hotspot labels and their messages live in **dist/index.html**.
6. Update static `<title>`, description, social image and canonical URL tags in **index.html** and **case.html**, plus the canonical origin in **case.js**, for your final domain. Browser titles follow the central identity at runtime; social crawlers may only read the static tags.

The first case demonstrates an “on request” presentation. Enter **preview** to open it. This is browser-local demo UI, not access control: all sample files are public static assets. Set that story's `gated` value to `0` to remove the demonstration. Use real server authentication before adding confidential material.

## What is included

- Four selected projects and five additional projects, each with a complete linked case story.
- Responsive navigation, galleries, image/video lightboxes, before/after colour comparison and an interactive finishing diagram.
- Desktop laptop zoom, horizontal work and career tracks, custom cursor, floating skill seeds and desk hotspots.
- Animated editor portrait, five editing notes, a loadable barbell, keyboard `hire` shortcut and a playable paper-plane game.
- Stacked mobile/tablet layouts and an accessible stacked alternative when reduced motion is enabled.
- Focus restoration, keyboard controls, inert closed overlays and honest clipboard success/failure messages.
- Local fonts, local Lenis 1.3.4 and local images/videos; no backend, analytics or reference-site API is required.

## File map

| File | Purpose |
| --- | --- |
| `dist/index.html` | Desk, main navigation, laptop transform and hero interaction engine |
| `dist/portfolio.js` | Central profile, project and story content |
| `dist/work.js`, `work.css` | Selected work cards and connecting path |
| `dist/sections.js`, `sections.css` | Additional projects, career, About, portrait, notes and game |
| `dist/case.html`, `case.js` | Shared case-study page, galleries, progress rail and media |
| `dist/protos.js`, `protos.css` | Interactive finishing-room demonstration |
| `dist/template.js`, `template.css` | Editor adaptation, accessibility and template refinements |
| `dist/sky.js`, `air.js`, `cursor.js`, `numfx.js` | Atmosphere, cursor and number effects |
| `docs/PROVENANCE.md` | Retained reference materials and newly created assets |
| `docs/VALIDATION.md` | Verified behavior and remaining limitations |

## Hosting

Upload the **contents of dist/** to the root of a static web host. This template uses root-relative home links, so serve it at a domain root or update those links for a subdirectory. No secrets or server environment variables are needed. The supplied portable ZIP omits the private Sites identity and repository metadata.

Review the provenance document before redistributing the reference-derived artwork or interaction source as a commercial template. No license grant for the original reference materials is asserted by this package.

## Template collection defaults

This project is **Template 1**. The default profile is **Mira Kapoor**. Its original reference audit is in `research/original-reference-audit/`, and all delivery archives are in `deliverables/`. Archives labelled previous preserve the earlier demo state.
