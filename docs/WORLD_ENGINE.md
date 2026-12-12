# Living world engine — integration contract

## Goal
Preserve the approved house art and immediate point-and-click utility. A visitor who never clicks should still see a living house. Build on the existing renderer rather than restarting the site or adopting a framework prematurely.

## First implementation: shared navigation and autonomy
- `makeNavigator(points,edges,route,start,speed)` owns actor coordinates, active edge, remaining route, target and heading. `go(target,instant)` validates the route; normal retargeting completes the current edge. `advance(dt)` consumes positive simulation seconds. `busy()` reports transit. Coordinates remain normalized scene percentages for existing rendering compatibility.
- Orbit, Dusty and keyboard/touch visitor now use that contract. The free mouse-controlled robot deliberately remains separate, because its exact cursor position, flight, phasing, seating, wheels and shadow have different semantics.
- Orbit autonomously visits the observatory, workstation, pond, portal, lounge and laboratory. Explicit object requests interrupt safely, then autonomous routines resume after a dwell. Current activity is exposed as `#orbit[data-activity]`. Ambient input and open dialogue no longer indefinitely suppress autonomy.
- Existing shared frame loop pauses simulation on explicit pause, hidden document or reduced motion. Orbit's idle animation and reaction timers use elapsed simulation time, not wall time. No artwork, depth geometry, mask painter, exhaust, seat interaction, ambient source animation or Pages runtime allowlist changes.
- This phase does not yet implement actor avoidance, resource reservations, room-specific activity poses, NPC dialogue exchanges or true elevated surfaces.

## Parallel work contracts
1. Spatial: evolve the current traced geometry toward named surfaces, footprint clearance, occluder silhouettes and shared support/height queries. Preserve the existing mouse experience and run real-art tests.
2. Animation: object descriptors identify stable object ID, source pixels, idle loop, interaction clips and occlusion policy. A patch must yield to interaction ownership, pause and reduced motion.
3. Inhabitants: use the navigator and simulation seconds; add independently testable task selectors, resource reservations and animation state mappings. Do not route through unvalidated nodes or alter master art.
4. Interaction: keep immediate pointer response and accessible keyboard/touch alternatives. Introduce data-driven action descriptors incrementally; direct résumé/search/project access never requires simulated travel.
5. Acceptance: deterministic ten-minute navigation and behavior traces, real-art screenshots of each room, cross-actor collision checks, five-minute idle observation, pause/visibility/reduced-motion behavior and exact master art preservation.

## Acceptance and limitations
Run `node tests/world-navigation.cjs` for pure simulation and existing `tests/test_browser.py` for Chromium regression. The first implementation passed 25,010 in-memory assertions against actual fetched homepage code; the checked-in test extends coverage with deterministic replay and unreachable-target rejection. Browser and art acceptance still required. Waypoint membership is not proof of footprint collision safety. Existing geometry is provisional. Activity labels currently select destinations/dwell periods, not unique articulated action art.

## Next milestone
Land shared navigation after regression review, then introduce actor/task reservations and one complete room-specific activity with an isolated sprite and source-matched animation. Keep a single world clock; do not add unrelated effects as substitutes for simulation.

## Second implementation: coordinated autonomous activities
A single in-memory reservation table is shared by the live Orbit and Dusty instances. An actor claims its task's named waypoint before starting the route and retains that reservation through its activity dwell; it releases before choosing another task or accepting an explicit visitor request. Busy or unreachable tasks are skipped; when all are blocked, the actor waits two simulation seconds before retrying. One actor may hold at most one destination. Initial tasks also respect reservations. The DOM exposes each actor's current reserved destination in data-resource. Orbit uses existing curious, joyful and talking sprite frames for selected activities, with deterministic animation beats.
 
Reservations protect autonomous task destinations, not transit segments, physical footprints, or manual requests. Two actors may still pass through one another on narrow routes; do not interpret this as full collision avoidance. Next implement clearance-aware passing and yielding only after validating passing geometry against the art. Existing frame art is reused, not newly articulated.
 
The extended deterministic test runs thirty simulated minutes with simultaneous autonomous actors and exercises contention, release on explicit interruption, blocked-task recovery, ownership validation and replay. Browser and real-art verification remain outstanding.
