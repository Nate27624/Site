# Dirty-band presentation proof

This is an isolated experiment, not a new renderer or a production option.
The live native presentation remains the reference implementation and fallback.

The December 26 renderer audit found that browser composition of independent
display surfaces and synchronized pixel reads dominate the current synthetic
traces. Previous broad batching changed texture sampling or increased paint
damage. This proof starts with a narrower, independently testable
correctness boundary: retention of unchanged pixels in a coherent display
band, while preserving the original source surfaces for hit/depth queries.

## Invariants

- Every band has an explicit integer device-pixel extent. A source adapter
  supplies transformed bounds rounded outward, with conservative sampling and
  filter margins, and an exact transform/opacity/sampling revision. A CSS
  bounding box alone is insufficient.
- A band owns only contiguous source-over draws in canonical back-to-front
  order. Do not place a source over or under an intervening native layer.
  Unsupported blending, stacking contexts, CSS animation, unbounded filter
  footprints, native controls, or editing operations stay in the native path
  until their presentation is explicitly modeled.
- A source's raster/content revision is distinct from its display transform
  and its alpha hit/depth representation. Retain actual source alpha when
  stable; never sample the flattened band to infer ownership.
- An input snapshot is complete and ordered. New, removed, revealed, hidden,
  modified or relocated sources invalidate old and new covered pixels;
  z-order inversions invalidate overlapping footprints. Unchanged sources
  inside the resulting regions are replayed in the same order as a full draw.
- Damage rectangles are disjoint and clipped. Never blend overlapping
  translucent rectangles twice. Adjacent exact strips may coalesce; do not
  inflate a diagonal movement into a full bounding box. A complexity or
  damage-area limit takes the full redraw path.
- A plan is not committed until the target has really been updated. A failed
  draw, target replacement, context restore or stage size change invalidates
  the retained state. This prevents a stale plan from being published.
- No authored cadence or actual input interaction changes as a consequence of
  grouping. Source paints may be prepared as before; presentation consumes
  only new revisions. A native fallback must keep all source rasters and
  interaction ownership intact.

## Run the proof

`node labs/render-bands/damage-plan.test.mjs`

The independent small premultiplied integer raster oracle compares 2,500
randomized incremental compositions to full redraws, including changes to
visibility, source order, geometry, source revision and transform state.
The exact mean damage coverage in this synthetic fixture is not a predicted
site workload.

`python labs/render-bands/verify-canvas.py`

The Canvas2D oracle then checks fractional transforms, antialiased
textures and overlapping translucent draws using the actual browser backend.
It reports every changed pixel/channel against complete redraws rather than
silently accepting approximate matches. Run with both software composition
and GPU-backed rasterization; an accelerated software-GPU implementation is
a diagnostic, not a physical Windows GPU.

## Integration gates

1. Classify actual presentable source/stacking records, including host
   children, per-element CSS transforms, clipping, opacity, and filters.
   Inventory native barriers and device-pixel area first.
2. Use a small coherent room subset with meaningful surface reduction, not
   unrelated sprites combined merely because their z-indices are close.
   Compute damage from registered source paint/geometry revisions; do not
   poll every DOM node on each animation frame.
3. Compare complete, matched-time source and screen output to the exact native
   renderer. Verify old/new damage on every animation, hide/reveal, solo room,
   layout edit, resize, reduced motion, context restore, pointer depth, seat
   and interaction state. Retain native hit-test/occlusion ownership.
4. Measure actual browser startup, composited surface count, damage pixels,
   frame gap distribution and trusted pointer input after kitchen settlement.
   Alternate cold/warm pairs across both backends; reject a broad flatten
   when it trades surface count for materially higher repaint/upload work.
5. Expand only a validated room/band. Keep a single cross-platform codebase
   and device-neutral workload policies; do not default to a separate
   Windows renderer. The existing site must remain usable during migration.

The proof deliberately does not change runtime code, the deployed revision,
artwork, UI or the user's established visual behavior.

### Current experimental result

The pure 2,500-frame oracle is exact. The actual browser clip-replay oracle
is not universally exact: a 150-frame software Canvas2D run reported 149
frames with some changed channels, including differences inside the correctly
identified damage region; GPU-backed 75-frame runs matched exactly. Merely
inflating dirty bounds will not solve clip-dependent sampling in the software
path. A separate integral preprojection trial retained exact pixels compared
to a full preprojected redraw in 120 software and 60 GPU frames, but the
projected full composition differed from the direct native rendering. That
is not sufficient to ship the preprojection path. The clip-free scratch
prototype in the oracle replays each intersecting source once in native
coordinates, then copies only the integer dirty rectangles. This matched
full Canvas2D redraw in all 150 software and 75 accelerated-emulator frames
for each of two backing policies (450 exact frames). The fixture used 295
replay draws instead of 1,267 full draws in the software test and 171
instead of 693 in the accelerated test. Retained damage averaged 4.78% and
6.94%, respectively. The actual site will have different bounds and work. These are small synthetic browser fixtures,
not measurements of Personal Realm or its physical Windows laptop.

### Ordering independent of DOM stacking

`node labs/render-bands/band-plan.test.mjs`

An immutable source can cross a native z anchor only if their conservative
painted bounds do not intersect. Overlapping immutable sources keep their
relative order. Unknown filter/blend/host groups become native barriers.
The prototype assigns each strictly immutable source a legal native slot,
groups intersecting sources into local components, and merges disconnected
components only when the resulting backing envelope is bounded. It does not
equate "idle retained" with "immutable": a source such as a book, rack,
shelf or cabinet may repaint on click even when its idle cadence stops.

The independent oracle flattened the planned order for 2,000 randomized
raster scenes; all matched the original complete order exactly, with
50,000 source records versus 38,363 planned surfaces. This establishes the
partial-order constraint, not the intermediate premultiplication or actual
CSS sampling equivalence. Run the actual scene inventory and composition
gate before materializing a band. Use authored source/alpha identity rather
than the band raster for interaction, resize, hidden-state and editor
fallback.
