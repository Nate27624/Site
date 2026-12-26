# Sprint 2: engineering evidence (verified candidate)

Scope: preserve the portfolio's original illustrated scene, interactions and
cozy animation cadence while simplifying the renderer and improving startup
and sustained frame pacing. One shared site; no operating-system-specific
fork. Headless measurements below are synthetic comparisons, not physical
Windows FPS or a promise of real-device performance.


## Candidate release state

The integrated candidate source is commit
`31de67df0cc69ae9562c6c8177e52b879da1a712`, build `f4f22a222ad7`.
All **126 of 126** programs passed in the full sequential suite (45 unit
programs and 81 browser programs), including the actual staged artifact,
legacy diagnostic routes, full viewport, authored depth, room interactions,
animation and startup geometry. The local synthetic Chromium 152 run
completed in one test segment with no failures. The normal public site is
still build `1f060814b201`; the candidate has not been deployed and actual
Windows performance remains unverified. The full test suite establishes
functional and visual regression coverage, not 60 FPS on physical hardware.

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
- The player composition root is now 375 lines (from 516), with explicit
  layout/contact service, accessible interaction routing and shared continuous
  cushion-exit trajectory modules.

- The house bootstrap is now 118 lines (previously 376): kitchen foundation,
  blossom sway, and study monitor motion are in explicit room-owned modules.
  The Daily Dive lifecycle is now 202 lines (previously 462), with independent
  original pointer guide/arm rig and scene-spray controllers. Paired staged
  builds produced identical kitchen foundation PNG data and registration,
  identical guide target/anchor state, and exact Daily Dive panel screenshot
  pixels at three choices each at standard and 2.5× DPR. Full-scene mean
  channel differences were below 0.075/255; independent scene animation
  phases were not forced to match. No change to interaction timing or artwork.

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

## Native masonry source computation

The original arch and cookware masks evaluated geometry even for pixels that
provably could not contribute. Conservatively reject impossible radii and
negative pan-basin contributions, and check bounds/pigment before the pan
mask during local searches. All candidate pixels retain the original numeric
formulas. Eight alternating old/new calls on one decoded source atlas per
density produced identical complete RGBA hashes and portal pins, including
the exact prepared compact PNG. Median synchronous painter time fell
61.95→42.7 ms at density 1 and 59.4→38.05 ms at density 2; total including
forced readback fell 64.75→43.95 and 63.9→42.7 ms respectively. This is an
isolated native software-Chromium microbenchmark, not a whole-scene or
physical-device result.

The next three-pair whole-startup comparison measured the actual staged
pre-masonry room checkpoint (0f14f9cf9b4f) against the exact masonry/player
checkpoint (c24d5bb8cf53), with 25 ms simulated latency and 20 Mbps. Cold
complete-scene median fell from 2872 to 2828 ms, longest task 107→95 ms and
max gap stayed 150 ms. Warm complete scene was slower (955→1162 ms), but
largest frame gap fell 216→150 ms and early input delay 9.8→6.8 ms; longest
task 109→116 ms. The older build did not instrument the masonry phase, so
the isolated exact-byte microbenchmark remains the evidence for its
renderer improvement, not this mixed whole-startup comparison.

## Expanded mixed surface bands

An experimental renderer grouped 90 independent logical sources while
retaining original hit/depth buffers and accessible image semantics. Partial
restoration avoided losing all groups during pointer motion. Two alternating
fully settled kitchen cold/warm pairs at 1536×791, DPR 2.5:

| Median | Native | Logical expanded bands | Screen-aligned bands |
| --- | ---: | ---: | ---: |
| Moving FPS, cold | 31.5 | 31.9 | 21.05 |
| Moving FPS, warm | 29.0 | 32.95 | 20.7 |
| Moving p95, cold | 50.05 ms | 50.05 ms | 66.7 ms |
| Moving p95, warm | 58.35 ms | 50.0 ms | 75.05 ms |
| Visible canvases | 145 | 69 | 71 |
| Visible backing pixels | 3.86m | 5.25m | 11.05m |

All active grouped sources remained active throughout the movement samples.
Logical rendering slightly softens some original high-resolution textures;
screen-aligned rendering retains more desk detail but regresses steady
frame pacing. Neither result justifies production promotion. The important
finding is that reducing the count of surfaces alone does not reduce total
presentation work if their union bounds increase the actual raster area.
Retain the native renderer and prefer area-reducing, exact-grid candidates.

## Bounded receiver-shadow raster experiment

