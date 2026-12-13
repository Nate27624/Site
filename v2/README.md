# Architecture V2 — blockout milestone

User-approved direction (Dec 12): preserve the original cozy isometric pixel-art concept as reference, replace the flattened environment with true 3D geometry, and add a character-customization closet and correctly modeled kitchen. V1 stays operational. Canonical art: `assets/reference/master-approved.png` (not modified; exact pixel alignment was not verified during this milestone).

## Preview
From this branch serve the repository root with `python -m http.server 8000`, then open http://localhost:8000/v2/. Requires WebGL and internet access for pinned Three.js 0.170.0 from jsDelivr. Pages staging is opt-in at /Site/v2/ after reviewed integration and a successful deployment. Do not claim the preview is live before then.

## Implemented
- Real orthographic 3D cutaway, upper rooms, lower lab, staircase and separate rails, terrace/pond, observatory, terrain, individual furnishings.
- Nine selectable areas; room floor placement and accessible room selector. Wardrobe changes the test robot shell color, persisted locally if available.
- Rotate/reset/zoom, hide furniture/walls/labels, adjustable render resolution.
- V1 index and assets untouched; Pages workflow explicitly stages only the two new runtime files.

## Validation and limitations
Remote static wiring check: {"missingDomIds":[],"roomCount":9,"uniqueRooms":9,"staging":true,"entryModule":true,"pinnedThree":true,"rootUnchanged":true}. No browser/WebGL execution or screenshot acceptance performed. No full navigation or collision solver; click-to-place is a diagnostic, not continuous movement, and can overlap furnishings. The architectural layout and scale are provisional and not a traced registration of the master image. Materials are flat placeholders, no final textures, no final waterfall/robot animation. External CDN is a prototype dependency; vendor pinned module locally before production.

## Next
1. Inspect live/browser captures against approved master; refine footprints, camera, openings and staircase geometry.
2. Validate connected walkable surfaces and obstacle clearance, implement stair-aware navigation, proper room/door interactions and depth acceptance with a moving avatar.
3. Author pixel textures/materials, atlas and scale conventions; keep geometry stable, preserve warmth and detail. Add independent interactive objects/animations. Keep direct search and portfolio access throughout migration.
4. Review opt-in preview before replacing main scene.
