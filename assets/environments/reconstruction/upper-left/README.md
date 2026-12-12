# Upper-left exterior reconstruction — v1 (review candidate)

Source: actual deployed `assets/environments/house-clean-v1.png`, native 1670 × 941, Git blob `509a091455ee5793f4953cdd67c9f688a36d6a18`. Recovered from Pages artifact 16626021716; source inspected at native scale. Master reference and existing site remain unmodified.

## First registered patch

`windmill-clean-v1.svg` is a 90 × 119 transparent raster-backed SVG. Place at native scene (140, 0); use the same scale as the original plate, not CSS viewport coordinates. It contains an indexed PNG with 4,401 opaque replacement pixels and transparent surroundings. The source blades, hub and exposed mast are cleared using native sky inpainting and adjacent donor pixels. The tiny roof mounting cap remains. This is provisional sky reconstruction, not the exact hidden original.

Windmill ordering (back to front): baseline → registered sky repair → independent mast → independent rotor at native hub approximately (180, 50) → foreground roof cap/near rail where applicable. Anchor the mast at approximately (180, 119). If replacing only the rotor, use a different repair that preserves the original mast. Disable the current source-art windmill animation in the reconstructed region when the independent sprite is active; otherwise old blades can reappear. Do not change other ambient channels. Add patch and sprite paths to Pages allowlist before public integration.

## Tree and terrace

The tree covers sky, window/timber/masonry below the kitchen, the back railing, and a planted terrace. The first generated full-scene replacement changed geometry substantially; rejected. A source-registered hand-painted trial also had conspicuous seams and residual blossoms; not accepted for integration.

Next revision: rebuild an entire native-coordinate terrace subsection, roughly x=0–320, y=395–665, with textured wall, uninterrupted sky, soil/floor and separate near/back rails. Preserve adjacent kitchen awning, visible window, table, lanterns and terrace perimeter. Order: sky → fixed wall and deck → far railing → tree trunk/foliage and ground contact shadow → near railing → foreground plants/table as determined by depth. Canopy and trunk can be split if motion warrants; do not duplicate baked blossoms. Coordinate rail ownership with furniture engineer. No tree or rail asset is declared complete.

## Verification and limitations

The windmill patch was composited onto the actual source locally and visually inspected. Not deployed or tested with a replacement windmill sprite. The reconstruction may smooth away some small stars; new art should be reviewed at the actual site scale. Do not promote the candidate to the main renderer until the combined sprite/patch is reviewed. Current independent art-lab remains unchanged. No master redesign authorized.

Next on C: upper-left tree/terrace reconstruction, review with registered sprites, then center living area.
