# PersonalRealm architecture migration

Baseline: v249, commit b294d75c0cb589d8d582451f84668310933d7167.

## Source boundaries

| Location | Responsibility |
| --- | --- |
| index.html | Document shell and accessible markup. No scene drawing. |
| src/app/ | Route, profile, ordered module entry point, asset-resolver, immutable requested/effective runtime-option catalog and profile policy, debug overlays, local device diagnostic and layout registration. |
| src/styles/ | Existing stylesheet cascade in named files. |
| src/engine/core/scene-space.js | Canonical 1344 × 756 scene coordinates and pure geometry helpers. |
| src/engine/scene/house.js | Architecture loading, source readiness and foundation registration; room-owned art and motion mount separately. |
| src/engine/scene/furniture-catalog.js | Authoritative immutable source dimensions and fallback preparation strategy; consumed by house registration and prepared-art provenance. Placement and depth remain independently authored. |
| src/engine/scene/visual-registry.js | Stable visual IDs, bounds, host, room, registration order and lookup; runtime paint state remains mutable. |
| src/engine/scene/contact-query.js | Reusable authored geometry model; synchronous visibility snapshot for each pointer placement. |
| src/engine/scene/placement-data.js | Authored source-space floor, footprint, rail and contact-depth geometry. |
| src/engine/scene/room-catalog.js | Explicit ownership of the registered room visuals. |
| src/engine/scene/scene-layout-model.js | Canonical foundation geometry and validated back-to-front constraints; renderer and layout DOM only consume resolved order. |
| src/engine/render/ | Primary source registration, canvas compositor, room draw adapter, shared rail materials, native surface presentation with retired comparison aliases, paint notifications/GPU petals. |
| src/engine/render/canvas-context.js | One explicit first-acquisition Canvas2D policy and diagnostic context counts; the default preserves original browser options. |
| src/engine/render/scene-surfaces.js | Independent source-canvas creation and host placement; preserves visual registry identity and DOM source order. |
| src/rooms/pond/pond-host-surfaces.js | Explicit pond-owned multi-surface layout, clipped waterfall, split water and flight presentation. |
| src/engine/animation/paint-scheduler.js | Pure paint cadence, deadline and frame budget policy. |
| src/engine/animation/room-clock.js | Single scene motion clock, bounded elapsed time and explicit freeze/repaint state. |
| src/engine/animation/room-frame-loop.js | Generic source lifecycle, due-work ordering, first-paint budget and presentation dispatch. |
| src/engine/animation/room-paint-policy.js | Authoritative room-specific activity, retention, visibility and cadence constraints. |
| src/engine/render/paint-room-visual.js | Prepare and draw one registered source, including crop and retained buffer policy, then publish paint notification. |
| src/player/ | Player movement and seating orchestration; layout-aware contact snapshots, click/accessibility routing, source-depth presentation and pose trajectories are separately owned. |
| src/player/presentation/ | Original pointer character, reusable view and facing pose. |
| src/player/effects/ | Speed-sensitive particle trails and wheel pose math. |
| src/player/interactions/ | Guitar/TV, Wii loading, mug sipping, cat petting, desk swivel/exit, fabric compression, food-toss gesture, seat/landing geometry, shared cushion exit animation and their own state. |
| src/player/depth/ | Layout-aware physical contact snapshots, receiver shadows, exact alpha masks, cached depth planes, foreground rail windows and optional equivalent rectangle encoding. |
| src/player/input/ | Artwork-alpha hit testing, keyboard-accessible targets, and explicit interaction routing in authored priority. |
| src/player/models/ | Continuous textured desk-chair renderer, independent of the seat controller. |
| src/player/motion/ | Pure interpolation and facing helpers for the player and chair model. |
| src/rooms/kitchen/ | Native extraction and authored data, kitchen floor foundation, bistro surface mount, shared pan/stool art-space coordinates, detached masonry painter, separate hearth art and stool interaction/pressure controller, thin public composition root. |
| src/rooms/pond/ | Blossom sway controller, separate static pond art, waterfall visual/pure painter and stage-length geometry, feeding, frog and turtle state. |
| src/rooms/workshop/ | Workshop art registration, independent static scene painters, printer job state, and separate printer view/status controls. |
| src/rooms/lounge/ | Media cabinet, consoles, CRT, beanbag and cat presentation. |
| src/rooms/library/ | Bookshelf state, journal rendering, library art. |
| src/rooms/greenhouse/ | Glasshouse, timber railing, planters and interior furniture. |
| src/rooms/observatory/ | Public registration facade; separate roof/crown and load-bearing support art, instruments/orrery/rail, projector/telescope optics, and shared authored dome axis. |
| src/rooms/study/ | Desk art and monitor motion controller, books, lanterns, vault, cabinet and easel. |
| src/rooms/architecture/ | Stair-sourced rail visuals, registered terrace contacts and deck trim. |
| src/rooms/exterior/ | Windmill, sky islands/citadel and rocket effects. |
| src/rooms/mailbox/ | Front-terrace mailbox art and synchronized door/flag/letter state. |
| src/ui/ | Daily Dive modal lifecycle, separate pointer guide and scene-spray controller, mailbox and scoped views. |
| legacy/engine/ | Old diagnostic renderer and legacy-only engine contracts, unchanged in behavior. |
| tools/ | Build manifest, asset baking, testing and profiling scripts. |
| tests/ | Unit, browser interaction, visual and startup checks; grouped by the runner. |

