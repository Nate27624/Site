# Asset inventory and production pipeline

The following paths are in the local backup; remote binary upload is pending.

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
| preview/index.html | Local sprite smoke-test |

## Generation rules
Use master reference for consistency. Generate targeted changes to conserve quotas. For sprites specify regular grid, transparency, fixed anchor, scale, direction, perspective, no text, no overlap. Preserve originals. Inspect alpha edges, cell bounds, silhouette, actual display scale, motion consistency and timing. Normalize anchors and separate shadows/occlusion where needed. Clean plates must preserve architecture; manually reconcile deviations. Static objects may use accessible click regions instead of distinct sprites. Do not declare production-ready until validated in context.

## Orbit
Cream round hovering bot, dark visor, cyan eyes, gold modules/thruster. Source 1448x1086 RGBA, 4 columns x 3 rows, cells 362x362. Twelve frames extracted without resampling. Idle/talk/blink timing preliminary; source effects baked into some frames. Needs anchor, alpha cleanup, in-scene review and direction coverage. Next asset: cleaner robot.
