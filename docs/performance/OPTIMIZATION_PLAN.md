# Rendering optimization experiments

Do not promote a change based solely on fewer canvases or backing-store pixels.
Use the normal-motion fixed-duration benchmark on the same machine and release
artifact, and compare actual interactions and visual registration. Preserve the
main waterfall, pond fish, player motion, room details and reduced-motion
behavior.

## A. First separate browser startup from sustained rendering
- Compare the bundled, revisioned production output with the equivalent
  unbundled refactor and deployed v249. Measure first content, room ready,
  long tasks, cold/warm transfer and repeated frame gaps.
- Keep scene route classification before first paint. Do not fetch the old
  legacy scene assets on the canonical layered route.
- Start independently cacheable approved artwork in parallel, prioritize raw
  house, and keep the existing progressive initial-paint budget. Do not block
  interaction while purely cosmetic artwork is decoding.

## B. Static compositor surface count
The earlier Chromium trace was dominated by Canvas2D shared-image resource
production, not the JavaScript animation callback. The compact renderer
reduced backing pixels but still presents roughly 170 stage canvases.

First implement a safe, disabled-by-default experiment:
1. Register explicit static or eligible-idle paint policy per visual. Do not
   infer staticness from an unchanged first frame. Exclude manually painted
   frog/turtle, TV, seating overlays, water, particles and moving vines.
2. Group only static layers whose original z/DOM ordering can be maintained.
   A later layer may move to the earlier z band only if it has no overlap
   with intervening nonmembers. Preserve same-z tie order by inserting before
   the first member. Keep transformed, host-following and layout-editing
   layers out until their geometry contract is validated.
3. Keep original masks and hit-test sources alive but non-visible. Preserve
   independent selection, foreground rail windows and player depth. On
   activation, geometry changes or any visibility difference, invalidate the
   affected batch and restore originals before repainting.
4. Match the current backing density instead of allocating 2× buffers on a
   compact device. Optionally decode settled group copies into images in idle
   slices and exchange only after decode completes; never expose a blank group.
5. Evaluate actual visible canvas surfaces, memory proxies, first interaction
   frame, startup and sustained frames. If it regresses any case, leave the
   feature opt-in or remove the experiment.

The existing `batch=1/2` code is experimental and groups few members; it is
not a verified speedup. Start with explicit safe room bands, not global
flattening. Kitchen static parts require separate local coordinate and z-order
tests because its panes, pans, stools and controls move independently.

## C. Player depth and input
- Profile the isolated player occlusion controller under real movement.
- Reuse alpha planes and retained rail crops for unchanged layouts. Avoid
  repeatedly reading unchanged geometry on every pointer event.
- Never reuse stale pixels for a moving branch, seat, rail or chair pose.
- The free pointer is already composited on the compact renderer. Preserve
  this path and the seat/exit handoff.

## D. Acceptance
- Three cold and warm runs per revision, identical viewport and motion. Extend
  windows to 15s if too few samples; report all runs (median and worst), not
  only a favorable run. Separate actual hardware measurements from headless
  reproduction.
- Actual artwork visual comparisons plus the interaction suite and production
  build, including touch, reduced motion, depth, all authored room reactions.
- Do not call the site smooth on the user's Windows laptop until measured
  there. A test candidate stays separate from the live site until its release
  gates are met.


## E. Kitchen ownership-map experiment

The canonical kitchen still reconstructs its original SVG rig before mounting
the newer bistro. The initial experiment baked just the ownership raster
before evaluating a larger lossless sprite atlas. The 900 × 730 owner PNG is roughly 59 KiB and
is generated from the exact Chromium native extraction, not new artwork.
With `?kitchen=owner`, it skips per-shape SVG geometry queries and mask
rasterization, while preserving native pigment extraction, rail finish,
all 128 objects and the editable diagnostic route. Missing/malformed
cache data falls back to the native path. The build validates the cache's
source and PNG fingerprints; regenerate using `python tools/bake_kitchen.py`
after changing owner-source geometry. `--full` additionally emits the
opt-in prepared-rig atlas and metadata described below.

The standalone browser parity check compared all 128 sprite canvas
serializations, the base/room images, every one of the 657,000 ownership hit
coordinates, and missing-cache fallback. All matched. In two observed,
CPU-contended isolated runs, native preparation was 1,436 / 2,810 ms versus
752 / 1,066 ms with the owner cache. This is not whole-page startup or
Windows hardware performance. The experiment remains opt-in pending a
repeated same-artifact cold/warm comparison:

