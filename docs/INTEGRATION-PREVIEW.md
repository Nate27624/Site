# Live scene integration — December 12, 2026

Preview: https://nate27624.github.io/Site/art-lab/parallel.html
- Left exterior, provisional tree repair: ?region=left&rough=1
- Center, provisional plant repair: ?region=center&roughPlant=1
- Center diagnostic overlay: ?region=center&mode=overlay
- Clean backing inspection: add &mode=clean; original comparison is on by default.

Commits 0912cb3e and 0ce6b2f2 add synchronized original/candidate crops, center-region plant and orrery animation, local patch imports and allowlisted publication of optional artist repairs. Homepage unchanged. The center orrery stays baked until its backing is available; diagnostic overlay deliberately duplicates it. The plant repair is an experimental polygon-constrained interpolation, not accepted artwork. Existing windmill repair replaces blades but retains the original mast unless a full patch is supplied. Existing tree replacement uses artist patch when available, otherwise only the opt-in rough backing.

Repair assets (native PNG dimensions and origins, transparent outside the edited area or full opaque repaired crop):
| Path under art-lab/parallel-assets/repairs/ | Dimensions | Origin |
| --- | --- | --- |
| tree.png | 320 x 270 | 0,380 |
| windmill.png | 155 x 130 | 115,0 |
| plant.png | 70 x 83 | 488,329 |
| orrery.png | 350 x 240 | 790,70 |

All assets must retain the exact native scene registration. The production plate is 1670 x 941. Do not bake candidate sprites into patches. Existing static scenery remains in the backing; furniture replacement requires a cleaned patch and separate sprite.

Verification: exact committed inline JS parsed; five mock-canvas assertions passed (center crop, original crop, plant placement, orrery diagnostic draw, original mode exclusion). No real-image browser acceptance in this session (container DNS cannot reach GitHub). Pages run 49010824232 was in progress at first check. Next: inspect deployed preview and integrate artist reconstruction as it lands, then review couch/furniture and depth. Do not claim repaired art is accepted until visually reviewed.
