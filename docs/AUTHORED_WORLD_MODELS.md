# Independent world models — migration contract

Operator direction: replace flattened scenery with independently authored objects, building on the chair and independent stairs. Preserve the approved master artwork, accepted stair geometry, and chair animation.

## Acceptance for every model
- Complete transparent object, no baked floors, walls, shadows or neighbors. Named moving components, stable pivots and anchors.
- Reconstructed object-free backing registered in native scene coordinates. Use a whole-room repair when overlapping objects make patches conflict. Hide every replacement to verify no residue or seams.
- Tier, collision footprint, contact depth profile; separate near/far architectural planes and cast shadows. Mounted objects inherit parent support.
- Animate authored parts, respect pause/reduced motion, preserve interactions and keyboard navigation. Test both sides of objects and upper/lower elevations with actual artwork at desktop/mobile size.
- Wire accepted assets into shared combined preview and independent world compositor; explicitly stage runtime assets in Pages allowlist. Do not paint atop baked furniture.

## Migration batches
1. Lounge and small props: sofa, coffee table, globe, mugs, books, potted plants, stools, terrace bench. Eight new SVG candidates in assets/objects/authored-v1/, with named groups and provisional placements. No clean backings or animation integration yet.
2. Workstation: retain new desk/chair, replace monitors, cabinets, lamp, side shelf and accessories; make unified clean plate.
3. Kitchen: counter, stove, fridge, coffee maker, chef.
4. Observatory: telescope/mount, orrery/planets, console, bookcase, antenna, windmill.
5. Greenhouse and terrace: planters, trees, foliage, glass, lanterns, gardener.
6. Basement: reactor housing/core/glass, servers, workbench/tools, shelves, maintenance bot.
7. Architecture and water: accepted stair planes, rails/posts, floor/fascia, walls/windows, portal frame/interior, pond basin, water surface, falls, koi.
8. Living entities: cat, Orbit, Dusty, visitor and other helper robots.

## Handoff
First batch is independent geometric SVG concept art, not source extraction; warm coral, teal and wood palette is provisional. Exact master visual parity, collision footprints, contact profiles, pivots and repaired backing are not verified. Structural anchor checks passed when generated; real-art browser tests outstanding. Local gallery: art-lab/authored-models.html. Existing combined candidate preview and live homepage unchanged; no Pages deployment on this branch. Next: visually review and build a registered lounge backing, then integrate the complete pair into the shared preview before replacing production furniture.

## Lounge integration — December 12
Reuses existing registered lounge.png patch (320,360; 580×310). Six authored instances replace the sofa, coffee table, search globe, two mugs and side books in the shared preview; plants/stools/bench remain candidates only. Named parts animate on the shared clock. Mounted props share the table contact profile. Source furniture foreground redraw is suppressed in replacement mode; authored foreground redraw clips to the actor bounding rectangle. Original/clean/replacement modes remain available. Missing assets fail closed to the original furniture. The original interactive homepage and stairs are unchanged.
Preview (after Pages succeeds): https://nate27624.github.io/Site/art-lab/parallel.html?region=center&lounge=1 and https://nate27624.github.io/Site/art-lab/parallel.html?preset=combined&lounge=1 . The room repair is pre-existing and hidden tile/rug detail and contact profiles are provisional. Actual composition, pixel alignment, collision and browser review remain outstanding.

## Structural expansion — workstation, greenhouse, lab, pond
Operator agreed to finish structural separation before polishing art with image generation. The combined preview flag `structural=1` enables the authored lounge and four additional independently loaded region candidates. Desk and chair reuse current assets; the monitor faces and some accessories are not separated. Four greenhouse interior bays reuse a registered partial repair, preserving its posts; reactor core and four lab screen faces are independent procedural surfaces clipped to repaired openings; two koi use a newly authored transparent SVG on the existing water repair. None of these are finished artwork or full-room migrations. Failed region assets leave original artwork intact. Original and clean modes remain available. The homepage and accepted stairs are untouched. Exact clipping and collision geometry, full room backings, kitchen and remaining major objects are outstanding.

## Phase A — granular workstation
17 individually switchable workstation entities: left-cabinet, right-cabinet, center-leg, right-leg, desk-body, monitor-left, monitor-center, monitor-right, keyboard-left, keyboard-right, mouse, mug, desk-books, pen-cup, notebook, side-books, chair. Registered to the existing native crop; new complete desk body, supports and accessories are placeholder SVGs, chair reuses current atlas. Existing clean-backing PNG plus new transparent wall repair removes the previously retained monitor and book artwork. Floor contact profiles and footprints are provisional; mounted objects inherit desk depth. Remaining: nearby floor plant, side shelf/globe, wall lamp/trim outside the repaired group. No final art or production homepage change. Use `?region=desk&structural=1`, Replacement mode, Workstation object inspector, or clean mode. Every object has a registry entry and its own visibility control. Chair is static in this preview, existing homepage animation unchanged.

## Phase A redesign — complete sprites and continuous clean room
Operator rejected the initial segmented appearance. Rebuilt native crop (1030,345,470,280) using an independently authored continuous wall/floor backing (no old workstation PNG or furniture-shaped wall patch). New freestanding desk includes its structural legs, cabinets remain separate complete bodies, monitors include their own stands/bezel/screens, and small accessories are independently authored. Added floor plant, side shelf, globe, wall picture and right wall lamp. 20 individually inspectable entities. All visual object assets are transparent standalone SVGs except the existing chair atlas. Inspector renders only the selected sprite to a checkerboard canvas, independently from the room backing. Depth and backing seam alignment remain provisional; no final image-generated art or production homepage changes. Keep remaining overhead decorations and foreground architecture separate in later passes.