```shell
python tools/benchmark_scene.py --root dist --profile windows --trials 3 --duration-ms 15000 --output results/native
python tools/benchmark_scene.py --root dist --profile windows --trials 3 --duration-ms 15000 --query kitchen=owner --output results/owner
```

## F. Paint-driven depth and cropped dynamic surfaces

The player now snapshots visibility once per placement, reuses the unchanged
authored contact model, and avoids querying layout for each trial shadow
projection or particle sample. The pure comparison checks original results
across the authored floor and obstacle grid.

Additional opt-in experiments:

- `depth=watch`: when a registered source canvas actually paints, request
  a fresh cursor/rail mask if that source currently intersects the pointer.
  Untracked dynamic sources and actual tree sway remain live. In a deterministic
  one-second stationary mask fixture, the identical books silhouette was
  redrawn 15 times rather than 63; actual moving tree and rail checks passed.
- `paint=retain`: retain fourteen reviewed static/finite-impulse visuals after
  their final pose. The portal, mailbox and flywheel still activate and return
  to exact pixels; continuous fish/water, printer, cat and foliage still paint.
- `pond=split`: keep the bank's original full hit-space and separate a
  470 × 130 animated crop. Create the full flying-pellet surface only while
  food is in flight; the falling ribbons, crest and bank art are unchanged.
  The dirty surface area falls by 67.9%, and pixel comparison on the composed
  full pond gave a 0.0046/255 mean RGB error (max 2). Feeding still passed on
  desktop and touch. This is a surface-area observation, not a measured FPS
  improvement.
- `preload=art`: start low-priority atlas fetches in parser order, leaving the
  raw house's existing high priority untouched. Use the exact same content-hashed
  asset URLs so neither preload nor a second room causes duplicate downloads.
  Evaluate it with a cold simulated network and compare to warm-cache startup.

Run `tools/compare_scene.py` for alternating sequential A/B rounds (avoid
concurrent tests). Additional latency/throughput arguments are synthetic
conditions on the local uncompressed server. Use `tools/trace_scene.py` to
identify renderer and compositor event costs in a short **instrumented**
diagnostic after untraced benchmarks. Complete-event trace durations are
inclusive and overlap; don't sum them into a wall-clock total.

If sustained rendering remains inadequate, prioritize measured expensive
surfaces: for example, the garden railing's large fixed timber canvas plus two
small moving leaves, or static kitchen composition. Preserve the same visual
z-order, editable transforms, alpha hit sources, and foreground rail window.
Do not group blindly across mutable furniture, moving plants or the TV screen.


For startup-specific interaction latency, `tools/profile_startup.py` records
the first moment the original pointer responds to a synthetic move once the
raw house is usable, alongside house/room/kitchen/furniture readiness and
long-task durations. It deliberately adds one early pointer event and is
therefore separate from passive startup/steady-state benchmarks. The
`furniture=async` experiment encodes the exact authored PNG sprites using
asynchronous blob encoding (retaining live URLs for masks) rather than blocking
the startup thread in data-URL encoding. A same-pixel comparison and actual
interaction checks are necessary before promotion.

A second opt-in experiment, `furniture=baked`, precomputes the same five
native-generated pixels at build preparation time and uses ordinary HTTP image
decoding at runtime. The initial PNG-based trials used 914,780 bytes of
optional staged art; the later lossless WebP version uses 433,258 bytes.
No default requests change. Measure complete cold/warm readiness and frame pacing, not
only the furniture-ready mark. Do not default it without a paired comparison.

The first three-round synthetic Windows-profile Chromium comparison found
mixed steady-state results and a material cold readiness regression against
v249. No default performance promotion was made. Four instrumented traces
show software DrawQuad and Canvas2DResourceProviderSharedImage resource
production dominating inclusive event times. Chromium reported software-only
2D canvas and compositing, so these findings identify a pressure point but
are not actual Windows GPU measurements. Main stays unchanged until
acceptance is supported by exact-build visual and performance checks.

Additional isolated compositor experiments:

- `prime=visible`: withhold each blank native canvas display surface until
  its first actual draw, without changing its geometry, registration or paint
  ordering. The ordinary hidden state is preserved. Compare early pointer
  response as well as complete room readiness.
