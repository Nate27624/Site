# Personal Realm render-pipeline audit — December 26

## Executive finding

The site behaves like a small game engine, but its visible presentation is
still built from a large collection of independently composited browser
layers. The largest costs are not simply long JS files or a slow waterfall.
The critical paths are canvas resource production, compositing, and
synchronous pixel readback. Reducing ordinary JS work helps, but does not
remove those costs.

This audit is of the exact live build **7a362467cfc5** at commit
`437766acb6b438876588564189b5f07975892765`. The user's actual Windows
Chrome trace (provided earlier) measured a 1536×791 CSS viewport at DPR 2.5,
roughly 7.59 million physical pixels, 28.93 idle FPS and 22.13 moving FPS.
The cached first scene took about 1.5 seconds; kitchen presentation continued
until about 5.8 seconds. The Mac felt smooth. The new measurements below
are deliberately synthetic Chromium 152 diagnostics, not measurements on
the user's Intel GPU and not evidence that the live issue is solved.

## Findings ranked by importance

### 1. Too many visible presentation surfaces

**Code:** `src/engine/render/scene-surfaces.js`, `src/engine/animation/room-frame-loop.js`,
`src/rooms/kitchen/kitchen-sprites.js`, and `src/engine/render/paint-room-visual.js`.

Each registered visual receives an independent canvas and DOM presentation.
After kitchen settlement, a high-DPI software-compositor inspection found
146 visible canvases and 46 visible images. Their canvas backing stores total
about 3.86 million logical pixels; their summed CSS areas at DPR 2.5 cover
about 13.25 million physical-pixel equivalents (overlapping areas counted
separately, not a resident-memory measure).

In an instrumented eight-second high-DPI trusted-movement sample:

- 231 trusted mouse events delivered, observed 28.6 FPS, p95 66.6 ms.
- Renderer main-thread animation callbacks: about 0.89 s inclusive.
- LayerTreeHost::DoUpdateLayers: about 3.78 s inclusive.
- Compositor SoftwareRenderer::DoDrawQuad: about 6.99 s inclusive across
  70,236 calls, on the separate compositor thread.
- The largest authored-room painting totals were the whole waterfall
  140 ms, TV 51 ms, and orrery 44 ms across the window.

These trace events are nested and threads overlap; they must not be added
together. This directly locates sustained pressure in browser presentation
rather than blaming one decorative animation. A matching 1× diagnostic
was 29.6 FPS/p95 50 ms, so high DPI alone does not explain the entire issue.

### 2. Synchronous depth-mask readback blocks GPU work

**Code:** `src/player/depth/occlusion.js` — drawObjectDepth / applyDepth.

Every needed dynamic mask paints the current sprite into a detached
96×112 stencil then reads the alpha with getImageData. The stencil is already
CPU-friendly, but its inputs can be GPU-backed canvas sources. That
readback can synchronize unrelated queued GPU work.

In an accelerated ANGLE/SwiftShader emulator (NOT the user's Intel GPU),
the diagnostic movement trace had 66 trusted events in 10.48 s, 6.2 FPS,
2.65 s sampled inside getImageData, and 5.86 s inclusive in canvas resource
finalization/rate limiting. Mean measured player-depth work was 95.7 ms
versus 0.27 ms in the software-compositor high-DPI diagnostic. The source
attribution identified the retained lounge-book canvas, animated server
rack and coffee-table image feeding the stencil. A separate instrumented
run spent 17.1 ms total across 80 stencil reads in software, versus
10.19 s across nine reads in the pathological GPU emulator.

The existing stationary-mask and rail invalidation work reduces redundant
reads, and geometry culling trials reduce lookups, but a moving cursor can
still encounter this synchronous GPU barrier. This is a high-priority
target: keep source alpha/sketch data in a suitable CPU-side cache or
independent occlusion representation; preserve actual moving silhouettes.

### 3. Startup does pixel manipulation during first paint

**Code:** `src/engine/render/layered-editor.js` (extractChart, isolateCanopy,
trimVine, prepared addition), `src/engine/render/rail-material.js`,
`src/rooms/kitchen/bistro-masonry-art.js`, and related art preparation.

The actual first-ready pipeline decodes texture assets, crops transformed
art, allocates canvas sources, redraws rooms, and performs color/alpha
readbacks. In the software warm-start trace, house ready at 111 ms, kitchen
rig at 351 ms, furniture at 411 ms, kitchen at 626 ms and scene at 1224 ms;
the longest tasks were 110 and 102 ms.

In the accelerated software-GPU emulator, cached scene readiness was
5601 ms; 16 getImageData calls consumed 4.79 s inclusive. A separate
readback-attribution run identified the 114×54 projector chart extraction
(2.35 s wait), 124×91 garden-trail crop (0.71 s), 101×71 vine crop (0.47 s),
46×8 rail grain sample (0.32 s), and console-foot cleanup (0.23 s). These
small raster reads were waiting on queued work, not intrinsically huge
pixel loops. The emulator's pathological stalls cannot be extrapolated to
the user's Windows hardware, but the synchronous dependencies are real.

Move deterministic source preparation out of interactive startup where
exact pixels can be baked; use narrowly scoped CPU scratch where verified.
The prepared owner index is another candidate, but the 900×730 owner PNG
already requests CPU-friendly readback and was only 3.7 ms in this
instrumented GPU run. It is not the biggest observed bottleneck.

### 4. CPU-side input and scheduling overhead is secondary but real

**Code:** `src/player/depth/scene-contacts.js`, `src/engine/scene/contact-query.js`,
`src/player/depth/shadows.js`, `src/player/depth/foreground-rail.js`, and
the frame loop.

The controller previously made a full contact snapshot, object lookup and
source attribute scan on every mouse placement. The scoped contact and
off-stencil culling experiment (not live) reduced measured layered DOM ID
lookups from 10,454 to 3,290 over 120 placements, and image-source attribute
reads from 1,440 to 263. Fixed poses, rail layout/visibility and 252
effect/pose frames matched exactly. The CPU-limited cold/warm comparison
has some mixed timings; continue exact benchmark gates before promoting it.
This materially reduces unnecessary work, but it is not a substitute for
fixing resource synchronization and surface composition.

## Remediation order

1. Remove readback synchronization from ordinary moving-pointer depth.
   Start with the two actual sampled canvas sources (static lounge novels
   and dynamic server rack). Test targeted context backing and/or retained
   source-alpha representations independently, with exact mask and source
   pixels at multiple densities. No blanket OS-specific fallback.
2. Move deterministic first-paint readback work out of the urgent frame
   path, using native-art provenance and verified caches or narrow CPU
   scratch. Keep the original startup fallback and test warm as well as cold.
3. Redesign presentation around a small number of coherent world/depth
   bands, with explicit dirty regions and separate hit-test/occlusion
   sources. Do not flatten arbitrary DOM layers or copy every canvas every
   frame; previous broad batching trials proved this can make things worse.
   Preserve all animation, depth, registration, room interactions and art.
4. Continue safe CPU geometry culling and modularization, then verify the
   complete candidate against normal movement, startup, and the regression
   suite. Do not call a synthetic run a physical Windows fix.

We should not disable visual features simply to make a benchmark look
better. The shared build remains the priority. All raw diagnostic results
are preserved separately; the trace itself introduces overhead.
