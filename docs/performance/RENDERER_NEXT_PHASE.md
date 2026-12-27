> Historical planning record, not the current release gate. The earlier low-resolution full-scene result was rejected by the user on actual Mac hardware; it is not the selected renderer. See [current selected renderer and evidence](SELECTED_RENDERER.md) and [current sprint plan](NEXT_SPRINT_PLAN.md).

# Renderer consolidation: next performance phase

**Outcome:** the whole house should feel responsive on the reported
Windows Chrome laptop even at its high-DPI viewport. The shared codebase
must leave ample frame-time headroom rather than only reaching 60 FPS
when moving under a narrow benchmark. A small loss in image resolution
is acceptable; losing interactions, authored motion, scene continuity
or the native fallback is not.

## Current evidence and remaining bottlenecks

- The previous live renderer averaged roughly 26 moving FPS in a
  matching Chromium software viewport; the full-scene compositor
  repeatedly achieves about 58–60 after loading. The physical Windows
  laptop has not yet verified that improvement.
- The world now publishes one low-resolution canvas, while pointer and
  necessary foreground layers stay responsive. However, startup still
  initially creates and presents many authored source surfaces.
- A cold-start trace identified two especially long compositor commits
  (roughly 115 and 127 ms inside 129 and 176 ms main-thread tasks).
  Shortening individual JavaScript functions alone will not remove
  those stalls.
- Stationary ambient animation and some active reactions can still
  miss frames. A dirty-tile prototype was worse in software Chromium;
  do not deploy it merely because it draws fewer pixels on paper.

## Work sequence

| Stage | Implementation | Acceptance gate |
| --- | --- | --- |
| 1. Early shared presentation | Compose the initial available art on the **same** world canvas while authoring sources initialize, rather than briefly asking the browser to render every independent layer. Preserve a safe native loading/failure fallback. | Paired cold and warm start; fewer >50 ms and >100 ms frame gaps; no empty scene, missing assets, or pointer disappearance. |
| 2. Prepare static source art | Bake demonstrably static authored artwork into a versioned, provenance-checked atlas or pack. Initialize fixed pixels from it and leave only truly dynamic art to room painters. Keep layout/editor coordinates independent of art encoding. | Pixel comparison against the authored source, meaningful reduction in startup paint/initialization work, exact stale-cache fallback, no required binary approval bypass. |
| 3. Stabilize world publication | Keep one ordered source graph, retain contiguous static runs, signal source revisions explicitly, and cap idle publication work. Test actual benefit of each optimization; never introduce a second independent room renderer merely to claim better performance. | At least 95% of steady test frame gaps ≤20 ms; improved idle tails and sustained input; reject changes that regress the verified moving result. |
| 4. Make interactions urgent, not the whole world | Hand movement and object reactions get priority. Unrelated decorative work waits briefly. Consolidate high-DPI UI effects such as the Daily Dive droplets into small shared-frame surfaces; preserve timing and visual character. | Real-input routes for drink, cat, chair swivel, pond feeding, Wii, menu open/interrupt, and departure. No fallback during normal interactions, no broken motion, and no increased frame tails. |
| 5. Verify and release | Compare the exact staged bundle, execute native and preview smoke tests, visual close-ups, varied viewport ratios, cold/warm runs, and a Windows test from the ordinary preview URL. | Zero runtime errors or missing assets, complete interaction suite, no startup freeze attributable to excessive layer creation. The user's actual qualitative Windows feedback is the final acceptance. |

## Measurement contract

- Match the existing report (1536×791 CSS pixels, DPR 2.5) for synthetic
  Chromium tests. Real input events must be browser-delivered, not
  synthetic calls masquerading as physical movement.
- Report **startup readiness**, **idle**, **moving**, **first quiet
  second**, **active clicks**, and **menu transition** separately.
- Compare p50, p95, worst frame gap, missed frame counts, visible
  canvas count and source backing memory. Report variance over multiple
  cold/warm runs, not just a best case.
- There should be no repeat profiling burden on the user. Synthetic
  results are always labeled; do not imply that they prove performance
  on the laptop. A short real Windows experience test is sufficient to
  identify whether the change is worth keeping as the default.

## Release policy

The default homepage remains independent of the experimental test
route until the owner requests a deployment and the regression gates
pass. Save tested candidates on a branch, preserve recoverable rollback
points, and build continuously from the last verified candidate rather
than discarding useful work. Do not deploy a variant that appears
faster by hiding core functionality or abandoning the authored art.