- `surface=image`: progressively replace only stable visible display
  canvases with native PNG snapshots. Keep the original canvas for hit/depth
  sources, never resize it, restore it before activation/visibility change
  and in editor mode, and never combine with the batching experiment. Compare
  normal-motion screenshots, exact source pixels, and compositor traces.
  Async PNG encoding can itself cause extra costs; don't assume a win.

Diagnostic query routing has a dedicated unit test to keep these flags from
silently falling back to the legacy route.

Further isolated experiments:
- `kitchen=prepared`: pack native base, room and 128 original sprite images
  in one lossless atlas with exact provenance. Preserve the owner hit-map and
  independent editable canvas sources. Test complete rig startup (not only
  extraction time) because extra transfer and decode can outweigh CPU savings.
- `batch=live`: contiguous eligible z runs only, retain original source
  canvases, compose changed regions from exact current source pixels. Nonmembers,
  CSS-animated objects, host-following surfaces, moving overlay barriers and
  editor are excluded; original canvases restored on layout change.
- `prime=budget` and `prime=adaptive`: cap initial work by CPU elapsed time,
  number of layers, and backing pixel area, using smaller batches after recent
  input. Adaptive also hides blank surfaces until first paint. Direct reactions
  are never deferred; default six-millisecond first-paint behavior is unchanged.

### Early-input startup comparison (three paired rounds)

Synthetic Windows-selected Linux headless Chromium, 1366 × 768. 30
error-free cold/warm samples across v249 and four isolated candidate
variants. The startup probe actively moves the pointer once while loading,
so it is not directly interchangeable with the passive comparison.

| Exact stage Z3 variant | Cold / warm complete ready (median ms) | Cold / warm input response (ms) | Cold / warm worst rAF gap (ms) |
| --- | ---: | ---: | ---: |
| Live v249 baseline | 10800 / 10072 | 372 / 288 | 1233 / 1217 |
| Refactor, native | 8216 / 10106 | 193 / 233 | 717 / 1100 |
| First-paint visibility | 10402 / 5152 | 216 / 196 | 883 / 817 |
| Parser art preload | 10350 / 14520 | 489 / 433 | 700 / 1550 |
| Prepared furniture | 9540 / 7876 | 102 / 157 | 1067 / 1183 |

Host load varied materially between trials; compare paired round changes,
not just the medians. Native complete readiness changes were mixed;
visibility had slower paired cold readiness but favorable warm response.
Preload was unfavorable on paired cold and warm readiness and input
response. Prepared furniture had favorable paired readiness and early
input in both cache modes, but a worse paired warm maximum gap and added
roughly 0.83 MB of cold transfer. Recheck with network simulation and
steady movement before promotion. No default flags changed; actual Windows
Chrome GPU acceleration and frame pacing are not established here.

The local real-device capture records startup resource totals at the actual
ready boundary and rejects backgrounded or resized sampling windows. A
headless test reached the expected JSON download and exercised both
15-second windows, but its software renderer was still converting legacy
kitchen surfaces after the 30-second test. That is a useful hypothesis for
the immediate post-startup lag, not evidence about physical Windows.

Later source-preserving presentation experiments:
- `surface=bitmap` creates an immutable ImageBitmap presentation of a
  settled source canvas (without PNG encode/decode), preserving source
  geometry and paint invalidation. If unsupported, keep original canvas.
- `fallbody=crop` displays only the waterfall body's existing nontransparent
  x=33..258/y=77..depth raster with the same transform pivot and full scene
  projection. Do not change the animated flow, water speed or crest.
These must pass actual decoded source pixels and multiple viewport geometry
before benchmarking, and remain separate options until measured.

`kitchenPresent=idle` defers legacy kitchen PNG conversion until the original
room/furniture are ready and there is a genuine idle opportunity. Recent
pointer input pauses encoding/installation rather than forcing a 400ms
timeout during active movement. Source canvases stay valid throughout;
legacy conversion remains the default unless measurements justify a change.

### Surface-presentation comparison (stage AA2)

24 error-free cold/warm trials, three alternating pairs per isolated mode,
software Linux Chromium with Windows-selected profile. Fixed 3-second wait
after scene readiness, then 10-second idle and movement windows.

