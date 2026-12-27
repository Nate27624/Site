# Native-quality baseline: startup and compositor evidence

**Do not deploy this startup experiment as the default.** The user's
Mac rejected the low-resolution shared-world beta and confirmed the
native-detail version looks much better. The repaired beta uses the
established native render profile, exact revision `ef6faca7a12d`.
It has not been changed to the experiment below.

## Native progressive startup

Exact staged experiment `910659b3e0e6`: the same native renderer,
source artwork and detail/light profile, with an explicit
`prime=native-progressive` option for lazy context creation, bounded
first paints and reveal-on-paint. No global resolution change.

Linux software Chromium 156, high-DPR 1536×791 CSS/DPR2.5, two
alternating matched cold/warm pairs. All eight visits passed six
trusted interaction checks, no claim of physical Windows performance.

| Native mode/cache | Ready ms | Moving FPS | Idle FPS | Idle p95 ms | Overlap FPS |
|---|---:|---:|---:|---:|---:|
| ordinary cold | 1521.3 | 35.30 | 35.94 | 49.07 | 30.34 |
| ordinary warm | 976.0 | 34.44 | 41.07 | 38.97 | 33.23 |
| progressive cold | 1522.2 | 34.68 | 41.14 | 40.23 | 30.36 |
| progressive warm | 1289.2 | 35.61 | 35.53 | 49.30 | 31.18 |

[Hosted Windows Chrome test](https://github.com/Nate27624/Site/actions/runs/52039944352)
(two pairs, same artwork) also regressed readiness: cold 1231→1537ms,
warm 975→1337ms; movement was ~43 FPS in each condition, idle ~44–46.
All eight visits passed interaction checks; neither route passed the
strict presentation gate. Hosted macOS WebKit callback averages were
8.9–12.8 moving and 11.4–14.7 idle, markedly unlike the actual user's
Mac in-app browser's native-detail settled callback rate of 60.
Do not generalize from that hosted renderer to the physical Mac.
Leave progressive startup explicit and unselected.

## Art preservation check, no full-world raster

Four same-build reduced-motion captures at actual/native detail and light:

| Viewport/profile | Mean RGB absolute delta /255 | Fraction of pixels with max channel delta >10 |
|---|---:|---:|
| 1280×720 detail | .04070 | .1413% |
| 709×775 DPR2 detail (reported Mac in-app dimensions) | .00967 | .0373% |
| 1536×791 DPR2.5 light | .00632 | .0094% |
| 390×844 DPR3 light | .00256 | .0052% |

Source size, depth and fixed geometry matched; the strict complete list
comparison reported four moving CSS transforms (three wisteria and
clock pendulum), with fractional bounds differences, not a static asset
rescale or removed item. Keep the exact comparator failure visible
rather than calling it a clean match. The screenshots meet the measured
visual thresholds; future visual fixture can freeze those CSS animations
at the same instant to compare exact geometry.

## Native compositor priority

The native Chrome trace on the slow Linux high-DPR viewport recorded
inclusive Commit ~4,285–4,496ms during ten seconds of pointer motion,
compared with FunctionCall ~1,160–1,226ms. Idle five seconds Commit
~2,139–2,297ms vs FunctionCall ~434–448ms. Nested durations overlap;
this is a bottleneck clue, not an additive CPU budget. Priming alone
doesn't address this steady-state cost.

The actual read-only source inventory with native artwork estimates
strict immutable grouping at 21 sources: only four surfaces could be
removed (126→122 detail, 127→123 light) under the existing conservative
partial-order and bounded-envelope planner. A normal-motion sample
finds 39 quiet retained candidates at detail (upper-bound 126→113) and
53 at light (upper-bound 127→101). A quiet source can repaint on
click, resize, visibility change or artist editing; this is emphatically
not proof that these groups are safe or a predicted FPS gain.
Hot authored draws were water, TV, observatory rail, orrery, and other
small ambient effects, but their total script draw time is modest
relative to native compositor Commit.

Investigate a few bounded static/coherent presentation groups at their
original texture resolution and ownership, retaining original masks
and hit targets. Compose static pixels once, not a whole scene every
frame; prove no intervening dynamic occlusion, exact art, and native
fallback on changes. If the reduction is too small or output looks
different, stop. No whole-world low-resolution canvas; no blanket
software backing; no new live deployment until real-quality validation.