A compact canvas prototype rasterizes the original elliptical penumbra and
receiver image alpha in a tiny receiver-local crop, preserving source depth,
rotation and mask registration. Five standalone high-DPI position/rotation
fixtures passed the shape and shading check; paired normal/high-DPI scene
closeups showed the same active receiver IDs and z-orders. The largest
standard-density screenshot difference was an independently animated portal,
not the receiver shadow. The shadow control also cleared each active canvas.

All 12 alternating 15-second settled samples converted all 36 kitchen
pieces, with actual raster paints on every moving raster run. Native versus
raster moving median FPS was 31.3/32.4 cold and 31.0/33.1 warm; p95 remained
about 50 ms, and worst gaps and readiness were mixed (cold full-scene
1188/1344 ms). The visible backing area did not materially decrease, since
native masks already have no explicit canvas. This small software-compositor
gain does not establish substantially smoother real-device interaction or
startup. Archive the experiment, retain native receiver shadows, and avoid
adding a second unproven default or another experimental runtime path.

## Deferred experimental backend loading

The ordinary route has no use for the experimental presentation factories.
Two staged prototypes successfully removed approximately 22 KB of diagnostic
JavaScript from the initial evaluation graph (about 5.5% of the 400 KB
native entry). The first used content-hashed split chunks and introduced
one small required shared request. The second used an explicit deferred
bundle with the existing visual-paint subscription injected, preserving a
single normal-route request. Both verified zero optional requests on native
and detail-only routes, actual opt-in batch activation, missing-bundle native
fallback, and the exact staged production smoke suite.

Three alternating cold/warm startup pairs per experiment, 25 ms simulated
latency and 20 Mbps at 1536×791, DPR 2.5:

| Median | Native (split comparison) | Split | Native (single comparison) | Single deferred |
| --- | ---: | ---: | ---: | ---: |
| Full scene, cold | 2920 ms | 2881 ms | 2824 ms | 2840 ms |
| Full scene, warm | 788 ms | 1005 ms | 862 ms | 912 ms |
| Max startup gap, cold | 167 ms | 167 ms | 83 ms | 117 ms |
| Max startup gap, warm | 117 ms | 100 ms | 133 ms | 133 ms |
| Longest task, warm | 68 ms | 64 ms | 100 ms | 72 ms |

The same-request alternative removes the extra static dependency but still
does not reliably improve complete scene readiness. Early-input and longest
task metrics are mixed. Reducing bundle bytes alone is not the bottleneck;
retain the simpler single production entry and preserve both experiments
outside the release runtime rather than adding more build machinery.

## Canvas2D backing and compositor command pressure

The cloud test host has no physical GPU. In addition to the established
software-compositor fixture, an isolated ANGLE/SwiftShader software-emulated
GPU path exposes the browser's accelerated Canvas2D and GPU-compositor
command scheduling. The instrumented 6-second high-density sample spent
roughly 8.9 seconds stalled in Canvas2D finalization / shared context rate
limiting. Disabling accelerated Canvas2D while retaining the GPU compositor
removed this dominant event in a matched trace. This is an emulated
diagnostic, not Intel D3D11 hardware evidence or a frame-rate claim.

Two alternating 15-second fully settled pairs of the same exact artifact
used a temporary browser context-creation fixture. Every sample had all
36 kitchen pieces converted, the requested attributes were observed, and
all were error-free. Under this software GPU emulator:

| Median | Native attributes | Room/bistro hints | All 2D CPU-friendly hints |
| --- | ---: | ---: | ---: |
| Full scene, cold | 8678 ms | 6715 ms | 1691 ms |
| Full scene, warm | 8042 ms | 6034 ms | 894 ms |
| Moving FPS, cold | 5.55 | 7.75 | 17.5 |
| Moving FPS, warm | 5.75 | 9.45 | 18.9 |
| Moving p95, cold | 666.65 ms | 308.3 ms | 158.35 ms |
| Moving p95, warm | 225.0 ms | 216.65 ms | 133.3 ms |

The explicit all-context hint can avoid a pathological emulated command
submission bottleneck; limiting hints to registered display sources alone
leaves hundreds of detached preparation contexts unchanged. Actual
emulated GPU vs CPU-backed antialiasing and color computation differ:
compact screenshot mean maximum channel difference 0.89/255 at 2.5 DPR,
1.37% of pixels >10; at standard DPR 0.965/255 and 1.71%. Twenty compact
source RGBA rasters have small differences and the same receiver/depth
state; detailed mode differs more (1.97/255 mean, 5.89% >10). Thus this
remains explicit, not a default for either compact or detail. Do not
extrapolate the software emulator's rate limiter to physical Windows.