| Mode | Cold / warm idle FPS (median) | Cold / warm moving FPS | Cold / warm moving p95 gap (ms) | Visible canvas count |
| --- | ---: | ---: | ---: | ---: |
| Native | 15.1 / 11.9 | 7.5 / 9.1 | 300 / 250 | 163 / 163 |
| Live dirty compositor | 14.8 / 16.1 | 9.5 / 10.8 | 216.7 / 183.5 | 108 / 106 |
| Static image snapshot | 10.5 / 11.3 | 11.6 / 7.9 | 166.6 / 216.7 | 142 / 144 |
| Skip kitchen conversion | 13.0 / 16.6 | 10.3 / 8.0 | 233.3 / 250 | 179 / 180 |

Several kitchen-canvas motion samples had fewer than 60 frames, so that
comparison is inconclusive. Live batching reduced visible canvases by 34–35%
and favorable paired moving p95 by 28% cold / 21% warm. However, its paired
cold completion was 66% worse; image snapshots had an 84% paired cold
completion regression and worse cold idle pacing. Host variability and
initial presentation work make startup outcomes unsafe for promotion.
The next stage separates all scene readiness from group/snapshot creation,
tests idle-only kitchen presentation and bitmap-backed snapshots, and
retains every original interaction/alpha source. No physical Windows
60 FPS claim or production default change follows from these samples.

### Matched default artwork gate (AA5)

Four actual staged comparisons with v249 at 1366×768 (light),
1440×900 (detail), 390×844 portrait (light), and 1920×800 ultrawide
(detail) all preserved every original visual ID, bounds and depth,
and every stage control's geometry. Mean absolute RGB deviations were
0.139, 0.114, 0.070 and 0.075 out of 255; fewer than 0.43% of screen
pixels differed by more than 10 in any channel. Inspected differences
were concentrated in the existing animated portal, ivy and clock
pendulum (phase differences). The full house and sky composition remain
visible across the four ratios. This is a default visual regression gate,
not proof that every interactive trajectory or optional optimization passes.

Offline lossless re-encoding of the exact native PNG caches produced bitwise
equal decoded RGBA in the encoder's check, reducing five furniture assets
from 914,780 to 433,258 bytes (52.6%) and the kitchen atlas from 2,451,473
to 1,581,328 bytes (35.5%). Browser-native equality and deterministic
regeneration remain the format promotion gate; no resolution reduction
or lossy compression is used.

Browser verification exposed a real format pitfall: although offline WebP
RGBA was byte-identical, Chromium's ordinary Image/default-bitmap decode
rounded semitransparent colors differently from PNG. A controlled raw
canvas test found **zero** RGBA changes using
`createImageBitmap(blob,{premultiplyAlpha:'none',colorSpaceConversion:'none'})`
for both the kitchen atlas and sofa. Stage AA6 used this exact
decode before native canvas cropping; furniture re-encoded the exact bitmap
to a PNG blob for the existing DOM mask contract. Measure the resulting
compute/transfer tradeoff rather than assuming the smaller cache is faster.

The separate `batch=live-dirty` candidate keeps the same safe z-run groups
as `batch=live` but avoids uniting distant source changes into a giant dirty
rectangle. It merges overlaps and nearby small regions, bounds the region
count, and copies only the integer intersection of each source backing
canvas and the dirty world-space rectangle. Counters distinguish source
copy count, copied backing pixels and composited dirty pixels. This must
match the live-batch source RGBA checks before any performance comparison.

House visibility assignments now skip unchanged DOM attributes and class
values, reducing unnecessary observer work when independent furniture
decodes finish. A separate `prime=parserraw` diagnostic preserves the
parser-requested raw house during its own pending decode (the player still
waits for verified foundation readiness). Test delayed image loading,
source visibility and actual pointer startup before defaulting that behavior.

`prime=lazy` creates each registered source canvas's 2D context on first
actual paint or hit access rather than during the 100+ sprite registrations.
`prime=lazyvisible` also withholds blank display surfaces. Both retain original
canvas dimensions, alpha sources and first paint order. This is separate from
the adaptive paint budget and first-view raw-house experiment.

### Constrained-network startup comparison (AA5 PNG vs AA6 WebP)

42 error-free samples, three alternating cold/warm rounds for each mode,
synthetic Windows-selected Linux Chromium with 25 ms latency and
20,000 kbps throughput. Native AA6 is the comparison anchor. At this stage
the two exact cache formats were compared as separate artifacts.

