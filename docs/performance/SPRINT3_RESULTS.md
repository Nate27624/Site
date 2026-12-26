# Sprint 3: source lifetime and stationary player rendering

Changes here are in the engineering candidate, not a deployed Windows fix.
All timings below are from Linux headless Chromium at a Windows-shaped
1536 × 791 CSS viewport and DPR 2.5. They do not establish the frame rate
on a physical Windows laptop.

## Completed engineering changes

- Canonical furniture source dimensions, prepared eligibility and fallback
  generation strategy are shared by runtime and cache provenance. The
  five prepared PNGs retained their exact bytes. All 14 registered
  furniture source rasters and whole fixed-frame screenshots matched
  across compact, detail and malformed prepared-image fallback fixtures.
- Benchmark tooling now accepts an explicit CPU slowdown and separates
  trusted CDP mouse input from synthetic DOM dispatch. It records actual
  delivered events, issued calls, maximum/p95 frame gaps, long tasks and
  cumulative readiness-check observations. The parked-pointer protocol
  records a visible settled player and its shadow receiver. Comparing
  reports requires the same protocol and artifact identity.

## Trial decisions

| Trial | Exact source or geometry evidence | Decision |
| --- | --- | --- |
| Shared concept image | Three image instances to one; two decode calls to one; identical source pixels and composition in three layouts | Not retained: warm startup and CPU-limited movement results mixed. |
| Direct furniture element decode | Normally exact 14 source rasters | Rejected: invalid-dimension prepared chair briefly reached a permanent texture consumer. The regression now checks the modeled chair as well as its registered image. |
| Guarded redundant player DOM writes | 2,814 to 1,685 observed mutations in each of two 120-placement fixtures; exact depth/rail geometry | Rejected: two settled CPU-limited warm pairs worsened movement p95 66.8 to 83.3 ms and long tasks 19 to 44. |

## Retaining an unchanged floor shadow

When an animated foreground source requests a new depth pass, the
stationary player's floor shadow is independent of that source. If
its coordinates, projection distance, edge attenuation and receiver
are unchanged and there are no trail particles, the existing visible
shadow backing is already the correct raster. Retain it rather than
clear the canvas and recreate the gradient. Hidden/revealed canvases,
context restoration, movement and every exhaust-containing frame still
use the native drawing path.

Three actual staged comparisons (1344 × 756 DPR 1 compact, 1536 × 791
DPR 2.5 compact, 1440 × 900 DPR 2 detail) matched 30 stationary and 62
movement/trail frames at each layout, including context restoration,
hide and reveal. The fixed-clock test includes 14–15 genuine particle
frames per layout. A separate natural one-second stationary sample at
each of 18 positions preserved the same foreground frame counts and
watched sources while reducing actual floor-effect clear calls from
171 to zero. No source animation cadence was reduced.

Two alternating cold/warm trusted-input pairs per artifact at each CPU rate:

| Metric | 1.5× CPU, baseline → retained (cold / warm) | Unthrottled, baseline → retained (cold / warm) |
| --- | --- | --- |
| Parked idle FPS | 26.35→25.45 / 27.30→28.95 | 33.80→38.45 / 34.45→33.75 |
| Parked idle p95 ms | 66.70→66.70 / 58.40→58.35 | 50.00→49.95 / 50.05→50.00 |
| Moving FPS | 20.90→21.45 / 20.10→21.15 | 27.55→31.75 / 30.15→30.15 |
| Moving p95 ms | 75.00→66.70 / 75.05→66.70 | 66.65→50.05 / 50.10→58.35 |
| Moving long tasks | 21.5→16 / 36.5→15.5 | 7.5→4 / 5→5.5 |

All input and frame-count gates passed. Round-to-round host timing
varies. The repeated tests and exact paint counts support avoiding
redundant stationary canvas work, not a claim of faster startup or a
uniform improvement in every movement percentile. Physical Windows
verification remains outstanding.

## Warm cache-only kitchen preparation (not retained)