The candidate replaces distributed Canvas2D acquisition with a small
explicit policy module; the existing default path calls the original
browser method, the opt-in route requests CPU-friendly backing at first
acquisition, and diagnostics record actual reported context attributes.
All native prepared asset binaries were reproduced exactly before
refreshing their context-dependent provenance. The original display
surfaces, authored geometry, depth masks, animations and settings remain
independent from the backing hint. Continue measuring the candidate using
both software paths and evaluate real-device feedback only when the owner
chooses to retest; no new profiling request.

The actual staged context-policy build 7eaf5b99c806 reproduced the
diagnostic all-context behavior, rather than relying on monkey-patching
the browser. Two alternating cold/warm 15-second pairs per compositor:

| Median | Emulated GPU native | Emulated GPU CPU hint | Software native | Software CPU hint |
| --- | ---: | ---: | ---: | ---: |
| Full scene, cold | 8541 ms | 1440 ms | 1064 ms | 963 ms |
| Full scene, warm | 2401 ms | 969 ms | 1241 ms | 1072 ms |
| Moving FPS, cold | 5.5 | 19.65 | 33.95 | 36.45 |
| Moving FPS, warm | 5.9 | 21.65 | 37.7 | 35.0 |
| Moving p95, cold | 208.3 ms | 141.6 ms | 50 ms | 50 ms |
| Moving p95, warm | 166.65 ms | 108.3 ms | 50 ms | 50 ms |

All samples completed all 36 kitchen presentation conversions; native
reported the existing 14 readback hints while the CPU route reported its
actual hint on all 433–436 acquired contexts. The GPU emulator's worst
movement gaps fell from approximately 6–7 seconds to below 434 ms. Its
pathological rate limiter is not the user's physical Intel GPU. The normal
software compositor's sustained timings were mixed, and the Mac default
must remain untouched. Keep this mode explicitly opt-in.

Paired software-compositor visual check compared the previous exact build
f198c92fcf4d to the new default and CPU hint. 59 selected source RGBA rasters
across compact 1×/2.5× and detail were byte-identical in both candidate
modes; sampled pointer receiver/depth state and visible registration
matched. Full-scene screenshot maximum mean channel difference below
0.093/255 (independent portal phase and other transient pixels). Original
cache binaries, 45 unit programs, dedicated policy/geometry checks, eleven
focused modern browser programs, and staged production smoke passed.
This verifies the refactor and diagnostic route, not actual Windows speed.

## Verification gate

Keep actual interaction and geometry tests, exact staged production smoke and
cold/warm as well as steady movement measurements. Do not claim physical
Windows smoothness until meaningful device feedback supports it. Prefer a
smaller, maintainable candidate over a collection of inconclusive experiments.

### Deferred retired kitchen source canvases (diagnostic only)

The prepared atlas includes every source sprite for editing, although the modern
bistro retires 92 of 128 legacy parts. `kitchenRetired=lazy` validates every atlas
tile and preserves independent canvas elements, metadata, owner hits and original
art, but only materializes the 36 visible source rasters on initial load. Individual
reveal, solo render and layout editing materialize the original exact crop before
it can be shown. The original kitchen remains visible until the bistro mounts.
Native extraction and direct prepared presentation are unchanged.

Focused tests verified **all 128 raster PNGs byte-identical** after materialization,
visible composition and solo rendering exact, owner-grid hits identical, 92
remaining deferred after settled load, and 36/36 presentation conversions. Canvas
context inventory in the light test dropped 397→298 (92 sprite contexts and 7
retired motion contexts); allocated context pixels 11,291,016→10,686,611. The
visible scene and bistro context counts remained unchanged. Native rebakes of
prepared artifacts are byte-exact; production smoke passed.

Matched staged artifact (1536×791, DPR 2.5, 25 ms latency / 20 Mbps; 3 alternating
cold/warm pairs) yielded:

| Synthetic renderer | Cold scene native → lazy | Warm scene native → lazy | Warm kitchen rig native → lazy |
|---|---:|---:|---:|
| SwiftShader GPU emulation | 15,412 → 15,450 ms | 6,822 → 5,745 ms | 2,383 → 1,671 ms |
| Software compositor | 2,566 → 2,506 ms | 1,124 → 981 ms | 262 → 195 ms |

Warm maximum frame gap improved (SwiftShader 2,116→1,717 ms, software
150→117 ms), but cold worst gap increased (2,733→2,850 and 167→217 ms).
Fully-settled SwiftShader two-pair scene comparison was too variable to support
a sustained-FPS claim: cold moving medians were 3.0→3.0 FPS, warm 4.1→5.2,
several trials failed timing-sample quality, and warm readiness was worse in this
second suite (3,154→7,352 ms). No physical Windows result. Retain this as an
explicit opt-in experiment, not a default: cold/input tails and sustained
performance lack convincing evidence. The main/live build is unchanged.

