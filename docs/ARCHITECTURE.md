# PersonalRealm architecture migration

Baseline: v249, commit b294d75c0cb589d8d582451f84668310933d7167.

## Source boundaries

| Location | Responsibility |
| --- | --- |
| index.html | Document shell and accessible markup. No scene drawing. |
| src/app/ | Route, profile, ordered module entry point, debug overlays, layout registration. |
| src/styles/ | Existing stylesheet cascade in named files. |
| src/engine/core/scene-space.js | Canonical 1344 × 756 scene coordinates and pure geometry helpers. |
| src/engine/scene/house.js | Architecture loading and authored floor/house registration. |
| src/engine/scene/visual-registry.js | Stable visual IDs, bounds, host, registration order and lookup; runtime paint state remains mutable. |
| src/engine/render/ | Room-level canvas compositor and optional GPU petals. |
| src/engine/animation/paint-scheduler.js | Pure paint cadence, deadline and frame budget policy. |
| src/player/ | Input, player presentation, depth, seating and interaction state. |
| src/rooms/kitchen/ | Kitchen artwork, effects and sprite interactions. |
| src/rooms/pond/ | Extracted turtle renderer; pond simulator remains in the room compositor. |
| src/rooms/workshop/ | Extracted print lifecycle; workshop artwork remains in the room compositor. |
| src/ui/ | Daily Dive and mailbox. |
| legacy/engine/ | Old diagnostic renderer and legacy-only engine contracts, unchanged in behavior. |
| tools/ | Build manifest, asset baking, testing and profiling scripts. |
| tests/ | Unit, browser interaction, visual and startup checks; grouped by the runner. |

The active engine is not a framework. ES modules make initialization dependencies
explicit; the parser establishes the scene profile before rendering. The legacy
renderer is deliberately still a classic script because its diagnostic routes
expose global test functions.

## Rules for new room code

Register the original art-space ID, bounds and contact geometry before changing
artwork. A room module should accept explicit draw/context, clock and state
dependencies; avoid reaching across rooms through globals or incidental markup.
Keep interaction state separate from drawing code. Retain the existing renderer
and data attributes until every consumer is migrated and regression-tested.
The scene layout and player depth registrations are not yet unified; moving their
values without comparing the exact artwork is prohibited.

Prefer pure unit-testable animation math and controllers. Preserve the existing
reduced-motion behavior, artwork registration, render cadence and persistence
keys. Do not introduce frame-rate claims without measuring actual hardware.

## Release process

Build with `python tools/build_site.py`. `tools/runtime-files.json` is the
explicit allowlist; update it with a new required runtime asset. No raw reference
art, development code, secrets or test output should ship. Public lab URLs are
currently preserved for compatibility. The build must be exercised through
`tests/test_production_build.py`, not only the checkout.

Tests are grouped by `tools/run_tests.py`. CI runs the modern interaction
suites separately from the legacy diagnostics so a legacy failure is visible
without suppressing modern results. Capture benchmark and screenshot artifacts
before and after any renderer change. Headless Chromium results describe that
test machine, not the user's laptop.

## Staged migration (do not combine into a single visual rewrite)

1. Inventory the baseline and repair/record test gaps.
2. Separate code, styles, shell, source and legacy; establish reproducible build
   and test commands.
3. Extract shared pure contracts; room scheduler and artwork coordinates are
   the first active consumers. Remaining registry, depth and input contracts
   need incremental migration.
4. Extract complete room controllers and art one at a time. Kitchen is already
   a standalone module; pond turtle and workshop printer are initial slices.
5. Introduce a complete typed-in-documentation object definition and link
   bounds, contact, layers, animation and action to the same ID. Keep existing
   placements until independently checked.
6. Profile and optimize compositor surface count, static bands and invalidation.
   No removal of authored motion to meet a synthetic FPS benchmark.
7. Complete manifest-backed asset organization, content cache versioning, and
   release gates. Preserve public routes and document intentionally retained
   diagnostic tools.

Phases 2–3 are foundational changes, not completion of the room migration. The
live renderer remains the reference until candidate validation succeeds.