An HTTP-cache-only probe reused the exact 35 prepared PNGs on a later visit.
The cold miss remained the ordinary editable atlas path: 131 acquired
extraction contexts, 128 part crops, then the normal low-priority
presentation pack fetch after first scene readiness. On a cache hit,
four initial extraction contexts sufficed: 35 decoded PNGs, one edited
ivy canvas, and 92 retired sources that could still be materialized on
demand. A real HTTP server confirmed zero pack requests on the warm
navigation and exactly one normal fetch of each pack file on the cold
navigation, after scene readiness. Missing and malformed cached packs
fell back atomically. Both paths preserved all 128 source rasters after
materialization and all sampled owner hits. Full native art rebake changed
only the atlas provenance JSON, not the prepared binary assets.

The restored host's two alternating cold/warm trusted-pointer pairs at a
1.5× CPU slowdown showed both cold cache misses and both warm hits:

| Median | Baseline / warm-cache trial |
| --- | --- |
| Cold scene-ready time | 2695 / 2411 ms |
| Warm scene-ready time | 2162 / 1827 ms |
| Warm kitchen presentation | 19641 / 912 ms |
| Settled warm moving FPS | 21.95 / 19.75 |
| Settled warm moving p95 | 66.7 / 75.0 ms |
| Settled warm moving long tasks | 19 / 35 |

A second candidate converted the one remaining runtime-edited ivy using
the original low-pressure post-ready encoding policy, so the completed
visible kitchen again had all 36 image-backed legacy pieces. Actual
staged tests verified presentation, exact source art, hit ownership, cache
miss/malformed fallback, editor materialization and refrigerator/stool
interaction. No additional warm pack transfer occurred.

In two fresh alternating pairs, the full visible warm kitchen mark was
approximately 0.92 s, completion with all 36 converted was 4.28 s rather
than the matching baseline's 19.34 s. Cold scene-ready improved from 3202
to 2534 ms, but warm scene-ready was 1820 versus 1998 ms. Warm moving FPS
was 21.85 versus 20.80, p95 66.7 versus 74.95 ms, and long tasks 12.5
versus 25. The host's absolute startup timings vary between trials, and
the two held candidates are not interchangeable.

Neither approach is shipped. Exact source-art retention and a noticeably
shorter kitchen presentation window are useful findings, but do not
justify a sustained frame-pacing regression on the comparison route.
The engineering candidate continues using ordinary idle presentation.

The revised settled warm route also matched the actual kitchen close-up
and all 36 visible source RGBA hashes and authored registration values.
At 1536 × 791 DPR 2.5 the source bounds and crop were byte-identical; at
1344 × 756 DPR 1 the maximum CSS-bound difference was 1/64 pixel and the
largest mean screenshot channel difference was 0.000036/255. No visible
art change was identified. This reinforces the decision to hold for
performance, not a source fidelity failure.

## Startup scratch allocation trial (not retained as a combined change)

Reused the two dome-crown scratch contexts and started the invisible
player effect canvas at 128 × 128, preserving the prior full-stage
logical first sizing calculation. Chromium's automatic repeated-readback
backing migration changed crown pixels in the accelerated software
emulator, so an explicit native readback choice was tested. The revised
trial matched six crown hide/reveal rasters and first-player shadow
pixels, layout and bounds exactly at all three tested densities in the
software compositor and accelerated SwiftShader emulation.

Six deliberate crown re-paints acquired one roof/cap context each rather
than six. An ordinary startup diagnostic, however, showed the existing
crown and light policy already painting once each at scene readiness
and still once after 3.5 seconds. The invisible effect surface did
reduce reported initial context acquisition area by 999,680 logical
pixels, not a claim of GPU-resident memory.

Three alternating startup-only cold/warm pairs per compositor:

| Scene-ready and frame-gap medians | Software baseline → trial (cold / warm) | SwiftShader baseline → trial (cold / warm) |
| --- | --- | --- |
| Complete scene (ms) | 1391→1307 / 1078→1185 | 11375→11056 / 4409→4868 |
| Worst startup frame gap (ms) | 167→200 / 167→200 | 2517→2750 / 1183→1250 |
| Early pointer response (ms) | 17.2→17.7 / 8.4→13.5 | 1086→27.9 / 287.4→11.1 |

The emulated GPU pointer probe improved, but warm total readiness and
worst gaps regressed in both synthetic environments. The combined
trial is held. Repeated crown-toggle allocation does not represent
ordinary startup work; any independent smaller effect backing trial
needs its own matched evidence. No physical Windows conclusion.

