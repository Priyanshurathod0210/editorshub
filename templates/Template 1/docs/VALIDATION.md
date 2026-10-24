# Validation and reconstruction notes

Validated on 21 October 2026 using a local HTTP server and an isolated Chromium-based Microsoft Edge browser.

## Directly verified

- JavaScript parsing: all 13 external/inline entrypoint blocks passed.
- Six Node integration checks: nine complete project stories, local media references, no original unlock service, replaced original personal contacts, shipped dependencies/profile PDF, and no global declaration collision.
- Desktop at 1440 × 900: ten desk hotspots, hover feedback, laptop zoom to the viewport, horizontal work reachability, career-year navigation, portrait loading, barbell plate loading, hiring shortcut, email copying and a real dragged paper-plane throw.
- Widths 320, 390 and 768 pixels: mobile menu opens/closes and navigates; no page-width overflow; the 768-pixel work layout has two columns.
- All nine project routes render substantial stories and working next-story links.
- Invalid/valid demo password, gallery advance, keyboard image opening, Escape/focus restoration, actual MP4 decoding/playback, player clicks, before/after keyboard input, finishing prototype toggle and unknown-project recovery.
- Desktop reduced motion: all five work cards (including the closing card) and all five career episodes are visible and reachable in the stacked layout.
- Closed overlays are inert. Hiring and editing-note dialogs focus their controls and restore their triggers.
- A deliberately rejected clipboard write produces a manual-copy fallback for the desk, contact controls and game result; it produces no uncaught rejection.
- Replacing the central name changes homepage/case titles and the portrait's accessible label.
- Two final visual checks: tablet animated number spacing and a coarse-pointer/touch-emulated 390-pixel navigation flow with no custom cursor or page-width overflow.

The reports record 27 primary browser checks, six review checks and two final visual checks, all passing. They are stored in `qa/browser-report.json`, `qa/review-report.json` and `qa/visual-report.json`. The browser scripts in the authoring checkout use the installed local Playwright runtime; the portable template includes the reports and the dependency-free integrity tests.

## Retained behavior and deliberate adaptations

The reference's desktop composition and animation algorithms are retained wherever practical. This is a video-editor adaptation rather than a pixel-for-pixel copy: names, content, project media, thumbnails, portrait, editing props and laptop screen change to suit the new subject. The reference career/environment illustrations are retained and identified in the provenance document.

Desktop uses the measured perspective transform to enter the laptop and scroll across work. Narrow screens, coarse-pointer devices and reduced-motion users use the stacked alternative. There is no WebGL, Three.js, camera rig or true 3D model in this implementation; the visual depth is produced with illustration, CSS and Canvas 2D.

Case media uses generated sample imagery and playable silent motion studies. The preview password is browser-local demo behavior. It does not reproduce the original portfolio's private content or backend.

## Remaining limits

- Tests ran in desktop Edge with emulated viewport sizes and media preferences. Physical iOS/Android touch hardware and Safari/Firefox were not tested.
- No client videos, real personal credentials, real testimonials or verified client performance were supplied. Those remain clearly marked demo content.
- The paper-plane throw was exercised through pointer dragging; its successful-mailbox result was separately checked through the game's exposed local handler. Every possible trajectory/day-night combination was not exhaustively tested.
- The source reference's private sections and server behavior were not copied. The local demo gate is not suitable for confidential files.
- Content changes alter wrapping and section height. Fidelity is based on retained layout and observed behavior, not a claim of zero pixel difference across all viewports.
- A full screen-reader audit, long-duration performance profiling, and a production cross-browser matrix remain outside the completed checks.
- Rights for commercial redistribution of retained reference artwork/source/font files have not been verified.