Staged reduced-motion visual review at 1344×756 found identical kitchen viewport
bounds and original part geometry/depth/visibility; matched screenshots had
full-scene RGB mean absolute differences (0.117, 0.142, 0.145)/255 and kitchen
crop (0.675, 0.824, 0.852)/255, with independent animated effects still varying.
The rendered kitchen close-ups were visually consistent, and isolated source
rasters and visible composition were exact.

### Retire rejected presentation backends from the release candidate

The old static/image/bitmap, DOM grouping, live logical/screen/dirty, and
WebGL2 screen/snapshot presentation experiments did not establish a robust
visual and performance advantage. Remove their eight modules and eight
experiment-specific tests from the active release runtime and default test
suite. They remain reproducible from the exact checkpoint
`64db33539bca43fafbbd09ed25b39eee2963afde`; this is not a deletion of authored
room behavior or its regression coverage. The native compositor boundary,
visual-paint subscription for player depth, and all original source rasters
are retained. Old comparison URLs still open the shared modern route,
explicitly reporting their retired presentation mode and using native
presentation. No second OS-specific build.

Production entry 400,946 → 378,546 bytes (−22,400, −5.59%; gzip
167,457 → 159,688 bytes), approved runtime files 328 → 320, validated modern
modules 122 → 114. 42 active unit tests, six staged smoke programs and seven
focused interaction programs passed, including old comparison URL fallback,
cat/depth, kitchen lifecycle, Daily Dive and full viewport. A larger suite
was interrupted by a cloud reset; do not represent it as a completed run.
Matched light captures at 1344×756 DPR 1 and 1536×791 DPR 2.5 preserved all
23 static source raster hashes, original geometry, controls and kitchen
presentation; RGB channel mean deltas were below 0.13/255. Initial detail
capture had one varying dome crown source and mean channel delta up to
1.46/255; three further alternating detail pairs reproduced identical
dome-light, crown, orrery, and floor-dial hashes in all six runs. Geometry
was unchanged. Record the initial variation rather than claiming
independently animated screenshots are pixel-perfect.

Three alternating cold/warm high-DPI synthetic software startup pairs, 25 ms
latency / 20 Mbps: cold scene 2892→2818 ms, warm 1131→1196; cold maximum
startup gap 133→117 ms, warm 150→183. Cold input delay 14.5→13.5 ms, warm
8.1→9.8; cold transfer 5,997,825→5,975,425 bytes. Mixed timing does not
establish a performance improvement, especially on physical Windows Chrome.
This is a maintainability and bundle-footprint cleanup only. No production
deployment or hardware claim.

### Orrery source damage experiment (not shipped)

A room-owned conservative damage rectangle covers the lower 226×165 pixels
of the 226×229 orrery. Naively clipping the existing draw introduced
antialiasing changes around the seam (up to 41/77 channel values at 1×/2×).
A separate cache of the unchanged upper shaft/halo, retaining its original
horizontal raster origin and cropped only below y=138, eliminated every
source difference across 12 fixed time/sweep samples at each density.
Actual registered 12-paint area fell 621,048→461,944 logical pixels (25.6%)
with the original bounds/backing dimensions, source alpha, and all motion
preserved. The additional static source cache is 226×138 per density.
42 unit and three focused browser programs passed.

Under two matched settled synthetic software-compositor pairs at 1536×791,
DPR 2.5, cold moving median 28.85→26.85 FPS and p95 58.4→66.7 ms; warm
28.5→30.0 FPS and p95 58.35→50.05 ms. Cold/warm scene readiness
1520→1559 / 1275→1518 ms. All samples valid/error-free, all 36 kitchen
conversions complete. This is not a uniform improvement. The software-GPU
suite was stopped before a meaningful sample to prioritize a reproduced
readiness bug. Archive the pixel-exact prototype outside the active
release runtime, rather than reintroduce an unproven presentation path.
No physical Windows confirmation.

### Deterministic dome readiness

A reproduced delayed-image race could mark the dome lights as painted
while the underlying dome was still hidden, and reduced-motion freeze
then retained the blank source. Under a deliberately held dome request,
the prior candidate's supposed visible light canvas had **zero** alpha
pixels above 100 after scene readiness; its sibling crown differed from
normal immediate-load art. The attached harness already followed dome
visibility. Make lights, crown and harness share that same prerequisite;
if the light cache is prepared after an earlier crown paint, explicitly
invalidate the crown once so it samples the correct seam.