### Independent stationary object-mask and rail invalidation

Previously, one watched paint requested both foreground passes. The
registered object mask and rail window now retain their own stationary
pose and invalidate independently. Native/unregistered bistro motion
continues to sample live; visibility, input, alpha-plane completion,
layout changes, and restored contexts invalidate retained state.
There is no frame-cadence change.

On the combined candidate against the retained-floor baseline, 18
matched poses and five invalidation checks passed at each of two
densities. At 13 natural parked positions, 184→181 player frames
produced 109→64 stencil readbacks and 120→117 rail clears. The 29
retained-depth and 15 retained-rail comparisons against forced fresh
draws were exact with unchanged sampled source hashes and pose.
The independent retention regression, floor shadow, depth watch,
Daily Dive pointer, cat-right layering, and four-aspect-ratio viewport
checks passed.

Two alternating pairs per cache condition, trusted input, parked
visible cursor, settled kitchen, 1536×791 at DPR 2.5, synthetic
Chromium software compositor. Compared against the retained-floor build:

| Metric, baseline → combined | CPU 1.5× cold / warm | CPU 1× cold / warm |
| --- | --- | --- |
| Scene-ready (ms) | 2206→2196 / 2304→2163 | 1244→1192 / 1191→1187 |
| Worst startup gap (ms) | 375→325 / 350→283 | 200→192 / 200→200 |
| Parked FPS | 24.5→24.7 / 26.35→25.4 | 36.35→34.5 / 35.4→37.3 |
| Moving FPS | 19.65→20.6 / 21.0→20.25 | 33.55→31.45 / 29.1→33.35 |
| Moving p95 gap (ms) | 75.1→66.7 / 75.0→66.7 | 50.05→50.05 / 58.35→50.05 |
| Moving long tasks | 40.5→22.5 / 25.5→30 | 3→4.5 / 4.5→3.5 |

Accepted into the **candidate only** because the pixels, motion,
invalidation, and underlying work reduction are verified, and moving
tail latency improved in three of four conditions with no increase in
the fourth. Median FPS, especially cold unthrottled and warm slowed,
is mixed rather than universally faster. Do not infer physical Windows
performance or deploy solely on these results.

### Isolated invisible player-effect backing (held)

Tested only the 128×128 initial hidden effect canvas against the
combined independent-depth candidate. First visible effect pixels,
dimensions, registration, and shadow state matched exactly in three
layouts in both software and accelerated SwiftShader. The retained
floor-shadow/exhaust regression also passed. The requested initial
context area falls by 999,680 logical pixels, not measured GPU
residency.

Three alternating cold/warm startup pairs per compositor:

| Metric, baseline → trial (cold / warm) | Software | Accelerated SwiftShader |
| --- | --- | --- |
| Scene-ready (ms) | 1064→1078 / 945→972 | 8904→9744 / 3410→3332 |
| Worst startup gap (ms) | 150→167 / 150→150 | 2433→2217 / 767→900 |
| Early pointer delay (ms) | 14.9→14.1 / 3.7→8.4 | 13.5→11.9 / 17.7→18.0 |

The isolated smaller backing does not reproduce the striking early
probe improvement from the combined scratch experiment. Cold
accelerated readiness and warm frame gaps regress, so the trial is
held and the exact previous renderer remains in the candidate.

### Detached retired kitchen authoring sources (held)

The prepared kitchen still owns all 128 original parts. In the
experimental detached variant, 92 retired parts and eight adjacent
legacy motion surfaces remain in detached fragments until required.
Revealing a part or entering the editor materializes its source and
restores its original sprite/motion order. No legacy art is lost.
Source and owner-hit parity, editor restoration, and all 36 visible
source rasters and bounds passed. Reduced-motion kitchen crops were
pixel-identical at both tested densities. Normal-motion crops still
had small phase-dependent differences (maximum mean channel
difference 0.099/255 between lazy and detached); do not claim complete
normal-motion screenshot identity.

