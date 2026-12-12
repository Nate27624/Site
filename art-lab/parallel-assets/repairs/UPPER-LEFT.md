# Upper-left exterior reconstruction — pass 1

Status: intermediate candidate; not final art. Source: deployed 1670×941 house-clean-v1.png, blob 509a091455ee5793f4953cdd67c9f688a36d6a18. The approved master is unchanged.

| Patch | Native x,y | Width × height | Replaced pixels |
|---|---|---|---|
| tree.png | 0,380 | 320 × 270 | 39,720 |
| windmill.png | 115,0 | 155 × 130 | 2,855 |

Both files are transparent indexed PNGs; composite at native resolution, no interpolation. The tree patch replaces blossoms, branches and trunk, reconstructs a plausible timber wall/undersill, starfield, rear railing and vegetation at the foot. The windmill patch removes the mast, hub and blades and estimates the sky/roof beneath. The remaining scene is unchanged. A generated concept was rejected because it altered structural registration; the committed candidates are hand-traced reconstruction with source-derived colors, approximate hidden details, and visible simplification at close zoom.

Layer order: original house → repair patches → independent windmill mast → rotor around (180,50) → tree shadow/root and tree sprite → foreground terrace rail and front edge of table if overlapping. Existing rear rail remains behind tree. Do not draw the original tree/mast or legacy blade-only fallback when complete patches are loaded. The near rail should be separately redrawn above roots as needed; this patch does not itself provide a separate rail sprite.

Integration: parallel.html already expects these exact filenames in parallel-assets/repairs and dimensions. Select Replacement or Repaired background only; compare with original. Keep the homepage unchanged until visual acceptance. The Pages allowlist already optionally copies these files. Full live overlay acceptance is pending; close-up timber detail, skyline texture and railing continuity need refinement if exposed by new sprite silhouettes.
