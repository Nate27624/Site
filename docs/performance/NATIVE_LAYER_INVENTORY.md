# What a single background would remove

Hold the runtime at 465a3e0416a4e32a55339a77a1b290f27d6ffcc1
(66848c480d9c). Two independent Linux Chromium 156 processes opened
the staged homepage using the exact query and READY check from
tools/native_device_gate.py. Both passed readiness before and after
the sweep with no page errors. These are structural observations.
They cannot diagnose a physical driver or establish frame rate.

    npm ci
    npm run build
    python tools/native_layer_damage.py dist first.json /usr/bin/chromium
    python tools/native_layer_damage.py dist second.json /usr/bin/chromium

[Observed layers](results/native-layer-inventory-66848c480d9c.json)
use the field order listed in each phase. Each snapshot is the latest
LayerTree at the end of a roughly five-second phase. The lookup of
compositing reasons runs afterward. Three movement layers per visit
detached before lookup. The two runs agreed on these counts.

| Phase | drawsContent | Canvas reason | Overlap reason | Trusted moves A / B |
|---|---:|---:|---:|---:|
| Idle | 145 | 118 | 20 | 0 / 0 |
| Sweep | 157 | 119 | 23 | 73 / 103 |
| Parked | 154 | 119 | 23 | 0 / 0 |

No LayerTree.layerPainted events arrived in the windows. That channel
cannot establish which canvases are immutable. Paint counts are cumulative.
Reason IDs explain layer assignment, not GPU utilization. A layer may
represent many elements. Summed rectangle areas include transparent
pixels, overlap and possibly clipped content. They are not VRAM estimates.

The five offline static bases account for 457,348 of 2,278,110 square
layer units assigned to Canvas at idle. Combining just those five into
one removes four direct layers if other promotions hold. A viewport-sized
layer covers 1,214,976 units, 2.66 times their combined bounds. Even perfect
elimination of the five leaves 113 other Canvas assignments before Chrome
re-evaluates overlap. A fully frozen world removes dynamic surfaces too,
so its performance cannot predict the benefit of merging bases.

## Proposed next experiment

1. Use the scene descriptors in src/engine/render/scene-static-effect-presentation.js
   and registerVisualSurface / notifyVisualPaint in visual-paint-signal.js
   to associate each source with its author, invalidation events, extent
   and depth interval. Label unknowns live. Audit unregistered kitchen
   parts, CSS transforms and editor actions separately. A quiet visit
   cannot prove that a dormant interaction is immutable.
2. Keep the five physical-grid bases from static-effect-rooms.js installDirect.
   Move only proven fixed fragments into an existing base at its original
   projected sampling rectangle. Reject bounds growth, filters, changed
   blending, and crossings with independent player, shadow or control
   positions. Never move the entire dome to house coordinates. Its raw
   foundation transform in foundation.css has an independent origin and scale.
3. For live details sharing a stable painter interval, have the original
   painters draw directly into a tightly bounded transparent destination.
   Replace each visible source in that group, with no drawImage copy from
   completed canvases. Restore damage using the union of old and new extents
   and replay overlapping commands in painter order. Start only with
   painters that accept an offset context and independent hit geometry.
   Reject canvas resets, destination-dependent blending, effect bleed
   or input alpha that requires a second full backing. Preserve the existing
   static-foreground-overlay.js source-atop correction for fixed occluders.
   If depth can cross the player, keep an independent foreground plane.
4. Require a net reduction in visible layers without increasing backing
   area or paint work. Restore original presentation before resize, DPR
   change, editing, context loss or failed source validation. Keep narrow
   and reduced-motion fallbacks. Gate on exact same-pose native pixels,
   real stair, rail, pond and kitchen interactions, failure recovery and
   paired hardware tests. Measure Chrome presentation separately from
   callbacks. Keep the existing clock and never hide motion to improve a score.

No group was proven to satisfy those contracts by this inventory. A CSS
promotion tweak or another scratch band would not establish them. No
runtime experiment, visual acceptance or hardware certification is claimed.