Both existing lazy and detached acquisition paths reported 297
context acquisitions instead of the baseline 397, but only detached
reduced mounted legacy parts from 128 to 36. Two alternating pairs
per cache condition, 1.5× synthetic CPU slowdown, settled kitchen,
parked and trusted moving cursor:

| Metric | Baseline cold / warm | Lazy cold / warm | Detached cold / warm |
| --- | --- | --- | --- |
| Scene-ready (ms) | 2939 / 1978 | 3106 / 2296 | 2408 / 2302 |
| Worst startup gap (ms) | 450 / 317 | 408 / 325 | 358 / 317 |
| Parked FPS | 23.9 / 25.35 | 23.35 / 25.5 | 26.95 / 23.8 |
| Moving FPS | 20.35 / 19.4 | 17.75 / 20.65 | 20.55 / 19.2 |
| Moving p95 (ms) | 66.75 / 75.05 | 83.35 / 66.8 | 75.05 / 83.3 |
| Moving long tasks | 23 / 48.5 | 54.5 / 25.5 | 27.5 / 36.5 |

Detachment improves cold readiness and parked cold cadence, but the
warm readiness, parked cadence, and moving tails are worse than the
existing default. Neither trial replaces the candidate. Raw source
counts alone do not predict the Windows compositor's performance.

### Explicit player floor-effects controller

Separated floor-shadow raster ownership and trail emission/lifetime
from the movement/interaction controller. The effect module owns the
crop, draw/retain decision, reset/hide lifecycle, context restore and
diagnostic particle counts; the scene controller supplies pose and
frame time. The main player controller shrinks from 392 to 328 lines.
No visual cadence, layer ordering, footprint, or input policy changed.

Across three layouts, 84 timed frames each (252 total) matched exact
effect PNG hashes, presentation dimensions, cursor geometry/heading,
particle counts, and visibility, including stationary shadow, dash,
decay, flight, motion toggles, blur/reveal and restored context.
All 46 unit tests and eleven focused interaction/production programs
passed.

Two alternating CPU-limited settled cold/warm pairs showed moving
FPS 20.15→20.25 / 18.8→19.3, p95 75→75.05 / 75.05→75.05 ms.
Cold scene readiness 2089→2449 ms and worst gap 283→342 ms were
slower in that run, while warm readiness was 2041→2016 ms. Three
independent startup-only software pairs did not reproduce the cold
regression (1178→1126 ms) and warm readiness was 1201→863 ms, with
worst gaps 167→167 / 200→167 ms. This is an architecture change,
not a claimed performance improvement. Candidate only.

### Independent foreground-rail module

Moved the foreground rail window (source tracking, lamp, stair clips,
retention, and diagnostics) out of the object silhouette mask, sharing
only the stationary-pose equality contract and one paint notification
subscriber. The occlusion controller shrinks from 363 to 283 lines;
the rail renderer and pure cache contract are independently testable.
No draw-order or cadence change.

At both tested densities, 18 fixed poses and five invalidation
comparisons matched exactly. Natural stationary testing preserved the
same readback counts and yielded 30 exact held-mask and 18 exact
held-rail comparisons against forced fresh draws. The cache unit,
six focused interaction/smoke tests, and lint passed.

Two independently alternated, settled CPU 1.5× comparisons were
variable. The first showed cold moving FPS 21.45→19.8 but warm
19.75→20.65, and warm readiness 2181→2634 ms. A second comparison
did not reproduce those regressions: moving FPS 20.05→21.5 /
21.15→21.35 (cold / warm), p95 75→66.75 / 75→75 ms, and scene
readiness 2841→2631 / 1905→1874 ms. Accepted as an architectural
boundary with exact source behavior, not a measured universal speedup.

## Readback and geometry review: late cycle 3

The exact live revision was published at the user's specific request earlier
in this cycle; subsequent work is on candidates, not automatic production
updates. See [renderer pipeline audit](RENDER_PIPELINE_AUDIT.md) for the
measured compositor and synchronous-readback bottlenecks. Synthetic tests
are not a physical Windows result.

### Geometry work outside the pointer's contact region

Reject depth-mask sources and rail segments in model geometry before DOM
lookup, capture the visibility of candidate contact solids only within the
bounded cursor/shadow/trail query region, and read shadow source URLs only
when spatially relevant. An out-of-region contact query still obtains the
full native contact snapshot. Same authored geometry, source art and
placement; no change in animation cadence or receiver depth.

