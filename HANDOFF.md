# Site / PersonalRealm — continuity handoff
Updated December 11, 2026. Repository: Nate27624/Site. Working brand PersonalRealm; final name undecided.

## Resume instructions
Read this file, docs/DESIGN.md and docs/ASSETS.md, then inspect assets/reference/master-approved.png when available. Recover actual repository state before edits. The user approved the master art; do not redesign it. Continue the next incomplete milestone, verify work and update this handoff. Ask only for consequential decisions. Do not claim unverified commits or deployments.

## Vision and approved decisions
A living, explorable pixel-art house floating in cyberspace, serving as Nate's daily internet homepage, search/launcher, recruiter portfolio, blog and long-term digital identity. Warm, calm lofi atmosphere; optimistic advanced technology; detailed but never casino-like. Inspired by retro RPG perspective, readable friendly characters, life-simulation home spaces, and Wii Play-style idle interactions. Original visual identity. Nate, visitor avatar, Orbit companion bot, autonomous chore robots, cat and koi. The world remains fun to watch while idle; Nate wanders and occasionally plays with the visitor. RPG text dialogue by default, optional sound and later voice. Nearly every recognizable object responds to clicks, including playful reactions. Fast travel, search and direct résumé/projects/contact access never require gameplay. Public and private owner data must remain separated. No mandatory paid AI calls.

## Art and implementation status
Master-approved.png is the final lofi variation with observatory, kitchen, greenhouse, lounge, workstation, pond/waterfalls and basement. It is immutable reference art. Clean plate is an approximate generated background with some layout changes and baked effects. Production concept board is illustrative, not an atlas. Orbit sheet is RGBA, 4x3 cells, 12 extracted frames; anchor/alpha cleanup and in-engine verification remain. Local HTML sprite preview is not a working site. A dependency-free root index.html now provides the first interactive homepage. Final framework, deployment and backend are undecided.

## Remote/local reconciliation
GitHub repository Nate27624/Site is verified private on main. Master art, clean plate, Orbit manifest, seven referenced/preloaded frames and preview/index.html are present; master and core asset blob identities match local backup. Other binary assets have not all been rechecked. Local backup is historical, remote is canonical. Never force-push or expose secrets in the client.

## Next milestones
1. Core binary reconciliation complete; verify remaining inventory as needed. Browser-test root index.html using a local HTTP server, adjust approximate waypoint and hotspot placement, and review motion/accessibility.
2. Review Orbit at target display size; normalize anchor, scale and alpha, retain sources. Generate and validate a cleaner robot with rolling, cleaning and reaction states. Nate, visitor, cat, chef, gardener and courier follow.
3. Build a small main-room vertical slice: responsive layered renderer, clickable hotspots, path movement, collision, depth sorting, deterministic idle routines, RPG dialogue, accessible immediate web search and launcher. Evaluate DOM/canvas/PixiJS before locking framework.
4. Separate waterfalls, portal, screens, koi, orrery, railings and lighting into independent layers as needed. Define walkable polygons, anchors and masks. Reconcile clean plate with master.
5. Add verified portfolio content, direct routes, blog and further rooms.

## First playable acceptance
Immediate search/links and résumé/projects/contact access; optional greeting; avatar movement; independent Orbit and cleaner behavior; no forced audio or dialogs; keyboard and mobile alternatives; pause hidden-tab animation and respect reduced motion; no sensitive data exposure or unnecessary API costs; art remains coherent with approved reference.

## New chat initialization
Continue Nate27624/Site using HANDOFF.md, docs/DESIGN.md, docs/ASSETS.md and assets/reference/master-approved.png. Reconcile actual remote state and local backup if assets are missing. Art direction is approved; do not restart it. Implement the next incomplete milestone, test it, and update the handoff. Preserve autonomous robot life, daily utility, immediate recruiter navigation, privacy, and long-term maintainability.

## Latest engineering milestone
Commit 79c7a33ea1faa69b5ba368b4d7c3aaf2e0b6a4a9 adds root index.html: actual house image, Orbit idle/reaction animation, nine waypoints, twelve clickable hotspots, accessible object selector, optional dialogue, idle roaming, pause/reduced motion, Google search and quick links. Portfolio is explicitly a placeholder; no fictional résumé/contact content. 371 graph/coordinate assertions, remote script syntax check, and 13 mock-DOM interaction assertions passed. Chromium interaction testing is now complete for the motion regression scope; real-artwork visual testing remains pending. Orbit is the only moving inhabitant, not the visitor; no collision geometry or depth sorting yet. Next: browser visual acceptance with real artwork, cleaner sprites and autonomous chore cycle, then player and Nate.

## December 11 continuation — motion regression milestone
- Commit 5e875655bbbf693f27a4dac37f79afaf319ccb12 fixes Orbit snapping backward on pause, preserves the active segment and queued destination, and cancels the animation-frame loop when paused, reduced-motion, or hidden. Motion resumes without accumulating elapsed time. Explicit navigation in reduced-motion mode remains instantaneous.
- Commit e01158bab766d33de57084084579f4d0c223d213 adds tests/test_browser.py. 23 assertions passed in Chromium using Playwright with stubbed artwork: hotspots, route movement, pause/re-target/resume, keyboard dialogue, search focus, reduced-motion changes, simulated visibility changes, mobile selector and no uncaught JS errors. The locally tested HTML and test file hashes exactly matched GitHub blobs. Run with Python + Playwright (and Chromium installed); optionally set SITE_CHROMIUM to the executable path. No runtime dependencies added.
- Private GitHub binary retrieval failed in this chat and local HTTP navigation was blocked by the environment, so the browser test used the HTML directly with intercepted image requests. It is not a real-artwork or deployment acceptance test. No art was modified or regenerated.
- Next: inspect the real clean plate and Orbit at desktop/mobile widths, correct waypoint/hotspot coordinates, check anchor/scale and obstruction, then generate Dusty cleaner frames consistent with the approved master and implement independent chore behavior. Keep the existing direct navigation and accessibility controls. Do not treat stubbed test images as production assets.

## December 11 continuation — cleaner behavior prototype
- Dusty now has an independent deterministic dock → travel → clean → return cycle using the existing waypoint graph. The shared animation loop freezes both inhabitants under pause, reduced motion and hidden-tab conditions. Dusty supports optional dialogue and a keyboard/mobile control. Its CSS icon is deliberately temporary, not approved production art.
- Tested the exact cleaner state function in isolation for 300 simulated seconds (12005 assertions, including bounds and repeated chore order). Browser regression tests were extended but are not yet rerun for this commit. The test runner now supports SITE_REAL_ART=1 (serve exact local asset bytes) and SITE_SCREENSHOTS=<directory> (desktop/mobile captures).
- Actual Orbit idle sprite was retrieved and inspected; full-size master and clean plate still could not be retrieved in this session. Do not claim actual scene alignment or final cleaner art. Next: real-art browser test, inspect captures, correct coordinates and prepare Dusty sprite assets referencing the master. No architecture/framework/deployment decisions changed.
