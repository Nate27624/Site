> Historical planning record, not the current release gate. The earlier low-resolution full-scene result was rejected by the user on actual Mac hardware; it is not the selected renderer. See [current selected renderer and evidence](SELECTED_RENDERER.md) and [current sprint plan](NEXT_SPRINT_PLAN.md).

# Rendering and repository simplification: next gates

The first refactor separated room, player, engine and UI modules, but it left the
old browser-layer presentation model largely intact. On actual Windows Chrome,
the first shared test with GPU grouping, coalesced pointer input and prepared
masonry showed no noticeable improvement in either startup or sustained motion.
The Mac experience remains smooth. We will not call a synthetic Chromium result
a physical Windows success, and will not promote unproven options to default.

## 1. Establish one authoritative scene model

- Keep an authored visual ID, room ownership, art-space bounds and depth order
  independent of the surface that presents it. Validate missing, cyclic and
  duplicate layer constraints; do not scatter z-index constants through a room.
- A hosted visualization must use an explicit host relationship rather than an
  unrelated second layout (e.g. the pond's water, crest and spillway).
- Room code supplies draw functions, state and interaction policy. The clock,
  frame budget, presentation, registration and hit routing are engine services.
  The tested scene root is now about 400 lines down from 604; continue separating
  coherent responsibilities in the larger kitchen, pond and player controllers.
- Preserve accessible controls and exact interactive source silhouettes while
  presentation is replaced. Keep diagnostics and rejected experiments behind
  explicit flags until their evidence is recorded; prune dead experimental paths
  from the release candidate rather than accumulating alternate defaults.

## 2. Startup is a separate budget

Synthetic 1536 × 791, DPR 2.5 inspection found first water paint as high as
116 ms and crown paint about 40 ms. The waterfall was allocating 4,800 rows
from a hidden percentage height; corrected first-paint geometry now matches
the final viewport depth. See the measured results before adding another cache. After startup, authored JS drawing sampled
only tens of milliseconds across ten seconds; individual JS draw time does not
explain the full frame gap. These timings are diagnostic, not hardware proof.

- Measure first input response, first usable scene, largest frame gap and warm
  startup. Never substitute download completion for interactivity.
- Avoid synchronous GPU canvas readbacks and PNG encoding during first paint.
  Pre-bake deterministic source pixels only when exact; use provenance and
  native fallback for missing or changed art. A prepared ribbon texture trial produced mixed overall and per-source
  timings. Its reproducible evidence was saved and the optional assets/mode
  retired from the candidate; the deterministic texture painter remains separate.
- Evaluate the largest static startup sources independently. Keep viewport-
  dependent artwork (particularly the crown seam) native unless exact pixels
  can be validated across aspect ratios.

## 3. Reduce real display work per frame

The previous device-pixel GPU grouping covered only a minority of the visible
surfaces and did not improve the reported Windows experience. The next approach
reduces presentation surfaces at authored pixel scale, with retained static
runs and a bounded dirty region for moving content. The independent original
sources stay available for hits and depth; switching to a presentation plane
must not alter the world model or introduce arbitrary clipping.

- Start with a well-bounded room (bistro), then expand only after it passes the
  pixel/close-up, interaction, edit/fallback and matched frame-time gates.
- Track source paint, compositing work, surface area and frame pacing separately.
- Select an eventual renderer by measured workload/capability, not by creating
  two operating-system-specific projects. The opt-in physical-pixel budget is a
  hypothesis until it survives hardware validation.

## Acceptance gates

- Explicitly preserve original textures, perspectives, dynamic motion, depth,
  click/touch/keyboard targets, reduced motion and fullscreen compositions.
- Compare exact staged artifact with matched cold/warm and idle/movement tests,
  including p95 and worst frame gaps. Repeat rather than relying on one sample.
- Inspect same-scale closeups; even a pipeline that renders faster must not
  regress visual quality. Aesthetic changes stay isolated from renderer work.
- If there is a meaningful measured candidate, share a single same-site test
  route and ask for ordinary usage feedback only. No separate Windows build or
  repeated profiling request. A release is live only after verifying Pages and
  the served revision.

## Concrete next refactor seam: the bistro

The kitchen bistro has been reduced from 712 to 452 lines, with an independent source-surface
registry (canvas allocation, atlas-space bounds, pivot, ordered paint/animation
registration), static hearth art and kitchen stools with their state/contact
geometry in room-owned modules. The next seam is a pure detached masonry painter. Keep the masonry
paint and source-retirement rules explicit with provenance covering all pixel-
affecting dependencies. Re-bake and compare asset hashes after structural edits;
never silently bless a stale prepared cache. The flat logical-pixel presenter
should consume ordered source records, not infer ownership from arbitrary DOM
nodes. A shared renderer needs this boundary before it can consolidate more
rooms in a single presentation backend.

## Longer-term presentation target

A single logical-resolution world presentation is the direction, rather than
many high-DPI browser layer surfaces re-composited during pointer updates.
Migrate one bounded depth band at a time. The world surface should consume
ordered source records with declared transforms and source-pixel bounds;
retain independent source pixels or alpha masks for hit testing and occlusion.
Keep the cursor, deliberate foreground interaction planes, accessible controls
and water/menu DOM effects independent until equivalent rendering is verified.
Do not flatten a scene through arbitrary z-index changes: preserve receiver
shadows, cat foreground, chair arms, stairs and rails explicitly. The current
mixed broad-batching results show that copying more source canvases is not a
substitute for reducing total work. Use actual damage/paint counters and
visual regression checks to decide whether a new backend is worthwhile.