Under the identical held asset request, all three attached layers are
hidden before the image is released, and the completed source now has
248,684 light alpha pixels above 100. The delayed-load test compares
all three full frozen source PNGs to the immediate-load case exactly,
checks the scene-ready barrier, and verifies hide/reveal. The authored
geometry, colors, motion, layout and asset binaries are unchanged.

The targeted regression plus full-viewport, layered-home, and staged
production smoke programs all pass, alongside all 42 active unit checks.

### Device-neutral local adaptive backing experiment

`canvas2d=adaptive` is explicit and disabled on ordinary URLs. Choose
context attributes before allocation using a local, coarse viewport/profile
record; never reallocate a live scene to switch backing. After scene and
kitchen readiness, only trusted mouse movement with motion enabled is
eligible. Two consecutive severely slow windows schedule a CPU-friendly
trial on the next navigation. Two materially improved trial samples accept
it; failed improvement or subsequent severe regression reverts to native
with a seven-day cooldown. Sampling is bounded to three windows per visit
and invalidated by resize, blur, hidden tab or edit/menu state. No network,
telemetry or request for manual profiling; normal routes never access the
adaptive storage key. This is a proposed adaptive mechanism, not measured
hardware improvement or a production default.

Native asset rebakes reproduced all binary files exactly, refreshing only
five provenance JSONs. 43 unit checks, source and exact staged seeded-trial
tests, and staged production smoke passed. Normal route performed zero
adaptive key reads; seeded explicit trial read once and requested/observed
CPU-friendly attributes on all 399 acquired contexts. This verifies
selection and isolation, not performance or physical GPU residency.

A controlled browser lifecycle fixture also exercises real trusted mouse
events (with synthetic rAF cadence, not a hardware benchmark): untrusted
events and pre-ready movement leave storage untouched; two slow native
windows (9.37 FPS, p95 105.85 ms) schedule a trial without changing the
current context policy; a faster next-visit trial is accepted; regressed
CPU movement schedules native cooldown on the following navigation.
The fixture explicitly verifies no remote requests. This establishes
the observer state transitions and reload boundary, not real-device benefit.

The identical staged build 36007f36abc3 was then exercised with **trusted
mouse input on the actual full scene**, not a forced synthetic DOM
measurement. At 1536×791 DPR 2.5, the software-compositor visit observed
29.24 moving FPS / p95 66.6 ms and remained native. One initial SwiftShader
GPU-emulator visit observed 3.78 FPS / p95 666.6 ms and recorded one severe
window (not enough to switch). A subsequent independent multi-visit
emulator comparison:
* Native visit: scene ready 13,447 ms, 4.30 moving FPS, p95 983.3 ms;
  two qualifying severe windows automatically stored the trial.
* Next visit: selected CPU context attributes before allocation (425/425
  requested and observed), scene ready 1542 ms, 19.16 moving FPS,
  p95 150 ms; two qualifying improved windows accepted the trial.
All captured runs retained the normal scene and 36/36 kitchen presentation,
with no page errors or external requests. This is an observed natural-input
policy decision in a **software GPU emulator**, not a reproduction of the
physical Windows user's driver/compositor, and the severe native emulator
remains pathological. The software visit stayed native as intended.
No default promotion, remote sampling or deployment.

### Bounded workshop presentation proof (not retained)

A five-surface workshop subset (server rack, lab shelf, vials, displays,
scope; no printer or interaction ownership changes) was directly drawn to
a shared surface rather than composing the already-painted member canvases.
The raw logical artwork nearly matched the original isolated composition
(mean maximum channel difference 0.075/255 at 1×, 0.021/255 at 2×; no
pixels differed by more than 10). Actual browser placement and filtering,
however, failed the whole-crop visual gate. Logical grouping was 2.64/255
at 1× and 2.08/255 at 2× (gate 1.6); screen-space alternatives were worse.
The logical variant removed only four visible canvases, reducing estimated
paint damage by about 5%; screen-space variants increased it. Click and
materialization, printer isolation, independent toggles, and editor fallback
passed. Do not ship a different visual/compositor path to save a handful
of contexts. No benchmark-based default claim or runtime integration.

### Direct-first prepared kitchen proof (not retained)

The prepared atlas includes every original source. The explicit
`kitchenPresent=direct-first` prototype decodes all 35 immutable visible
pieces directly from the existing exact PNG pack, keeps the separately
edited ivy canvas, and defers the 92 retired source contexts until a reveal,
solo, or authoring operation. The original kitchen remains until the bistro
mount is atomic. A missing pack falls back to the standard editable native
atlas rather than partially installing a claimed complete image presentation.