Across 120 placements at high DPI, layered ID lookups fell from 10,454 to
3,290 and image source attribute reads from 1,440 to 263. Thirty-six fixed
poses, ten invalidation scenarios and 252 timed source/pose/effect frames
matched exactly. Previous focused interactions and production checks passed.

Two alternating settled trusted-pointer software-compositor pairs at
1536×791 CSS pixels, DPR 2.5, unthrottled:

| Metric | Prior rail candidate cold / warm | Scoped contact cold / warm |
|---|---|---|
| Full scene ready (ms) | 1497 / 1214 | 1228 / 1237 |
| Worst startup gap (ms) | 217 / 208 | 208 / 183 |
| Parked FPS | 35.8 / 34.9 | 34.25 / 33.9 |
| Moving FPS | 31.65 / 28.55 | 29.55 / 29.1 |
| Moving p95 (ms) | 50.05 / 66.6 | 50.1 / 58.35 |
| Moving long tasks | 6.5 / 6.0 | 7.5 / 5.5 |

All samples valid; cold cadence mixed and warm tails improved. The first
cold prior trial overlapped small unrelated file preparation operations,
so the startup comparison is not a clean causal claim. The earlier
CPU-throttled paired test also had mixed cold/warm timing. Retain the
measured work reduction and exact geometry behavior on the candidate;
do not claim that the Windows FPS problem is solved.

### Avoid reading unnecessary artwork during clicks

Room click selection now tests eligible source bounds front-to-back using
the original z order, and stops after the first visible hit. It preserves
hosted water behavior, special authored hit regions and stable z ties.
Unknown numeric z order falls back to the original scan. Explicitly clip
the pixel tolerance region to canvas bounds: out-of-canvas alpha is
transparent, and an accelerated browser test showed inconsistent repeated
readback values at negative origins. Four thousand randomized source
stacks selected the same target with 16,879 → 5,069 pixel reads.

The immutable, versioned prepared coffee-table and sofa source PNGs now
have exact lossless source-alpha indexes, generated and checked against
their actual PNG pixels. The browser decodes the tiny index only on its
first matching click. Unversioned, edited, missing, or fallback artwork
continues to use the original pixel read. This is **source hit**, not
the moving pointer's scaled depth stencil, so the alpha value is exact
rather than an approximate resampling algorithm.

Both software and accelerated-emulator source probes matched all 368,588
source alpha bytes and 80/80 native single-pixel samples each. Actual
registered room-stack probes selected 354/354 software targets in the
initial run and 68/68 accelerated targets after explicit negative-origin
clipping (115 → 70 reads). Actual staged click traces selected the same
12/12 visible states in software (31 → 6 reads) and 8/8 accelerated (20 → 3);
the latter traces were taken before the final bounds-only clipping
refinement. These are interaction workload measurements, not a
whole-scene FPS claim.

### Rendering consolidation direction

The next renderer should have a shared scene frame dispatcher, explicit
source art/depth ownership, and a few coherent presentation bands. See
[labs/render-bands](../../labs/render-bands/README.md) for the independent
partial-order and dirty-region proof rather than relying on broad DOM
batching. The first clip-based browser prototype did not preserve the
software renderer's transformed sampling. A clip-free scratch replay
that updates only disjoint dirty rectangles matched the full Canvas2D
oracle in 450 real browser test frames. This is the base for expanding
coherent groups; it does not yet establish complete world compositor
equivalence or a physical FPS gain. The shared-frame and five-stack
pilot remains separate from this ordinary candidate pending comparison.

The combined ordinary candidate built as `5b1d725feb4f` and passed all
50 unit programs and the eight focused browser programs: Daily Dive
pointer, desk swivel, layered home, library, lounge mugs/cat, pond
feeding, workshop, and exact allowlisted production build. The default
presentation remains the tested native path. The shared scene
dispatcher/five coherent-stack experiment is available on the separate
[`performance/shared-renderer-pilot` development branch](https://github.com/Nate27624/Site/tree/performance/shared-renderer-pilot),
not deployed and not a separate OS-specific site.
