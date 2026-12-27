# Offline room plane plan — December 27

## Goal
One common site, a predictable small number of presentation surfaces, and
60 FPS ordinary pointer motion on the actual Intel UHD Windows Chrome laptop.
Do not replace the sharp Mac preview or quietly drop motion to achieve a
benchmark. Browser zoom and resize must remain seamless. A hosted software
renderer is a useful stress case, not proof of physical-device FPS.

## Design
* Bake truly immutable painted room artwork into transparent depth plates
  at build/authoring time, using the exact authored source pixels. Lossless
  WebP compression retains RGBA identity. Never re-bake during the first
  visit, pointer motion, or zoom.
* Retain rear, intermediate, and foreground painter order. An animation
  below a rail/plant/desk cannot be incorrectly moved above it. The source
  canvas and hit/depth geometry stay authoritative until a later independent
  hit-mask migration is proven.
* Composite a room on one bounded local surface. A common frame boundary
  receives changed-source notifications; repaint only affected backing
  pixels and replay intersecting commands in their original order. No extra
  animation clock, full-scene reraster, or repeated static source upload.
* Preserve native on mode change, context loss, custom layout, unsupported
  order, missing asset, resize, and reduced motion. Terminal native fallback
  is the first integration target; Mac GPU presentation stays unchanged.
* The next architecture milestone is to stop painting fixed **bodies inside
  animated sources**, not merely to cache already-quiet whole sprites.
  Split the original artwork into a fixed base plus tightly bounded moving
  pixels, preserving compositing order wherever moving art overlaps it.

## First room: workshop
Seven fixed sources have byte-identical source fingerprints across the
canonical bake and fresh visits: lining, mat, vials, bin, shadow, drawers,
planter. Four ordered offline plates, 10 dynamic sources, one presentation
surface instead of 17. The sharp 3× proof was run against the exact
e48ddd3732e8 artifact on hosted Windows Chrome (Actions 52163467448).

| matched pose / viewport | full mean diff (0–255) | crop mean | crop pixels > 10 |
|---|---:|---:|---:|
| Windows 1536×791 DPR2.5 idle | .080 | 1.027 | 2.99% |
| Windows gear | .079 | 1.013 | 2.96% |
| Compact 1280×720 DPR2 idle | .071 | .841 | 3.16% |
| Compact gear | .071 | .833 | 3.16% |
| Scale proxy 1396×719 DPR2.75 idle | .085 | 1.092 | 3.41% |
| Scale proxy gear | .084 | 1.081 | 3.41% |

Crop has no missing object or changed depth in manual inspection. The
unbaked one-surface control isolates registration error. The first 1×
prototype was softer and had up to 17.2% crop pixels >10; not selected.
The 3× lossless WebP assets are 445,284 bytes total (verified exact RGBA
against baked PNGs), decoded only after terminal native readiness in the
diagnostic runtime. They are not part of the default live route.

### Split candidates for the next phase
* Server rack: steel, cabinet and contact shadow fixed; small status LEDs
  and halos animated. Shelf: brackets and cabinet fixed; amber halo finite.
* Displays and scope: screen housing and bezel fixed, screen art animated.
* 3D printer: housing fixed; print progress, internal moving parts and
  status light animated. Keep printed object until navigation.
* Bench, tools, ivy: identify the fixed body and any click-dependent
  layers separately. Puppy and gear retain moving parts and original
  depth. Test movement, editor, reduced motion, click hit and source
  restoration; do not guess that a scheduler's quiet ID is immutable.

## Validation gates
1. Exact provenance: source art hash, ordered geometry, RGBA-identical
   plate assets, locally reproducible build and all unit/lint checks.
2. Hosted Windows native fallback: matched actual device screenshots at both
   high-DPI shapes, including a moving pose, and original native restoration.
   Check both whole-map and close crops; no grain, halos, gaps or layering.
3. Real trusted click/interaction and resize/DPR transitions. Appearance,
   source visibility, native fallback and dirty redraw continuity must hold.
   DPR/viewport emulation is not a true physical browser zoom test.
4. Paired same-artifact ordinary motion trace with/without the pilot:
   frame callback percentiles, input-to-source lag, compositor quads/commits,
   dirty area and first paint, cold and warm; report regressions too.
5. Only after a qualified gain, extend the same path room by room, then
   verify GPU/Mac visual parity and actual Windows ordinary-use feedback.
   No automatic homepage or pinned preview replacement.

