# Site / PersonalRealm — continuity handoff
Updated December 11, 2026. Repository: Nate27624/Site. Working brand PersonalRealm; final name undecided.

## Resume instructions
Read this file, docs/DESIGN.md and docs/ASSETS.md, then inspect assets/reference/master-approved.png when available. Recover actual repository state before edits. The user approved the master art; do not redesign it. Continue the next incomplete milestone, verify work and update this handoff. Ask only for consequential decisions. Do not claim unverified commits or deployments.

## Vision and approved decisions
A living, explorable pixel-art house floating in cyberspace, serving as Nate's daily internet homepage, search/launcher, recruiter portfolio, blog and long-term digital identity. Warm, calm lofi atmosphere; optimistic advanced technology; detailed but never casino-like. Inspired by retro RPG perspective, readable friendly characters, life-simulation home spaces, and Wii Play-style idle interactions. Original visual identity. Nate, visitor avatar, Orbit companion bot, autonomous chore robots, cat and koi. The world remains fun to watch while idle; Nate wanders and occasionally plays with the visitor. RPG text dialogue by default, optional sound and later voice. Nearly every recognizable object responds to clicks, including playful reactions. Fast travel, search and direct résumé/projects/contact access never require gameplay. Public and private owner data must remain separated. No mandatory paid AI calls.

## Art and implementation status
Master-approved.png is the final lofi variation with observatory, kitchen, greenhouse, lounge, workstation, pond/waterfalls and basement. It is immutable reference art. Clean plate is an approximate generated background with some layout changes and baked effects. Production concept board is illustrative, not an atlas. Orbit sheet is RGBA, 4x3 cells, 12 extracted frames; anchor/alpha cleanup and in-engine verification remain. Local HTML sprite preview is not a working site. No final rendering framework, deployment or backend chosen.

## Remote/local reconciliation
GitHub repository created by Nate, public and initially empty. Documentation initialization is being committed via connector. Original artwork, frames, preview and full local Git history reside in the PersonalRealm backup archive and bundle. Binary upload has not been verified; do not assume assets are present until inspected. Keep private data out of the public repository. Import archive contents into the remote history rather than force-pushing.

## Next milestones
1. Reconcile binary assets and documentation from backup, verify checksums and paths.
2. Review Orbit at target display size; normalize anchor, scale and alpha, retain sources. Generate and validate a cleaner robot with rolling, cleaning and reaction states. Nate, visitor, cat, chef, gardener and courier follow.
3. Build a small main-room vertical slice: responsive layered renderer, clickable hotspots, path movement, collision, depth sorting, deterministic idle routines, RPG dialogue, accessible immediate web search and launcher. Evaluate DOM/canvas/PixiJS before locking framework.
4. Separate waterfalls, portal, screens, koi, orrery, railings and lighting into independent layers as needed. Define walkable polygons, anchors and masks. Reconcile clean plate with master.
5. Add verified portfolio content, direct routes, blog and further rooms.

## First playable acceptance
Immediate search/links and résumé/projects/contact access; optional greeting; avatar movement; independent Orbit and cleaner behavior; no forced audio or dialogs; keyboard and mobile alternatives; pause hidden-tab animation and respect reduced motion; no sensitive data exposure or unnecessary API costs; art remains coherent with approved reference.

## New chat initialization
Continue Nate27624/Site using HANDOFF.md, docs/DESIGN.md, docs/ASSETS.md and assets/reference/master-approved.png. Reconcile actual remote state and local backup if assets are missing. Art direction is approved; do not restart it. Implement the next incomplete milestone, test it, and update the handoff. Preserve autonomous robot life, daily utility, immediate recruiter navigation, privacy, and long-term maintainability.