Prepared extraction acquired four contexts instead of 131. All 128 original
RGBA rasters were identical after authoring materialization, all sampled
owner hits matched, and fridge/stool/editor paths passed. Native cache rebake
reproduced binary assets byte-for-byte. On the staged prototype, 397→262
total acquired contexts compared with the former direct presentation.
After freezing wall-clock and frame phase, the actual kitchen screenshot
was byte-identical at 1344×756 DPR 1 and 1536×791 DPR 2.5, with exact
visible-source pixels, metadata and bounding rectangles.

Three alternating startup pairs at 1536×791 DPR 2.5, 25 ms simulated
latency and 20 Mbps:

| Synthetic compositor | Default idle, cold→warm scene ready | Direct-first, cold→warm scene ready |
|---|---:|---:|
| Software | 2926 / 1155 ms | 3117 / 1089 ms |
| SwiftShader GPU emulator | 9177 / 3713 ms | 10972 / 3188 ms |

The direct path transfers about 390 KB more before the complete scene.
Software cold maximum frame gap improves 150→117 ms, but warm is flat;
the emulated GPU cold gap regresses (1833→1917 ms), warm remains 1050 ms.
Early pointer-state response improves notably in the emulated warm visit
(243→13 ms), while software warm response slightly regresses. With fully
settled normal-motion software samples (two alternating cold/warm pairs),
moving FPS is 32.5→29.35 cold and 27.85→28.85 warm. Complete kitchen
presentation occurs at 1.5–2.0 s rather than 21.6–30.3 s in that test.
The one intentionally retained editable ivy source means one additional
visible canvas despite fewer acquired contexts. This is a useful proof
of reduced allocation and preserved artwork, not a uniform startup or
steady-state win. Default remains native idle presentation.

The paired fully-settled GPU-emulator runs were all error-free but failed
the benchmark's sample-length reliability gate under extreme stalls.
Their observed moving medians were 3.35→4.55 FPS cold and 4.30→3.40 warm;
p95 gaps 325→217 ms cold and 208→242 ms warm. These are descriptive
observations of the emulator's pathological stalls, not reliable FPS
improvements or physical-device results. The experiment is archived rather
than retained as another competing runtime flag.

### Adaptive background paint pressure proof (rejected)

The room driver's JS-time budget does not account for command submission
that stalls later in Canvas2D finalization. A bounded diagnostic capped
background draw source count and estimated backing area only during
severe visible frame pressure. Existing deadlines, urgent interactions,
first paint, frozen frames and source art were preserved. Pure tests
verified that every background surface still progresses, direct reactions
remain urgent, and hidden-tab resume resets the policy.

The first policy required consecutive slow frames and barely activated:
0% and 6.7% of sampled frames under the severely stalling SwiftShader
software GPU emulator. Two alternating actual trusted mouse trials per
mode observed 3.89→3.25 moving FPS; no reliable improvement.

A revised policy responded immediately to a major visible stall or
accumulated severe gaps. It was active during 100% and 93.8% of candidate
frames. Two alternating trusted-input pairs observed 3.95→4.40 moving FPS,
p95 1583→542 ms, but actual room source refresh collapsed from 108.73 to
17.32 paints/sec (84% reduction). Waterfall refresh fell from 2.83 to
0.37 per second, orrery from 2.78 to 0.35. All 52 sampled source identities
were still present, but the motion cost makes this unacceptable. The
emulator measurements are highly variable and are not real Windows data.
Reject the prototype rather than achieving a higher pointer frame count
by visibly starving world animation.

### Production build graph integrity

The pressure proof also exposed a real repository build bug: a newly
imported source file omitted from the allowlist was flagged by standalone
lint but silently included by the standalone build's checkout-based
bundler. Updating that file changed the bundle without changing its
content-versioned filename.

The corrected build validates the source graph before staging, copies and
hashes the same bytes, and passes the exact staged allowlist to esbuild.
Bundling begins from the staged entry rather than the checkout and checks
actual esbuild inputs before emitting output. The test-report fingerprint
also includes all modern source files, so an undeclared new module cannot
resume a stale validation report. A regression fixture verifies omitted
and unlisted imports fail; missing staged source cannot resolve from the
checkout; valid builds consume exact staged bytes; and an undeclared
source edit invalidates the test-report identity.

All 115 modern modules / 201 imports passed lint, all 44 unit tests passed,
and the staged production smoke suite booted the modern homepage (including
diagnostic routes), preserved legacy view, and kitchen lab. The new
build identifier 80c25de3e618 produces byte-identical main JavaScript and
compiled stylesheet relative to 36007f36abc3. No runtime code, scene art,
asset cache, or animation changed. This is build correctness, not a claim
of faster physical Windows performance.

### Detached-at-acquisition context policy (archived)

