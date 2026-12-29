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

## Direct painting feasibility on the same build

Run from the staged checkout with Python Playwright and Chromium:

    python tools/native_paint_owners.py dist owners.json /usr/bin/chromium

[Observed owners](results/native-owners-66848c480d9c.json) records the
visible stage canvases at each phase start. The probe intercepts common
2D drawing methods in the test document and counts callback intervals
containing writes. It adds overhead. Counts are neither FPS nor proof of
changed pixels. Zero does not imply immutable. CSS animation, images and
surfaces introduced mid-phase are outside this screen. Anonymous IDs use
the parent and zero-based child index for this visit only.

Across three visits using the staged native query, the five-second idle
and mouse sweep windows each had 119 visible canvas elements and 65 with
observed writes, totaling 1,532,036 active backing pixels. The final run
preserved in the report had no page errors. Do not equate DOM canvases
with the earlier 118 Canvas promotion reasons.

For each of 2,080 active pairs, compare siblings using the union bounding
rectangle at the larger source density per axis. Reject growth before
rounding. This screens direct replacement of existing extents, without
recropping art. Only three same-z pairs survived. Even allowing unequal
z, only the first pair also matched both measured sampling scales exactly.
Matching scale alone does not guarantee integer phase or identical output.

| Painters | Union / original pixels | Blocking contract |
|---|---:|---|
| Hosted tree petals and branch sway | 0.500 | Independent alpha mask and paint clocks |
| Pond surface and water crest | 0.767 | Intervening animated surfaces and differing grids |
| Star projector and transparent chart | 0.800 | Different densities and isolated additive blend |

* Tree. The anonymous stage child 28 matches the hosted 260×241 petals
  in src/rooms/pond/shore.js and parent.after(c) registration in
  src/engine/render/scene-surfaces.js. Its box exactly matches sway.
  The branch painter in blossom-composite.js clears the full destination.
  Petals wrote in 63 idle and 40 moving intervals versus 75 and 75 for
  sway. A joint repaint would replay unchanged work or alter motion.
  More importantly, src/player/depth/occlusion.js samples swayCanvas
  directly, including for a stationary pointer. Merging exposes petal
  alpha to that mask. A second full tree backing consumes the proposed
  62,660-pixel saving.
* Pond. src/rooms/pond/pond-host-surfaces.js inserts pondFlight, fallBody
  and fallFlow between pondSurface and fallCrest. The native flow uses
  independently translated CSS spans and a height-dependent clip. Moving
  either painter to the other end changes the overlap contract.
* Observatory. src/rooms/observatory/observatory-optics.js switches from
  the 152×120 halo to a cleared 304×240 glass context before using lighter.
  Drawing the chart directly would add against the halo. Repainting both
  at chart density also changes halo sampling.
* Kitchen. src/rooms/kitchen/bistro-surfaces.js derives local transforms
  from atlas origins and keeps separate rotating sources and stool depth
  sprites. No active sibling pair passed both the same-z and area tests.

### First migration if further work is justified

Start with tree depth decoupling only after measuring its cost. Extract
the branch transforms as a pure step-indexed command list. Replay the
same commands into a clipped tree-only mask for the existing small
pointer window, with integer source alignment and a filter guard. Compare
alpha against swayCanvas over all 108 steps before removing that dependency.
Keep the native path for editing, toggles, restoration and reduced motion.
Then preserve the last petal pose and branch step independently, invalidate
the union of their old/new damage, and replay in DOM order once per frame
without advancing either clock. Require same-pose pixels, mask parity,
stationary and moving pointer crossings, and lower measured work including
mask reconstruction. At most one direct promotion is at stake here.
No group currently justifies a runtime change or a candidate A/B claim.
