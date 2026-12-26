# Shared frame and coherent presentation pilot

The portfolio's ordinary native renderer remains the reference. The goal
is one scene pipeline with independent object behavior, not an independent
browser display surface and callback for every object. The pilot is
explicitly opt-in, uses the same art and scene on all devices, and is not
a separate Windows product.

## Current integration

- `?batch=shared-frame`: one animation-frame dispatch boundary for the
  authored room, kitchen, pond, player interactions and Daily Dive guide.
  Seventeen callback-owning files use the same dispatcher. Owners retain
  their existing motion clocks, priorities, deadlines and animation
  cadence. Diagnostic FPS/device measurements remain on native RAF so
  measurement is not coupled to the optimization.
- `?batch=shared-bands`: use that frame boundary plus five coherent
  retained presentation stacks. The stacks share the exact same authored
  placement and backing grid: console bay/Wii/SNES; lectern/journal;
  greenhouse reading table/lantern; crystal cabinet/drawers; mailbox
  post/garden/body/door/flag/letter. Sixteen independent displayed source
  canvases become five. A changed stack publishes once after its authored
  source paint pass. The original source canvases remain readable for
  hit testing, alpha depth, editor registration and interaction state.
- The group planner refuses different placement/backing/transform,
  unknown opacity/filter/blend/animation semantics or intervening
  overlapping native layers. It restores originals immediately for
  layer visibility, layout editing and context failure.
- No binary artwork was changed. The native masonry PNG and packed
  kitchen display cache were rebuilt and compared byte for byte; only
  source-provenance JSON changed for the scheduler import.

## Actual staged visual and lifecycle proof

Build `decc76c70347`. Two viewports, two Chromium backends, reduced-motion
still frames and authored mailbox/journal motion. The software/GPU here
means software composition and accelerated software-GPU emulation,
respectively; neither is Nate's physical Windows laptop.

| Backend and CSS viewport | Worst mean channel difference, still / motion crop (of 255) | Worst crop pixels with channel delta >10, still / motion |
|---|---:|---:|
| Software, 1536×791 DPR2.5 | 0.344 / 0.116 | 1.471% / 0% |
| Software, 1344×756 DPR1 | 0.189 / 0.031 | 0.210% / 0% |
| GPU emulator, 1536×791 DPR2.5 | 0.309 / 0.040 | 1.186% / 0% |
| GPU emulator, 1344×756 DPR1 | 0.177 / 0.037 | 0.230% / 0% |

All five stacks activated in each fixture, actual visible canvas count
173 → 162 (with the explicit canvas kitchen diagnostic), and
layout editor, individual member hide/reveal, and simulated coherent
target context failure restored native source presentation as intended.
Matched close-ups preserve original cabinet, journal, reading table,
console, and mailbox artwork. The user explicitly accepts small pixel
differences if the scene still looks substantially the same; the goal
remains preserving visible behavior and style, not silently lowering
quality to make a benchmark faster.

During matched virtual-time motion in these fixtures 267–285 authored
callbacks were delivered through 69–74 native dispatch ticks, about
3.85 callbacks per native shared frame. This counts scheduling
consolidation, not a 3.85× speedup: owners still execute their authored
logic. A clean frame pacing comparison is needed before defaulting to
this path. Neither this pilot nor the ordinary candidate was deployed
to the live site by this work.

## Next migration: dirty coherent world bands

The existing group pilot avoids the mismatch introduced by reprojecting
unrelated CSS rectangles. For larger bands use the independent
partial-order and clip-free dirty-region scratch planner (the lab is on
the cycle candidate branch), with conservative device-pixel bounds and
native stacking barriers. The clip-free scratch fixture matched full
Canvas2D redraws in all 450 browser proof frames. The next actual target
is a bounded coherent workshop or lounge world band with animated
source records and a small dirty footprint, not a broad flattening
of the entire DOM or a second OS-specific renderer.

1. Establish one canonical source record for projection, draw revision,
   alpha revision, hit ownership and native barriers.
2. Use one shared frame dispatcher and a single global budget for
   authored update work; separate input/active transitions from ambient
   paint deadlines without changing animation time.
3. Trial one bounded world band: replay only intersecting sources in
   back-to-front order without transform-dependent clipping, and copy
   the disjoint dirty rectangles to its retained target. Keep moving
   player and foreground rail/mask ownership explicit.
4. Compare matched closeups, animation envelopes, resize, hidden and
   editing modes, hit/depth, and context-restore behavior; measure actual
   surface count, dirty area, browser readback, startup and frame tails.
   Stop expanding if the extra raster copies or backing allocation
   offset the reduced browser presentation overhead. Keep one renderer
   codebase and the normal path safe.