An intermediate backing policy requested CPU-friendly attributes only for
contexts classified as detached on first acquisition. This role is not a
guarantee that their eventual output remains offscreen. Real context
attribute tests verified 269/397 acquired compact contexts and 278/405
detail contexts selected with all other roles left native. Native cache
rebakes changed only provenance. Frozen actual screenshots, geometry and
108 compact/107 detail source rasters were identical in the software
compositor. On SwiftShader GPU emulation, the whole-scene maximum mean
channel difference from native was 0.192/0.245/0.173 at compact 1×/2.5×
and detail 2×, better than the all-CPU route (0.764/0.735/0.688).
Some individual compact desk texture sources still differed, however.

Three alternating startup pairs at 1536×791, DPR 2.5, latency 25 ms and
20 Mbps:

| Synthetic compositor | Native cold / warm | Detached cold / warm | All CPU cold / warm |
| --- | ---: | ---: | ---: |
| Software | 3017 / 1166 ms | 2966 / 1221 ms | 2964 / 1302 ms |
| SwiftShader GPU emulator | 9847 / 3699 ms | 6718 / 2274 ms | 2914 / 776 ms |

In the GPU emulator, detached lowered complete-startup time but left
the longest warm frame gap around 1050 ms (native 1033 ms; all CPU
150 ms). The software-compositor warm startup regressed modestly.

Actual trusted pointer movement after full kitchen settlement, two
alternating pairs; all 52 moving source identities were observed:

| Synthetic compositor | Native | Detached | All CPU |
| --- | ---: | ---: | ---: |
| Software moving FPS | 33.54 | 29.95 | 29.65 |
| Software p95 / total room-source refresh per second | 50.0 ms / 605.93 | 58.35 ms / 522.37 | 58.3 ms / 519.92 |
| SwiftShader observed moving FPS | 3.73 | 7.03 | 18.68 |
| SwiftShader observed p95 / total room-source refresh per second | 983 ms / 81.05 | 275 ms / 135.12 | 158 ms / 326.72 |

The native emulator baseline included an under-length sample, so treat
the comparisons as descriptive. Detached improves emulated command
pressure but not sufficiently to justify another general runtime policy;
software cadence worsens and the all-CPU diagnostic remains a stronger
escape from the emulator's pathological rate limiter. Keep the existing
opt-in adaptive policy and original normal defaults. Do not interpret
either software backend as the physical Windows user's GPU.

### Observatory room module boundaries

The 396-line observatory registration source now has a five-line public
facade, 176-line roof/crown module, 155-line instrument and rail module,
68-line projector/telescope optics module, and one shared authored dome
axis. All four original registration function bodies were extracted
verbatim, ignoring only file-separating whitespace; the compositor still
calls them in the same order. The new files are all explicitly allowlisted.

The candidate passed 119-module lint, 45/45 unit programs, held-load dome
readiness, active telescope/pendants, star dial depth, full-screen
portrait/square/ultrawide geometry, and all staged production smoke routes.
At 1344×756 DPR 1, 1536×791 DPR 2.5 and 1440×900 detail DPR 2, 11
observatory source rasters, their bounds and layer registration matched
exactly, and the actual cropped observatory screenshots had zero RGB
pixel difference. Build b12f794df196. This is a structure-only change.

### Reduced-motion kitchen feedback correctness

The bistro clock is intentionally fixed in reduced-motion mode. The
fruit, espresso and simmer effects formerly keyed their paint cache only
on that frozen clock, so a clicked interactable could fail to show its
intended static feedback. A focused browser test reproduced the
unresponsive tangerine on the preceding candidate. The fixed controller
keeps a separate still-event state and phase key, preserving the original
normal-motion animation timeline. Repeated clicks show and clear each
static response. Switching from an active moving espresso animation to
reduced motion no longer reuses its elapsed timestamp.

The reduced-motion regression, normal/reduced fridge/lantern and cookware
checks, kitchen stool/chef interaction suite, and exact prepared PNG
presentation passed. Native masonry and display-pack rebakes produced
byte-identical binaries; only their provenance changed. Across compact
DPR1, compact DPR2.5 and detail DPR2, seven deterministic normal-motion
idle/click/end frames for each of the three effects reproduced all 63
source PNG hashes exactly. This fixes accessibility without disabling or
retiming the ordinary scene's animation.

The combined candidate (including the separately verified observatory
module migration) passed 119-module lint, 45 unit programs, the new
reduced-motion regression, the held-load dome test and staged production
smoke. The user-facing main branch is unchanged.

### CPU hint for exact prepared kitchen atlas crops (archived)