| Mode | Cold / warm ready (median ms) | Cold / warm input response (ms) | Cold / warm worst gap (ms) | Cold transfer bytes |
| --- | ---: | ---: | ---: | ---: |
| Native | 13939 / 8153 | 44 / 218 | 1333 / 1217 | 3597335 |
| Furniture WebP + native blob | 13759 / 7010 | 44 / 152 | 1033 / 833 | 3948125 |
| Furniture direct PNG | 10151 / 8316 | 82 / 125 | 783 / 1717 | 4428868 |
| Prepared kitchen WebP | 13732 / 10707 | 101 / 17 | 1450 / 1117 | 5075543 |
| Prepared kitchen PNG | 7167 / 8097 | 141 / 13 | 1017 / 1533 | 5944909 |
| First-paint budget | 13877 / 5184 | 117 / 125 | 1267 / 1200 | 3597335 |
| Adaptive with visibility | 13649 / 8663 | 155 / 141 | 1033 / 1667 | 3597335 |

PNG caches gave favorable paired complete-readiness observations in both
modes, but warm maximum gaps and some cold early-response observations
were worse. The WebP variants did not establish a whole-startup advantage
despite their smaller transfer; exact furniture decode required re-encoding
to keep the DOM mask contract. Budget-only improved paired warm readiness;
adaptive was mixed. Retain direct PNG caches in the next experimental
candidate rather than duplicate both formats in the repository. Recheck
combined candidates and fixed-duration movement, with actual Windows
hardware still unverified. No default performance flag is promoted by this
synthetic comparison alone.

### Combined visual gate revealed a presentation regression

A reduced-motion combined AA6 preview using live batching, exact prepared
assets and waterfall cropping matched source geometry except the intended
waterfall display rectangle, but its art-space group presentation softened
fine texture edges at fractional screen scales. About 5% of pixels differed
by more than 10 in any RGB channel versus the original (default art A/B
was under 0.43%). It also hid the original keyboard-focusable printer
status canvas from the control inventory. This is **not** acceptable visual
quality or accessibility and blocks promotion of the art-space live backend.

The next candidate excludes any source carrying real focusable/control
semantics. The printer remains visible and keyboard-operable. Separate
`batch=live-screen` composes the same safe z-order runs using their actual
screen rectangles at device-pixel resolution; this avoids a second
fractional scale of a broad art-space texture. Compare real artwork and
control inventories at matched scales, not just RGBA inside a source group.

### Idle alpha-plane warming (next diagnostic)

`depth=watch-idle` adds an idle-only alpha-plane prewarming policy to
`depth=watch`, without changing hit geometry or how an uncached source is
sampled. Existing warm-up work calls canvas readback on background image
planes even while the room is loading; the experiment waits for the room,
furniture and kitchen presentation to finish, and for actual input silence
and spare idle time. It resumes after silence, with a timeout only after a
longer quiet interval. This is not a cache prerequisite for drawing the
pointer: missed or deferred planes still use the existing direct stencil
path. Validate both mask behavior and early-input timing in an actual
browser before considering it as a default.

### Complete-scene readiness and cropped exhaust

The first room-paint mark remains useful and historically comparable, but
a late host image can cause another registered surface to become visible
after that mark. A separate `realm-scene-painted` mark now waits for the
foundation pieces, all prepared furniture, the mounted kitchen, and the
first paint of every then-visible registered visual. The device measurement
waits for this full-scene mark, rather than calling an early visible frame
complete. The delayed-rocket test covers the distinction. Asset failure
does not silently count as a successful full load.

`preload=accent` targets only the previously inline but now independently
cacheable accent atlas, with normal fetch priority. Compare it separately
against the default and the older all-art low-priority preload; a shorter
request waterfall is a hypothesis, not an established startup speedup.

`effects=rocket-crop` restricts the existing animated exhaust surface
(473 × 166 authored pixels) to a conservative 180 × 92 source rectangle
without changing the host rocket, effect trajectory, shading, drawing
density, or original rotation pivot. The native and crop routes are
compared at the same seven animation phases, including raw RGBA differences,
no nontransparent source pixels outside the crop, compact/detail density,
edited rotation and reduced-motion visibility. Direct crop rasterization
can change the unpremultiplied RGB of very faint pixels by many levels;
the compact trial measured identical alpha and at most one premultiplied
8-bit channel level at every sampled phase. Two-times detail rasterization exceeded the strict one-level source-over
bound in one sampled phase (max four channel levels on a few pixels).
The experiment is consequently restricted to **compact only**, and even
an explicit option on detail retains the original native full canvas.
The final check bounds source-over light error for every possible
background using black and white endpoints; the compact mode must pass
every phase, and detail must preserve the full native surface. The
expected compact backing-pixel reduction is 78.9%; this is not yet a
frame-rate result, and the option is not a default.

