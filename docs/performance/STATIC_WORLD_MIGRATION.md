# Static world migration

## Goal
The workload should scale with moving pixels, not the count of furniture
pieces. One shared codebase on Windows, Mac, and smaller screens. Preserve
the exact authored visual style and room interactions. The physical Windows
Chrome laptop remains the final 60 FPS acceptance device; hosted Windows is
a reproducible stress case.

## Current proof and boundary
The workshop has one immutable 15-body lossless image, one transparent
moving presentation, eight effect-only authored sources and two fully
moving sources. Original source geometry, clicks and depth are preserved
via lazy source alpha. Fixed foreground correction uses source-atop on an
isolated moving scratch, and the immutable base is never redrawn. This
first runtime is deliberately gated after terminal native fallback; it
does not replace the live preview or fix initial load by itself.

The earlier one-canvas runtime redrew static plates and reduced compositor
quad count, but Windows callback latency did not meaningfully improve.
Do not make that architecture the foundation. A truly static background
must not be in the animation paint loop.

## Ordered migration, with stop gates
1. **Prove steady-state on the actual runtime.** Paired same-artifact native
   comparison on two DPI shapes, trusted inputs, compositor costs, source
   latency, and cold/warm first pointer readiness. Keep strict visual and
   interaction checks. Hold any regression rather than pile more rooms
   onto it.
2. **Reusable authored splits and ordered regions.** Split object bodies in
   their own room modules; common registration carries body/effect metadata
   through art transforms. Map actual painter order and UI boundaries.
   For example the study has moving lanterns, steam, books, vault and
   monitor glow; static furniture, desk, rug and frames must not animate.
   Do not assume room ownership is a valid z-order interval. Inspect
   interleaving across room boundaries and either bake the fixed
   outsiders too or use distinct depth plates.
3. **Single shared presentation coordinator.** A room contributes base
   images, optional fixed foreground correction crops, and transparent
   effects. One frame dispatcher consumes all source paint events and
   one finalizer schedules all dirty effects. No per-room native animation
   clocks. The pointer and menus remain independent responsive UI.
   A common fixed image may represent contiguous architectural regions;
   where dynamic overlap is complicated, source-atop preserves opacity
   and painter order without repainting the base.
4. **Move static ownership to startup.** The current pilot replaces room
   presentation only after existing sources and kitchen have settled.
   True startup improvement requires offline assets as first-class
   scene sources: preload a small base, reveal it as soon as registration
   is valid, mark its fixed visual records ready without generating the
   old individual canvases, retain original hit/depth geometry via offline
   body alpha, and start only moving parts. Existing native layout/editor
   remains a safe reconstruction path. Avoid double painting old room
   bodies then compositing replacements. A custom layout that invalidates
   static registration must restore the authored native path.
5. **Expand and reduce source count.** After one room demonstrates real
   progress, apply the same author/asset contract to study, library, lounge,
   observatory, and greenhouse. Larger structures, floors, rails, static
   furnishings and fixed parts of animated items all belong in the base.
   Treat GPU-accelerated Macs and native fallback PCs as the same product:
   adaptive presentation budgets, not separate websites.
6. **Release qualification.** Actual cross-platform ordinary interactions,
   portrait/wide/zoom/DPR changes, reduced motion, hit/depth, focusability,
   no visible grain or seam. Compare startup *and* steady-state on the
   physical Windows laptop in ordinary use, without asking for another
   deep profiling session. No replacement of the pinned good preview
   until the user asks and the result passes.

## Measurements that matter
Frame callback p95 and first responsive pointer time, event-to-source
latency, fixed body art decoded/painted once, number of real compositor
quads and swaps, dynamic source/dirty pixel area, JS self draw time,
memory/bytes, and visual crop fidelity. A smaller layer count alone
does not establish a speedup. A hosted callback percentile is not
physical display FPS.