A more narrowly scoped context experiment requested CPU-friendly backing
only for the 130 one-to-one prepared PNG crop contexts. No other context
policy, scene cadence, geometry, or binary asset was changed. Native
rebakes were exact; light-profile tests observed exactly 130 requested
and reported hints, and the unprepared detail route requested zero new
hints. An isolated extraction and render comparison matched geometry and
owner hits; 131/131 software source rasters were exact, while 111/131
SwiftShader source rasters matched exactly, with worst mean per-source
channel difference just 0.00385/255. Frozen staged full screenshots and
164/164 sampled visible canvas rasters at compact DPR1/2.5 were exact in
software composition. SwiftShader maximum mean screen channel differences
were 0.006 and 0.059/255; the art was much closer to native than the broad
detached/all-CPU policies.

Despite that quality result, three alternating cold/warm startup pairs
at 1536×791 DPR2.5, 25 ms and 20 Mbps did not establish a useful performance
improvement:

| Synthetic compositor | Native cold / warm | Scoped PNG crop hint cold / warm |
| --- | ---: | ---: |
| Software | 2919 / 857 ms | 2898 / 1150 ms |
| SwiftShader GPU emulator | 10702 / 3562 ms | 10233 / 3817 ms |

Warm frame gaps also regressed (software 117→183 ms; emulator 950→1100 ms),
as did early pointer response (software 5→18 ms; emulator 166→1056 ms).
A low-risk visual difference is not sufficient if the measured warm
experience gets worse. Do not ship this diagnostic or change normal
context allocation. These are synthetic results; no physical Windows
improvement is established.

### Receiver CSS crop revisit

The existing independent `shadow=crop` diagnostic constrains the CSS
receiver mask to the penumbra rather than introducing another raster
renderer. Its high-DPI positional/rotated visual fixture passed in the
full regression gate. The verified staged build was then used to compare
the exact same in-page movement route at 1536×791 DPR 2.5, software
composition, two alternating fully-settled cold/warm pairs:

| Moving median | Native cold / warm | CSS crop cold / warm |
| --- | ---: | ---: |
| FPS | 34.30 / 29.35 | 30.15 / 30.20 |
| p95 frame gap | 50.00 / 66.60 ms | 50.05 / 50.10 ms |
| Worst gap | 125.0 / 133.35 ms | 108.3 / 116.7 ms |
| Long tasks per 15 s | 2.0 / 5.0 | 4.5 / 2.5 |

All samples met the frame-count reliability gate and were error-free.
Warm tail latency and long tasks improved, but cold FPS and idle timing
were worse. The result is mixed; retain the native default rather than
interpreting a synthetic improvement in one condition as a fix for the
owner's physical Windows machine.

### CPU-limited pointer sensitivity fixture

A separate warm-cache software Chromium test exercised the same 15-second
in-page pointer route with CDP CPU throttling, rather than treating the
pathological SwiftShader command rate limiter as representative hardware.
At 1.5× CPU throttling the native candidate observed 28.6 idle / 21.6
moving FPS, p95 frame gaps 50.1 / 66.7 ms, and 7 / 11 long tasks. At 2×
throttling it observed 19.7 / 15.5 FPS, p95 83.3 / 100 ms and 49 / 164
long tasks. Both samples passed the frame-count gate and completed the
kitchen presentation. These are workload-sensitivity checks, not a
simulation of a physical Windows driver's graphics or proof of a speedup.
The lower throttle offers a reproducible additional pressure test for
small pointer optimizations; keep normal and accelerated emulator
comparisons separate from it.

### Conservative foreground broad-phase (archived)

A separate prototype precomputed rail envelopes, preserved the original
per-segment front mask, and deferred irrelevant DOM lookups until a source
could actually intersect the pointer. The pure oracle matched 273,534
segment-mask comparisons including near-vertical, edited and edge cases.
Both compact DPR1 and DPR2.5 fixtures matched all 18 actual pointer poses
exactly (including foreground rail rasters, object mask paths, receiver
identity/geometry and pointer bounds). The same 120-step pointer path
made 10,388→4,911 and 10,405→4,880 layered DOM lookups, respectively.
The 60,000-query pure rail test matched all masks and took 2.59→1.73 ms
median in isolation. This does not imply a frame-rate improvement.

In two alternating fully settled warm pairs at 1.5× CPU throttling,
native/prototype moving medians were 20.75/20.20 FPS, p95 75.00/75.05 ms,
and 21/21 long tasks; worst movement gap 141.7/216.65 ms. All samples
met the frame-count gate. The measurable lookup reduction did not
meaningfully improve wall-clock frame pacing under the workload. The
prototype is archived rather than defaulted, and the cycle's full
regression-gated runtime remains unchanged.