### Screen-space batching did not pass the artwork gate

The original, sparse, and screen-space batch modes all passed their source
composition, keyboard printer, TV, pointer and editor-restoration tests.
That is not the same as faithful final presentation. In an actual
same-artifact fixed-clock desktop/portrait comparison at 1366×768 and
390×844, screen-space batching retained all original control geometry and
accessibility but changed 5.02% and 2.82% of screen pixels by more than
10 RGB channel levels. Enlarged library, greenhouse and study samples
showed softer original rail, textile, and adjacent texture edges. **Do not
promote any of these grouping backends to the normal route.** The earlier
canvas-count and headless frame-time improvement is insufficient to trade
away crisp authored art.

The separate non-batching combination (paint-driven/rectangular depth masks,
retained finite visuals, split pond, cropped waterfall body and exact PNG
prepared kitchen/furniture) kept original control geometry and all existing
visual registration except the deliberately cropped transparent waterfall
body. It added the two documented pond surfaces. Desktop RGB mean
absolute differences were 0.19/0.21/0.18 out of 255, with 0.64% of pixels
over 10 channel levels. Portrait differences were 0.78/0.78/0.48 and 2.78%
over 10, concentrated in the much taller waterfall's subpixel stripe
sampling, the pond animation phase, and existing portal effects. Matched
full screenshots and close-ups showed the same crisp kitchen, furniture,
rails, smooth waterfall outline, and full house/sky composition without
visible cutoffs. This is a visual prerequisite for the next paired
startup/steady comparison, not evidence of a speedup yet.

### Alternating early-input startup trial (AA10.8)

A fresh same-machine software Chromium comparison used the synthetic Windows
profile, 25 ms network latency and 20 Mbps download; three alternating
cold/warm pairs for each variant, 36 error-free observations. The original
v249 and the refactor-native artifact were both retained as control builds.

| Mode | Cold/warm complete readiness (median ms) | Cold/warm first pointer state response (ms) | Cold/warm largest startup RAF gap (ms) |
| --- | ---: | ---: | ---: |
| v249 baseline | 12675 / 15589 | 181 / 149 | 1383 / 1633 |
| Refactor native | 22137 / 15071 | 192 / 377 | 2400 / 1767 |
| Exact safe rendering options | 15061 / 12506 | 97 / 424 | 1717 / 1317 |
| Safe + direct prepared PNG furniture/kitchen + idle kitchen presentation | 8772 / 5845 | 92 / 34 | 617 / 900 |
| Prepared + adaptive first-paint budget | 14174 / 7385 | 63 / 51 | 1900 / 833 |
| Prepared + budget + critical accent preload | 11450 / 11077 | 184 / 68 | 950 / 1167 |

The prepared combination was the strongest median candidate: about 31%
less complete-readiness time cold and 63% warm than the v249 comparison;
early pointer state response and longest frame gap also improved. However,
cold measurements were highly variable: the three prepared cold values
were 6.81, 26.70 and 8.77 seconds. This is not a guarantee, and the browser
was software-rendered Linux rather than physical Windows. The refactor's
native path has a substantive cold-start regression in this fixture. Do not
release it as the normal compact path merely because its code is cleaner.
Budget and accent preload are not promoted from this trial.

The native PNG cache candidate increased cold transfer by 66% versus
v249, so the next lossless recompression trial reduces seven generated
cache files from 3,425,776 to 2,611,643 bytes (23.8% smaller total, 814,133
bytes saved). The encoder compares every RGBA byte offline, preserves
dimensions, and refuses metadata-bearing inputs rather than discarding
color information. Regeneration uses the same pinned PNG compression
routine. Browser-native prepared rig, owner hit and furniture equality
are the promotion gate; follow with actual 30-second idle/movement
comparisons. No lossy WebP, image resizing or art replacements.

### Sustained-motion comparison (compressed PNG candidate, pre-preset)

All 30 fixed-duration samples were valid and error-free: three alternating
cold/warm pairs for each of five variants, 30 seconds idle and 30 seconds
moving at 1366×768, with 2 seconds after readiness before the idle window.
The browser remained software-rendered Linux Chromium with the Windows
profile, not an actual Windows laptop.

