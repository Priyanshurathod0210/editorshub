# Asset and implementation provenance

## Reference retained for fidelity

Reference portfolio: https://www.anubhuti.design/, reached through https://www.wallofportfolios.in/portfolios/anima-jain/. The original audit and reconstruction specification are retained in `research/original-reference-audit/` under the Template 1 parent folder.

The desktop scene, desk/laptop geometry, warm palette, typography, section layout and source interaction algorithms were adapted from the inspected public portfolio. This includes the laptop homography, horizontal track layout, connecting paths, cursor/selection effects, atmospheric seeds, timeline, contact game, and case-study rendering. The reference HTML/CSS/JavaScript was edited for the video-editor template; it is not presented as an independently designed original site.

Retained reference assets in `dist/renders/`:

- `v3-hero.webp`, `v3-sky.webp`: illustrated desk and sky.
- `v3-gsky.webp`, `v3-gsky-dusk.webp`, `v3-gsky-night.webp`: contact environment states.
- `v3-t-2020.webp`, `v3-t-2022.webp`, `v3-t-2026.webp`, `v4-t-2016.webp`, `v4-t-2018.webp`: career illustrations, retained for composition continuity.
- `plane.webp`, `sling.webp`, `kudos.webp`: interactive object artwork.
- `dist/fonts/`: General Sans and Switzer font files from the reference.

Public availability is not a redistribution license. Ownership and commercial reuse permissions for the reference artwork/source/font distribution have not been independently verified. This document identifies origin rather than granting rights.

## Created for this adaptation

- Four AI-generated cinematic images: desert-road brand concept, cycling campaign concept, pottery documentary concept and rainy rooftop music-video concept. Full-resolution originals are in `assets-originals/`; prompts are in `docs/image-prompts.json`.
- Optimized project thumbnails, poster frames and gallery variants derived from those generated images.
- Four silent eight-second H.264 MP4 motion studies derived from the stills, with pan/zoom and fade treatments. These are demonstration media, not generated multi-shot films or real client work.
- Original vector portrait, avatar, favicon and five editing-themed prop illustrations (`editor-*.svg` and `d-*.webp`).
- Sample editor profile PDF.
- Fictional editor identity, project stories, career milestones, editing principles and all video-editor copy.
- Laptop editing-interface overlay, configurable content binding, focus management, clipboard fallback and reduced-motion corrections.

The `-detail`, `-wide` and `-flat` gallery images use the same generated source frames. Different framing and the comparison's neutral treatment are applied in CSS. They do not document distinct source takes or a real camera grading pipeline.

## Dependency

Lenis 1.3.4 is pinned and served from `dist/vendor/`. Upstream: https://github.com/darkroomengineering/lenis. Its MIT license is included alongside the runtime. No 3D renderer or model assets are used: apparent depth comes from illustration, CSS transforms and Canvas 2D.
