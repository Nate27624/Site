# Asset inventory and production pipeline

For the current layered homepage and production layout, see [ARCHITECTURE.md](ARCHITECTURE.md). The inventory below includes historical prototype notes; the explicit current production asset list is `tools/runtime-files.json`.

The master reference, clean plate, Orbit manifest and the seven frames used or preloaded by the homepage have been verified in the private repository against the local Git blob identities where available. Remaining inventory entries have not all been rechecked remotely.

| Path | Role/status |
|---|---|
| assets/reference/master-approved.png | Approved canonical concept; flattened, immutable |
| assets/environments/house-clean-v1.png | Prototype background; approximate layout, baked effects |
| assets/reference/house-predecessor.png | Earlier concept |
| assets/reference/rejected-oversaturated.png | Rejected casino-like style; negative reference |
| assets/reference/nano-banana-01.webp through 03.webp | Earlier concepts |
| assets/reference/production-concept-board.png | Illustrative board, not usable atlas |
| assets/characters/orbit/source-sheet-v1.png | RGBA source candidate |
| assets/characters/orbit/frames/*.png | 12 raw 362x362 cells |
| assets/characters/orbit/manifest.json | Preliminary timings |
| preview/index.html | Sprite smoke-test |

## Generation rules
Use master reference for consistency. Generate targeted changes to conserve quotas. For sprites specify regular grid, transparency, fixed anchor, scale, direction, perspective, no text, no overlap. Preserve originals. Inspect alpha edges, cell bounds, silhouette, actual display scale, motion consistency and timing. Normalize anchors and separate shadows/occlusion where needed. Clean plates must preserve architecture; manually reconcile deviations. Static objects may use accessible click regions instead of distinct sprites. Do not declare production-ready until validated in context.

## Orbit
Cream round hovering bot, dark visor, cyan eyes, gold modules/thruster. Source 1448x1086 RGBA, 4 columns x 3 rows, cells 362x362. Twelve frames extracted without resampling. Idle/talk/blink timing preliminary; source effects baked into some frames. Needs anchor, alpha cleanup, in-scene review and direction coverage. Next asset: cleaner robot.


The root `index.html` uses the clean plate and Orbit frames for a first interactive scene. Its 12 hotspots and nine waypoints are approximate; verify them visually before production. Depth sorting, occlusion and independently animated objects are not implemented yet.

## Dusty (prototype)
The root homepage now includes a temporary CSS icon and independent cleaner chore cycle; this is an engineering stand-in, not canonical robot artwork. No new generated sprites yet. For visual acceptance, run the browser test with SITE_REAL_ART=1 and optionally SITE_SCREENSHOTS set to an output directory; inspect desktop and mobile captures against the approved reference.

## Independently authored world furniture
- `assets/objects/desk-chair/sprite.svg`: transparent complete chair sprite, independently drawn at 80×104 pixels; placement reference rectangle (610,226,40,52).
- `assets/objects/desk-chair/clean-backing.svg`: separately drawn chair-free desk/floor patch, reference rectangle (608,225,44,57). Provisional restoration, not extracted chair art. The old chair is removed before other object extraction. Only the new sprite alpha controls its visual silhouette. No source-derived animation may overwrite it. Require live visual review and an object-hidden backing check before accepting the asset.

### Chair v2 registration
The source chair was inspected at native resolution. The new backing extends past its right arm and caster assembly; the replacement is aligned to the actual floor contact. The backing is an authored approximation of hidden desk, keyboard and tile geometry, not a recovered photograph. Require hide/show visual acceptance before migrating additional furniture.