| Mode | Cold/warm idle FPS | Cold/warm moving FPS | Cold/warm moving p95 gap (ms) |
| --- | ---: | ---: | ---: |
| v249 | 11.0 / 12.9 | 7.3 / 5.2 | 316.6 / 399.9 |
| Native refactor | 10.8 / 11.0 | 6.2 / 8.6 | 366.6 / 300.0 |
| Safe rendering | 12.7 / 8.5 | 8.7 / 8.3 | 283.4 / 333.2 |
| Safe + prepared caches + idle kitchen presentation | 13.4 / 11.6 | 6.9 / 7.1 | 300.1 / 316.7 |
| Prepared + idle depth-plane warming | 11.5 / 9.7 | 10.2 / 7.1 | 250.0 / 349.9 |

The idle-depth variant preserved source appearance and had the strongest
cold moving median (+39.7% versus the original), a 36.5% higher warm
moving median, and better moving p95 gaps. Warm idle FPS was 24.8% lower;
results vary substantially and the candidate retained more canvases because
the idle kitchen presentation had not finished its PNG-to-image conversion.
The isolated safe rendering options also favor moving performance, but
do not resolve cold-start preparation cost on their own.

This motivates the compact preset (prepared lossless PNGs, reviewed safe
render options, idle depth warming and input-sensitive kitchen presentation).
A small subsequent change eliminates the unnecessary second idle callback
when an image has already decoded and the user is still quiet, so idle
conversion can finish sooner; it still waits after fresh input and never
replaces a canvas while the tab is hidden. Final artifact measurements must
validate that policy and warm idle behavior. The detail renderer keeps
its existing policies, and `perf=native` gives a same-density rollback.
Do not infer 60 FPS on physical Windows from these software diagnostics.

### Prepared display images for the compact kitchen

The compact device report showed that the identical canvas-to-image
conversion still had 30 of 36 pieces outstanding after its 15-second idle
and 15-second movement windows. The steady experiment similarly ended
with roughly 28 extra visible canvases compared with the original
settled presentation. This is a concrete remaining bottleneck, not a
reason to blur or batch the original artwork.

The next candidate packs the exact native PNGs of the 35 immutable visible
legacy kitchen pieces into a single 389,738 byte asset, fetched only after
the complete-scene mark and at low priority. The one right-ivy piece whose
pixels are tapered by the bistro still uses native encoding. Loading the
pack replaces expensive runtime canvas encoding with async decoding; up to
three prepared swaps share a quiet opportunity, with fresh pointer or
keyboard input interrupting installation. Source canvas dimensions,
original style/stacking, source handles and native fallback are preserved.
The pack has explicit membership/hash provenance from the original atlas
and bistro source, and the final browser check must compare every PNG to
its native canvas and verify edited ivy/absence fallback. This is a
post-ready transfer, not an assertion of free startup bandwidth.

Browser verification of this pack passed: all 35 decoded individual PNGs
matched their native prepared sprite canvases byte-for-byte in Chromium;
the missing-pack fallback remained available. In the focused compact
reduced-motion test, all 36 visible pieces settled, 35 from the prepared
pack and one from native encoding (the separately tapered right ivy), with
zero skipped. The complete-scene mark was 8.44 seconds and the presentation
finished at 23.37 seconds, about 14.93 seconds later. The earlier
non-packed 30-second user-motion fixture still had 30 pieces outstanding,
while a later packed diagnostic had 27 converted after its 30-second
sample. These are individual variable headless observations, not a
controlled speed comparison. Final steady benchmarks will measure the
exact promoted artifact again.

### Device-neutral presentation policy (experimental)

The early renderer currently uses the same codebase and artwork but selects the
compact preset for Windows and narrow coarse-pointer touch devices. The
`render=adaptive` opt-in instead chooses once per visit using the initial
physical viewport pixel budget (`innerWidth * innerHeight * devicePixelRatio²`)
and the existing narrow-touch criterion, irrespective of the OS string.
The provisional 5.5-million-pixel boundary is a hypothesis, not a measured
universal performance threshold. It is deliberately off by default. Explicit
`render=detail` and `render=light` overrides and existing default behavior remain
unchanged. The decision is exposed through `data-scene-render-reason` and
`data-scene-render-pixels` for local inspection. Resizing never remounts or
reinitializes the scene in the middle of an interaction. Native device results,
visual fidelity and measured frame pacing must justify any eventual promotion.