A single source visual has three distinct roles: its authored ID/room/bounds, its independent paint buffer, and a presentation backend that may aggregate it. The explicit layer model orders the authored geometry before presentation. Room-owned extra surfaces, such as the waterfall, follow the same host layer rather than inventing a second unrelated layout. The frame loop does not contain room artwork or click handlers.

The active engine is not a framework. `src/app/main.js` is the explicit, ordered bootstrap: foundation, player, registered room renderer, canonical layout, mailbox, async kitchen, and Daily Dive. Imports define services rather than implicitly mounting the active world. The parser establishes the scene profile before rendering. The legacy
renderer is deliberately still a classic script because its diagnostic routes
expose global test functions.

## Rules for new room code

Register the original art-space ID, bounds and contact geometry before changing
artwork. A room module should accept explicit draw/context, clock and state
dependencies; avoid reaching across rooms through globals or incidental markup.
Keep interaction state separate from drawing code. Room modules receive the current paint context at draw time via the room-drawing adapter. Shared helpers must switch to cached or auxiliary canvas contexts explicitly and restore the compositor context afterward. Atlas references initialized after room registration must be passed as getters, not eagerly evaluated. Retain the existing renderer
and data attributes until every consumer is migrated and regression-tested.
Authored placement and contact data have explicit shared contracts; the original source-space and edited render-space values remain distinct where they serve different purposes. Moving a value without comparing exact artwork and contact geometry is prohibited.

Prefer pure unit-testable animation math and controllers. Preserve the existing
reduced-motion behavior, artwork registration, render cadence and persistence
keys. Do not introduce frame-rate claims without measuring actual hardware.

The [scene inventory](SCENE_INVENTORY.md) records the verified baseline room ownership. The development-only `npm run lint` scope check catches unresolved identifiers after module extraction. No parser is shipped with the website.

## Release process

Build with `npm ci` and `python tools/build_site.py`. esbuild is a dev-only compiler. The modern homepage production output consists of a revision-tagged module bundle, a consolidated stylesheet and small parser-ordered boot code. The build validates the complete modern import graph before staging, hashes the same bytes it stages, and bundles only declared staged inputs. The build revision includes approved source and assets, while each modern artwork request uses its own content fingerprint, so identical art is reusable across code releases. The kitchen lab still uses native source modules. The browser never executes the development-wide tree as the modern homepage. `tools/runtime-files.json` is the
explicit allowlist; update it with a new required runtime asset. No raw reference
art, development code, secrets or test output should ship. Public lab URLs are
currently preserved for compatibility. The build must be exercised through
`tests/test_production_build.py`, not only the checkout.

Tests are grouped by `tools/run_tests.py`. CI runs the modern interaction
suites separately from the legacy diagnostics so a legacy failure is visible
without suppressing modern results. Capture benchmark and screenshot artifacts
before and after any renderer change. Headless Chromium results describe that
test machine, not the user's laptop.

## Migration status

| Stage | Candidate status | Verification |
| --- | --- | --- |
| Inventory and baseline | Recorded | 105 visual definitions and 18 stage controls matched the foundation. |
| Shared engine | Implemented | Coordinate, registry, cadence, contact snapshot and historical depth contracts have focused tests. |
| Room ownership | Implemented in candidate | Room-specific artwork and state now live under their own modules; the compositor remains the registration/paint root. |
| Player boundaries | Implemented in candidate | Depth, physical contacts, motion, seat geometry, media, desk, mug/cat/Wii and fabric controllers separated. The movement/seat orchestration is intentionally still centralized. |
| Build and asset standardization | Implemented in candidate | Revisioned JS/CSS, content-versioned artwork, allowlisted deployment, kitchen owner/rig and furniture cache provenance and real-art production smoke. |
| Performance experiments | In evaluation | The compact candidate uses reviewed prepared caches, signal-driven depth and finite-idle retention. Further canvas backing, adaptive local calibration and alternative presentation remain explicit diagnostics until measured release acceptance. |
| Final release | Pending | Full functional suite and comparable cold/warm measurements must pass before merging to the live branch. Matched default art captures across four viewport ratios preserve all original visual geometry/depth and control geometry. |

See [development guide](DEVELOPMENT.md) for the module-addition and quality-gate
workflow. See [performance work](performance/OPTIMIZATION_PLAN.md) for the
current hypothesis and measurements. Keep the independently reviewed visual
registration and interaction state transitions intact; this is a code-structure
and performance migration, not an art redesign.
