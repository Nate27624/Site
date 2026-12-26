# Sprint 2: engineering evidence (in progress)

Scope: preserve the portfolio's original illustrated scene, interactions and
cozy animation cadence while simplifying the renderer and improving startup
and sustained frame pacing. One shared site; no operating-system-specific
fork. Headless measurements below are synthetic comparisons, not physical
Windows FPS or a promise of real-device performance.

## Real-device feedback and release decisions

- The first completed refactor was published at the owner's request. Mac was
  reported smooth; Windows Chrome was still laggy. The private device report
  established a high physical viewport workload and startup/movement frame
  pacing problems; raw device telemetry is not committed to this repository.
- A second shared live opt-in preview (GPU layer grouping, coalesced input,
  prepared masonry) was reported no better for either startup or movement.
  Do not promote that experimental path by default. No further profiling from
  the owner is required.
- Only separately tested Daily Dive close-animation coordination and cat
  click-to-pet/sleep animations were published afterward. The renderer rewrite
  remains a candidate branch, not an unverified production change.

## Architecture milestones

- The ordered authored layer model validates duplicate/missing/cyclic anchors.
  Same-scale compact/detail screenshot checks found no original visual bounds,
  z-order or accessible-control changes. The renderer is not the authority
  for authored depth.
- Source-surface registration and room-specific pond host geometry are separate
  from drawing. The clock, source painter, frame driver and room-specific paint
  policy have distinct interfaces. The previously 604-line layered scene root
  is now around 400 lines.
- Next candidate makes scene bootstrap explicit rather than mounting via import
  side effects, and separates static pond art, waterfall presentation and fish
  state. The pure dome-crown pixel warp matches the original reference bytes.
- The bistro now separates static hearth artwork and stool seating/pressure
  controls and source registration from its room mount (712→294 lines),
  including a deterministic detached masonry painter with shared pan/stool
  geometry. The workshop registration fell from 532→283 lines by separating
  static artwork and the existing printer model/status view from job state.
  Both original prepared kitchen binaries and 24 selected source/depth RGBA
  rasters (including the seeded printer) matched exactly at compact and detail
  densities; all focused room interactions and staged production smoke passed.

## Bounded experimental comparisons

High-DPI synthetic Chromium (1536x791, DPR 2.5), alternating cold/warm trials:

| Experiment | Findings | Decision |
| --- | --- | --- |
| Input coalescing | Fewer pointer placements; sustained frame timings mixed | Opt-in only |
| Prepared bistro masonry | Exact decoded pixels and portal pin; startup longest gaps improved in a limited software comparison, full load mixed | Opt-in only |
| GPU/DOM grouping | Visual sampling differs; physical Windows test no noticeable improvement | No default change |
| Prepared waterfall ribbon PNGs | Exact decoded pixels; startup and water-source timing mixed in both cold/warm comparisons | Archived and removed from candidate runtime |
| Flat bistro art-space presentation | 20 sources → one; native/flat warm moving medians 30.35/34.9 FPS, cold 32.65/33.8 FPS; p95 about 50 ms | Promising synthetic result, opt-in only; visual crop resampling differs |
| Dirty bistro + existing layer batches | 182→109 visible canvases, but warm moving 31.25→31.2 FPS and p95 worsened about 50→58 ms | No robust benefit; retired dirty bistro mode |

## Waterfall startup geometry

The native renderer was preparing a 4,800-row temporary waterfall before the
pond image became visible. Its hidden CSS height returned a percentage,
which had been interpreted as pixels. Resolve percentage lengths against
the actual stage instead. On the matched desktop fixture the first and
final waterfall depth are now both 418 rows, instead of 4,800→418. All
five tested compact/detail, high-DPI, portrait and ultrawide startup
fixtures match first/final geometry and keep viewport coverage on resize.

Three alternating cold/warm debug comparisons at 1536×791, DPR 2.5:

| Median | Old geometry | Corrected native | Corrected worker experiment |
| --- | ---: | ---: | ---: |
| Max water paint, cold | 116.0 ms | 51.4 ms | 7.4 ms |
| Max water paint, warm | 76.8 ms | 16.7 ms | 2.7 ms |
| Scene painted, cold | 2943 ms | 2876 ms | 2876 ms |
| Scene painted, warm | 1092 ms | 1030 ms | 1052 ms |
| Max startup gap, cold | 167 ms | 183 ms | 117 ms |
| Max startup gap, warm | 200 ms | 217 ms | 200 ms |

A separate non-debug three-pair comparison of the exact staged checkpoint
found warm scene-painted median 1074→823 ms, longest task 147→91 ms and
max gap 183→150 ms. Cold scene-painted median 2880→2943 ms and max gap
150→183 ms were mixed while the longest task fell 120→111 ms.
The native change removes a large unnecessary allocation and preserves
the existing artwork, but whole-startup pacing remained mixed. A worker
further reduces main-thread water paint, yet actual final worker output
has small antialias edge differences (0.67% of RGBA pixels differ; ribbons
match). The initial apparent exactness was confounded by a later native
viewport repaint. No reliable scene-ready benefit justifies a separate
worker bundle and edge deviation at this point; archive the experiment
and retain the corrected native renderer. These are synthetic measurements,
not physical Windows verification.

After all 36 legacy kitchen pieces were fully converted (zero skipped), two
additional alternating cold/warm native versus flat comparisons showed:
native/flat moving FPS 31.65/33.25 cold and 33.3/35.55 warm, with p95
remaining about 50 ms. Native/flat idle FPS 38.25/39.75 cold and 37.45/36.5
warm, visible canvases 146/127. All eight samples were complete and
error-free. That is a modest moving improvement, not a decisive frame-pacing
fix. The additional presentation remains an experiment, without a default
or production rollout.

The detached deck stone texture painter also preserves the original RGBA
output across four numerical oracle fixtures while sharing the per-pixel
bilinear weights. Whole-scene visual gates remain necessary.

## Verification gate

Keep actual interaction and geometry tests, exact staged production smoke and
cold/warm as well as steady movement measurements. Do not claim physical
Windows smoothness until meaningful device feedback supports it. Prefer a
smaller, maintainable candidate over a collection of inconclusive experiments.
