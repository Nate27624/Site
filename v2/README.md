# Architecture V2 — blockout milestone

User-approved direction (Dec 12): preserve the original cozy isometric pixel-art concept as reference, replace the flattened environment with true 3D geometry, and add a character-customization closet and correctly modeled kitchen. V1 stays operational. Canonical art: `assets/reference/master-approved.png` (not modified; exact pixel alignment was not verified during this milestone).

## Preview
From this branch serve the repository root with `python -m http.server 8000`, then open http://localhost:8000/v2/. Requires WebGL and internet access for pinned Three.js 0.170.0 from jsDelivr. Pages staging is opt-in at /Site/v2/ after reviewed integration and a successful deployment. Do not claim the preview is live before then.

## Implemented
- Real orthographic 3D cutaway, upper rooms, lower lab, staircase and separate rails, terrace/pond, observatory, terrain, individual furnishings.
- Nine selectable areas; obstacle-aware continuous navigation from floor clicks and accessible room selector, with bidirectional staircase links. Wardrobe changes the test robot shell color, persisted locally if available.
- Rotate/reset/zoom, hide furniture/walls/labels, adjustable render resolution.
- V1 index and assets untouched; Pages workflow explicitly stages only the three new runtime files.

## Validation and limitations
Remote static wiring check: {"missingDomIds":[],"roomCount":9,"uniqueRooms":9,"staging":true,"entryModule":true,"pinnedThree":true,"rootUnchanged":true}. No browser/WebGL execution or screenshot acceptance performed. Navigation now derives a quarter-unit grid and conservative collision bounds from modeled surfaces, furniture and walls. Reduced-motion mode uses instant arrival; normal mode animates travel with retargeting. Stairs use provisional hover clearance rather than final walking animation. No dynamic physics or moving-obstacle solver. The architectural layout and scale are provisional and not a traced registration of the master image. Materials are flat placeholders, no final textures, no final waterfall/robot animation. External CDN is a prototype dependency; vendor pinned module locally before production.

## Next
1. Inspect live/browser captures against approved master; refine footprints, camera, openings and staircase geometry.
2. Browser-test all room routes, stair occlusion and moving avatar behavior; refine door interactions, kitchen clearance and exterior railings.
3. Author pixel textures/materials, atlas and scale conventions; keep geometry stable, preserve warmth and detail. Add independent interactive objects/animations. Keep direct search and portfolio access throughout migration.
4. Review opt-in preview before replacing main scene.

## Navigation continuation — Dec 12
- Corrected rear deck connections; observatory platform now flush with the floor. Transparent dome does not intercept floor clicks.
- Pure navigation unit fixture: 358 nodes, 35-node route; obstacle and boundary rejection, reverse travel, same-node travel, unreachable distant targets and reciprocal edges passed.
- Executed the exact committed navigation module and architectural declarations with a geometry-only mesh/AABB adapter (not Three.js rendering): 3,677 navigable nodes, 81/81 ordered room-pair routes, all 12 stair nodes on hall-to-lab route; kitchen island rejected as an obstacle. This is a conservative model test, not browser or visual acceptance.
- V1 untouched. PR #7 remains draft; Pages only publishes main, so /Site/v2/ is not deployed. The original reference PNG blob was located but not visually inspected in this pass. Next: browser capture and architecture comparison, then texture prototypes.

## V1 registration pass
- V1 source map (835×471) and traced rail slopes guide the 40° azimuth, 24° elevation and fixed-aspect orthographic framing. Kitchen left/rear, observatory upper middle, greenhouse upper right, lounge left/front, office right, terrace/pond left/front and basement below stair. Closet beside kitchen; provisional layout, not pixel-perfect registration.
- Use the V1 reference-opacity slider at the default view to compare the deployed V1 clean plate. Rotating/zooming disables overlay until reset. Independent stepped room fascia and rock volumes, decks, 16-tread stair and static pond spillway/waterfall geometry. V1 homepage unchanged.
- Geometry-only AABB test: 3405 nodes, 81/81 ordered room-pair routes, 16 stair nodes on hall-to-lab path; DOM id and JS syntax checks passed. Direct PNG retrieval unavailable; no real WebGL or visual acceptance. Camera and footprints are informed approximations; materials remain temporary.

## Terrace and wardrobe access
- Operator requested the terrace higher in the scene and an accessible wardrobe. Terrace translated by (-5.9, 0, -3.8) world units; at the fixed default camera this moves the center approximately 63 reference pixels up and 48 left, without changing floor elevation. Pond, outflow, plants and water collision bounds moved together. Added kitchen and lounge access decks.
- New direct hall-to-wardrobe passage, open jambs, teal threshold and clickable sign, plus a persistent Go to wardrobe button. Arrival reveals the existing shell selector. Closet no longer relies on the obstructed kitchen connection.
- Geometry AABB checks: 3538 nodes, 81/81 ordered room routes, 38 nodes on hall-to-closet route crossing the new doorway, 76 on hall-to-terrace route, 16 stair nodes; JS syntax and DOM ids passed. Browser/WebGL and visual acceptance remain pending; V1 unchanged.
