# Single-world renderer: qualification evidence and next steps

The purpose of this branch is an efficient, portable rendering architecture,
not a Windows-specific edition. The currently published site is unchanged.
This document records the December 29 engineering checkpoint; the full
combined candidate must pass its own tests and receive physical-device
feedback before it replaces any existing route.

## Render the scene like a sprite-based game

The existing scene was built from many independently visible canvases and
images. That is expensive under Windows browser compositing and also makes
starting the world and opening several tabs harder. A browser with adequate
graphics hardware may still spend time preparing, copying, blending and
presenting those surfaces. Increasing JavaScript speed alone cannot remove
that work.

The candidate keeps one bounded Canvas2D backing (up to about 2.1 million
pixels), one visible-world frame clock and explicit painter bands. Static
art is captured once in its original projection. An offline alpha-support
proof consolidates plates only when moving an immutable plate across a
live effect cannot change visible ordering. In the kitchen-inclusive bake,
17 plates become 9. The authoring manifest has 180 captured members and
33 explicit live sources; these are painter slots, not 33 canvases.

Native artwork for moving things is extracted as lossless guarded sprites.
Room controllers change pose or state, and the same renderer draws them.
The smaller source rectangles in the optimized painter are derived from
the exact dirty footprint and preserve each original source-to-world affine
mapping. Non-overlapping rectangles prevent double blending of translucent
pixels. Culling is limited to painters whose complete support is unchanged
outside the dirty region.

Background tabs defer initialization before first activation and park at one
backing pixel after hiding. Their animation clock stops. Returning uses the
same retained state and one canvas. We tested explicit long-hidden texture
eviction and rejected it: releasing image references did not release the
browser's private memory fast enough and delayed interactive restoration.

## Structure and ownership

The prototype is deliberately kept in the isolated `labs/world` path until
the renderer is qualified. The authoring engine, original source textures
and public fallback stay independent.

| Responsibility | Current implementation |
| --- | --- |
| Single frame boundary, scene projection, painter dispatch | `labs/world/world.js`, `plate-subrect.js`, `painter-slots.js`, frame queue |
| Room state and native motion | Existing `src/rooms/` motion helpers and focused `labs/world/*` controllers |
| Atlas shape and source anchors | Guarded compact player, desk, fish, stool, blossom and journal helpers |
| Input and accessible actions | Central pointer/action routing, room controllers and keyboard buttons |
| Lifecycle | Visibility-aware initialization and one-pixel parked backing |
| Artwork build | `tools/world_bake.py`, source-proof scripts, static plate merge and compact atlas packing |
| Correctness evidence | Unit tests, same-clock screenshots, real trusted interaction replays, exact stage manifests |
| Actual performance evidence | Native headed browser trace, ten-tab lifecycle and process memory tests |

Once the current candidate is verified on hardware, move the prototype into
a clean `src/engine/world/` namespace without changing its behavior. Split
the large entry into bootstrap and asset loading, projection, frame
scheduling and damage, painter dispatch and input routing. Keep the room
controllers in their existing room-specific modules. These are code
boundaries, **not independent frame loops, canvases or render processes**.
Retain the pinned old route as a recovery option. Do not rewrite or delete
historical experiment branches; consolidate the selected implementation and
document rejected alternatives so development does not bounce between them.

## Evidence already obtained

These are matched hosted browser results, not measurements of a physical
user laptop. A near-60 displayed rate on a hosted machine is evidence of
headroom on that runner, not proof of the user's GPU's actual scanout.

| Experiment | Windows result | Linux result |
| --- | --- | --- |
| Combined glint batching, sparse source crop and safe culling; run 52512943174 | Main-thread busy 2842→2446 ms per 5-second warm movement window (-13.9%); presented 63.7→63.8 FPS; both 2/2 strict gates | Main busy 4437→4061 ms (-8.5%); presented 59.9→59.8; optimized 2/2 gates vs baseline 1/2 |
| Isolated sparse crop/culling, identical bundle and glints; run 52514721719 | Main busy 3489→3468 ms (approximately flat); both 2/2 gates | Main busy 3059→2827 ms (-7.6%); both 2/2 gates |
| Lossless desk/player compact atlases; run 52512094079 | 63.8 FPS both; 2/2 strict gates each | 59.8 FPS both; 2/2 strict gates each |
| Additional native compact effect atlases; run 52512662248 | Main busy 3748→3622 ms; both 2/2 strict gates | Main busy 4149→4010 ms; optimized 2/2 gates vs original 0/2 |
| Integrated optimization and compact desk/player, run 52514496458 | Main busy 2525→2221 ms (-12.0%); both 2/2 strict gates | Main busy 2957→2884 ms (-2.5%); both 2/2 strict gates |
| Matched process memory ten warm tabs, run 52513224781 | Private resident memory 1937→1712 MB (-225 MB, -11.6%) | Approximately flat, 1026→1030 MB |

### Direct comparison with the previous published routes

Run 52518436809 used the exact Pages artifact from the last authorized
deployment (not today's repository HEAD), at 1536×791 CSS pixels and DPR
2.5, with the same trusted CDP input and real presented-frame trace. The
integrated pre-kitchen candidate is one canvas. The old published
`/test/` was in its native fallback, not the retained GPU path.

| Host / metric | Published `/test/` | Published `/static/` | Qualified single-world candidate |
| --- | ---: | ---: | ---: |
| Windows visible canvases | 173 | 140 | 1 |
| Windows movement presented FPS (median) | 62.88 | 62.89 | 63.92 |
| Windows movement p95 interval | 21.63 ms | 22.68 ms | 16.86 ms |
| Windows worst movement interval | 40.88 ms | 33.62 ms | 18.11 ms |
| Linux visible canvases | 178 | 138 | 1 |
| Linux movement presented FPS (median) | 42.78 | 42.83 | 59.80 |
| Linux movement p95 interval | 32.69 ms | 33.22 ms | 19.93 ms |
| Linux worst movement interval | 49.38 ms | 58.21 ms | 26.90 ms |

The Windows host's old routes already presented over 60 FPS on average,
but paced unevenly; the new renderer measurably reduces the tail. The
single-world Windows main-thread busy time in this comparison was about
3813 ms per five seconds, higher than the old split routes (~2837–2867 ms);
the gain is less surface/compositor overhead, not a universal CPU-work
reduction. Linux startup readiness was about 1371–1701 ms for the old
routes versus 817 ms for the new route. Windows startup varied and the
single-world candidate was not faster than both old routes on this host.
The matched comparison against the prior *single-world* architecture
above separately shows a reduction in main-thread work. Neither comparison
establishes the user's physical Windows laptop result.

The old Windows native-fallback moving trace also showed approximately
325 ms UpdateLayoutTree, 71 ms Layout, 75 ms Paint, 138 ms Layerize and
1348 ms Commit inclusive event durations during a five-second measurement.
The single-world trace recorded no Layout/UpdateLayoutTree/Paint events in
that interval, about 0.7 ms Layerize and 996 ms Commit. Conversely,
FunctionCall inclusive duration increased from about 460 to 2659 ms as
the single Canvas2D painter took over the drawing. These categories may
overlap and are **not additive**; no CSS Paint event does not imply that
the GPU did no rasterization. The key measured result is the tighter
presentation intervals and sharply reduced live layer count, with real
CPU drawing work remaining. Future computation reductions should focus
on the actual shared painter rather than adding another compositor.

The sparse submission proof measured 44.1–45.2% fewer submitted source
texels across 48 real pointer positions at high and narrow viewports.
That is not automatically a 44% CPU saving: the paired real trace numbers
above are the measured benefit. A separate exact asset-budget gate counted
47 requested images in the kitchen-inclusive complete stage, approximately
65.6 MB decoded texel bytes. Independent lossless desk/player packing
removed 13.6 MB decoded texels; native effect packing removed another
10.0 MB. Exact pixels with visible alpha reconstruct into the original
cells. Those nominal texel sizes are not the same as actual Chrome process
memory.

Startup is measured from fresh browser profiles using exact stage readiness;
some host cold starts differ sharply from subsequent fresh profiles.
Retain individual ABBA arms. Do not advertise the first cold baseline
outlier as a percentage startup improvement.

## Exact interactions and visual parity

The verified individual sources include the native cherry tree, koi
feeding and linger, frog and turtle, original Daily Dive, TV and Wii,
chair/contact animations, mug and cat, bookshelves, journal, mailbox,
printer, wall clock, telescope, windmill, citadel ripples, orrery, all
three stools and the original fridge/pans. The kitchen runtime
demonstrated the exact four pan movements, original reversible hinge,
auto-close and reduced-motion behavior; full/dirty comparison peak
zero in the focus replay.

The complete combined candidate still needs its own whole-suite gate.
Do not confuse individually verified components with exact combined
qualification. Some original ambient detail, including other kitchen
steam/drink effects and study/greenhouse decoration motion, is still
a migration/fidelity inventory rather than a claim of full parity.

A deterministic full-redraw comparison is the reference. All ordinary
scene pixels retain the existing five-level maximum channel error.
Chrome's antialias coverage can differ in individual *actual current
blossom particles* when drawing a cropped source changes the batch.
A tightly scoped diagnostic reproduced a single pixel on a moving
petal away from a beanbag interaction. The qualification gate may
identify no more than four pixels within the exact current native
ellipse support, maximum difference 12 levels, with identical native
particle states and every exception reported. All other pixels, stale
particle trails, objects, interaction state, and painter order remain
strict. This is not a broad tolerance or a change to the artwork.

## Release gate, not a hardware claim

1. Exact stage hashes and native source proofs; all compact sheets checked
   against their tested original alpha-visible cells.
2. Actual trusted interaction regression in two desktop viewports and
   mobile UI check; fixed-time landmark, source crop and full/dirty checks.
3. True headed browser single-tab and nine-background-tab presentation
   tests, including cold deferred and warm parked documents. Keep
   individual failures and short worst-frame intervals, not averages only.
4. Windows and Linux matched same-host traces. Hosted Mac calibration
   showed stalls even on a minimal Canvas control, and repeated CDP
   device-emulation timeouts. A synthetic failure is not evidence of
   good or bad physical Mac performance; test the user's hardware.
5. Preserve existing live root and all preview routes byte-for-byte.
   A separately staged `/realm/` candidate must contain its own nested
   assets; an isolated preview must not overwrite shared textures.
6. With the user's explicit approval, allow ordinary-use evaluation
   on their Windows laptop and Mac. No intrusive profiler procedure
   required for the first smoke test. Only promote after actual
   responsiveness and visual fidelity are acceptable.

Next priority after combined qualification: a real ordinary-use
cross-device test, rather than piling more unverified optimizations on
the renderer. If a device still lags, identify if the remaining failure
is startup, presentation, or memory load. Target just that pacing path.


## Complete-stage evidence update (2026-12-29)

The frozen complete candidate is commit `e2e39693071362538dc02fefa1549f402098f37f`
and [run 52517604544](https://github.com/Nate27624/Site/actions/runs/52517604544).
The stage archive is artifact 18143242821, SHA-256
`1ad8253230bee1f00273779c825ffcba927630b0625080d86ee870465ec5d378`.
The image count, decoded size and exact atlas proofs above apply to this
complete stage. Its 117 unit checks passed.

The stronger direct comparison used this exact stage in
[run 52519781052](https://github.com/Nate27624/Site/actions/runs/52519781052),
same viewport, input and current published bytes as the prior comparison:

| Host / movement metric | Published /test | Published /static | Complete candidate |
| --- | ---: | ---: | ---: |
| Windows visible canvases (median) | 172.5 | 140 | 1 |
| Windows presented FPS | 62.77 | 62.96 | 63.79 |
| Windows p95 frame interval | 21.38 ms | 21.05 ms | 16.61 ms |
| Windows worst interval | 32.17 ms | 32.19 ms | 18.30 ms |
| Windows main busy per 5s | 2419.73 ms | 2434.00 ms | 3360.63 ms |
| Linux visible canvases | 178 | 138 | 1 |
| Linux presented FPS | 41.56 | 39.89 | 59.81 |
| Linux p95 frame interval | 35.60 ms | 36.37 ms | 19.45 ms |
| Linux worst interval | 56.64 ms | 55.12 ms | 27.34 ms |

The final candidate also passed two strict hosted Windows ten-tab runs
(63.785 FPS median warm movement, 16.915 ms p95), with main busy
2966.79 → 2712.00 ms against the earlier single-world reference.
Linux warm movement 59.93 FPS and p95 19.775 ms, but the strict gate
missed narrowly on some cold/idle intervals (~20.03–20.41 ms against
20 ms). Mac failed both strict trials despite low application CPU: one
433.317 ms gap contained 26 BeginFrames, 22 DroppedFrames, and longest
observed tick 1.793 ms. This is a hosted compositor/scheduling symptom,
not a proved hardware-specific explanation. Physical-device
performance is still unverified.

World replays in the complete stage passed. Furniture completed stools,
greenhouse, desk, journal, mailbox, mugs, shelf and general seats; Wii
strict comparison stopped at one six-level pixel. Independent exact
diagnostic [run 52526719197](https://github.com/Nate27624/Site/actions/runs/52526719197)
ran all Wii states at both viewports and all seven bowling outcomes.
The sole discrepant pixel (510,1127) was on current native blossom
petal 1, not the Wii or seat; no-crop/full was within five levels.
The existing exact blossom classifier independently accepts this
one reported ellipse sample. A further strict test requires identical
petal states across all three render modes and retains the five-level
threshold everywhere else and on the no-crop/full reference.
Independent final printer replay passed at both viewports: slow print,
reload persistence, completion and staying visible for the visit.

The isolated package [run 52519727791](https://github.com/Nate27624/Site/actions/runs/52519727791)
preserved all 1,850 old paths and added 82 new paths, exact hash verification
of all 1,932 packaged files including hidden files. Both ordinary widths
were exercised through the nested route. This was a dry run, not deployment.

### What remains expensive

[Run 52526635374](https://github.com/Nate27624/Site/actions/runs/52526635374)
sampled the exact renderer in two 5-second idle and movement windows per
host using V8 CPU profiling at 1 ms sampling intervals.

* Windows: roughly 2.54–2.64 seconds sampled in native `drawImage`
  per five-second window; `plate` inclusive 2.28–2.57 seconds compared
  with 2.66–2.75 seconds inclusive render/tick. The dominant remaining
  application work is texture submission/drawing, not JS crop math.
* Linux: `paintInBox` inclusive 1.16–1.52 seconds and native
  `save`/`restore` sampled 0.89–1.37 seconds; `plate` 0.64–0.92 seconds.
  These calls may include native renderer synchronization and are not
  additive or GPU execution-time measurements.
* Mac runner: lower application CPU samples but inconsistent callbacks;
  the profiling trace is diagnostic only, not presentation qualification.

The next measured experiment is an optional viewport-resolution immutable
static plate cache: prescale using the exact projection once, submit
integer-aligned 1:1 regions on the same canvas, cap cache allocation and
discard it on hide/resize. It is not enabled on the selected build.
Reject it if visual parity, actual unprofiled presentation, startup
or memory behavior fails; do not compensate by degrading image
quality or adding a new visible compositor. If native draw submission
remains the limiting factor, test a genuinely GPU-textured painter
with shared depth ordering. Conversion to a lower-level language
alone would not remove Chrome's observed native canvas cost.

**Release status:** no existing public route changed. The remaining
meaningful proof is normal-use physical Windows and Mac review, with
the user's permission to publish the isolated preview. Keep the
bookmarked Mac version stable during qualification.


### Viewport-resolution cache trial

[Run 52531739582](https://github.com/Nate27624/Site/actions/runs/52531739582)
passed the exact two-width visual gate (48 pointer positions, strict
five-level parity except reported current blossom samples). The
optional cache retains original artwork, pre-scales static plates once
to viewport pixels, then copies them 1:1 on the same visible canvas.

| Warm ten-tab movement | Uncached | Cached |
| --- | ---: | ---: |
| Windows main busy per 5s | 3034.07 ms | 2392.15 ms |
| Windows presented FPS | 63.775 | 63.825 |
| Windows p95 | 16.585 ms | 16.58 ms |
| Linux main busy per 5s | 3406.915 ms | 2472.08 ms |
| Linux presented FPS | 59.79 | 59.795 |
| Linux p95 | 19.03 ms | 18.425 ms |

Strict presentation gates passed both repetitions of both modes on both
hosts. The cache reduced Windows main-thread busy time 21.16% and
Linux 27.44% against the same uncached unified renderer. These are
matched hosted tests, not physical laptop FPS. Nine high-viewport
cached plates contain 5,480,671 backing pixels (~21.9 MB nominal).

[Lifecycle run 52536531510](https://github.com/Nate27624/Site/actions/runs/52536531510)
reproduced CPU gains (Windows 19.23%, Linux 21.68%). All eight Windows
and Linux browser trials passed the lifecycle and presentation checks:
hidden cache allocation zero; active cache restored on tab return.
Measured ten-warm-tab private resident memory increased ~34.5 MB
Windows and 25.2 MB Linux. The Windows dwell summary was incomplete
because one utility process disappeared during a sample; do not claim
complete dwell evidence. Linux dwell increased 17.1 MB. Tab return
observed ~247→260 ms Windows, ~218→236 ms Linux. Linux paired startup
ready 480→443 ms and first input 57→50 ms. Windows fresh startup did
not run after the memory-summary error; the initial readiness samples
were variable. The Mac job was cancelled before launch.

[Run 52536633963](https://github.com/Nate27624/Site/actions/runs/52536633963)
passed the cached world/furniture interaction suite. The nested Daily
Dive helper used its own copied directory, so the default-enabled
stage must independently verify that route. The normal route
candidate `45533f7b692346ef703b79f817caab8d7607fe10`, built in
[run 52541927633](https://github.com/Nate27624/Site/actions/runs/52541927633),
changes only the cache enable predicate to default enabled. An
explicit opt-out parameter is retained for diagnostics, not a
different platform build. Final default-route replay, matched pacing, startup and isolated packaging are now assessed below. Existing public site remains unchanged.


### Exact final preview, December 29

The default-cached stage (`45533f7b692346ef703b79f817caab8d7607fe10`, artifact 18153941117) passed both complete world and furniture replay jobs in [52541927633](https://github.com/Nate27624/Site/actions/runs/52541927633). Windows strict ten-tab presentation passed 2/2 in both uncached/cached modes; cached warm movement 63.77 FPS, p95 16.665 ms, main busy 2857.445 ms versus 3621.605 ms (-21.1%). Linux cached 59.79 FPS, p95 19.69 ms, main busy 3173.01 versus 3749.535 ms (-15.38%); each mode passed 1/2 strict runs. The cached cold movement p95 missed by 0.01 ms in the other run. Mac's uncached baseline stopped at a browser CDP timeout before the candidate ran; no Mac comparison or physical conclusion.

Exact isolated dry-run [52542559361](https://github.com/Nate27624/Site/actions/runs/52542559361), artifact 18151894789, raw SHA-256 `f9db54e3625fbb07bbe370d450c950f1c911c86124fe04d80e6ae95c72b558f8`. All 1,932 actual file paths and hashes match the manifest, including 1,850 preserved existing paths and 82 new ones. Nested route smoke verified one visible canvas and bounded active cache at both widths. This is not deployed.

[Direct public-route ABCCBA comparison 52547126315](https://github.com/Nate27624/Site/actions/runs/52547126315) uses the exact dry-run package and validates every staged byte before testing (hosted headed Chrome, 1536×791 DPR 2.5, single active tab, trusted pointer motion, actual presentation trace). Reported startup is observed from navigation in this harness; it is not the separately measured fresh startup time from the cache ABBA experiment.

| Hosted measurement | Existing /test | Existing /static | Candidate /realm/test |
| --- | ---: | ---: | ---: |
| Windows visible canvases | 173 | 140 | 1 |
| Windows moving FPS | 62.79 | 62.785 | 63.79 |
| Windows moving p95, ms | 22.225 | 22.78 | 16.585 |
| Windows worst movement frame, ms | 33.34 | 32.05 | 20.30 |
| Windows moving main busy, ms/5s | 2696.14 | 2792.675 | 2959.08 |
| Windows startup, ms | 1675.49 | 1778.01 | 1519.92 |
| Linux visible canvases | 178 | 138 | 1 |
| Linux moving FPS | 39.12 | 37.42 | 59.835 |
| Linux moving p95, ms | 40.23 | 32.38 | 19.685 |
| Linux worst movement frame, ms | 71.15 | 48.96 | 21.05 |
| Linux moving main busy, ms/5s | 3600.275 | 3554.1 | 3493.565 |
| Linux startup, ms | 1743.88 | 1356.29 | 842.43 |

The candidate improves presentation regularity but Windows main-thread work remains higher than the published renderer in this comparison. Idle main busy on Windows is 2771.795 versus 1864.93 ms on /test and 1772.34 ms on /static. Physical Windows still requires ordinary-use review. Owner explicitly selected private testing on December 29. Preserve both existing bookmarks; no public release without a later explicit request.

### Localized petal damage experiment (not part of the preview)

[52553429803](https://github.com/Nate27624/Site/actions/runs/52553429803), exact branch commit `c7e94d69cb6343ba147a552d5d7ffddf0d0538cf`, stage artifact 18157933088 verified by SHA and full manifest. Preserve the original tree and pond-petal painters and timing, but invalidate only the old/new particle footprints between 15 Hz branch-step changes. At two viewport widths, 240 frames with two blossom bursts passed wide-vs-tight maximum channel delta 3, wide-vs-full maximum 5/4. Summed petal damage area 27.78% of wide baseline; overall cached source pixels 97.72%/98.04% (the total scene still contains other animated elements). Hosted Linux movement main busy 2641.225→2361.845 ms per 5s (-10.58%), p95 19.08→18.39 ms, FPS 59.79 unchanged; both modes 2/2 strict. The Windows run stopped during original default-cached baseline tab 5 readiness before testing the candidate. Retry with exact stages and boot diagnostics; do not adopt solely on Linux results. Full world/furniture replay still required before any new release candidate.

### Private qualification update, December 29 17:58 UTC

* Petal retry [52558816599](https://github.com/Nate27624/Site/actions/runs/52558816599) was cancelled after the complete result artifact was uploaded (18159214308, SHA-256 `9edc71217c613e987abf518ad03d2549289dc11b83b58398570caddb72d287d6`). All four ten-tab reports passed, 2/2 strict per mode. Windows warm movement 63.785→63.885 FPS, p95 16.56→16.62 ms, main busy 2436.49→2253.065 ms/5s (-7.53%). Exact frozen world/furniture replay [52564243402](https://github.com/Nate27624/Site/actions/runs/52564243402) passed both jobs.
* Opaque prefix [52564437908](https://github.com/Nate27624/Site/actions/runs/52564437908) was rejected despite pixel-exact dirty parity: Windows main busy increased 2873.07→2971.92 ms (+3.44%); Linux decreased only 2.54%.
* Sparse plate support [52570066317](https://github.com/Nate27624/Site/actions/runs/52570066317): exact stage artifact 18166530340 SHA-256 `17eebda6c8a242b7e221887f37dfbf4c439cd3f676079e52858550c067b0d82f`. Precompute conservative nontransparent source bounds offline for four plates. Across two widths and 96 frames with bursts, pixel-identical to prior stage (maximum channel difference 0); source pixels reduced 11.67%/21.53%. No per-frame readback or additional visible canvas.
  * Windows warm ten-tab movement main busy 2656.035→2503.73 ms (-5.73%), FPS 63.78→63.765; p95 16.585→16.56 ms.
  * Linux main busy 1835.305→1741.325 ms (-5.12%), FPS 59.795 unchanged; p95 18.505→18.58 ms.
  * Strict gate 2/2 for each mode on each host. Exact stage replay [52575077628](https://github.com/Nate27624/Site/actions/runs/52575077628) passed world and furniture; raw artifacts 18169051327 and 18167529388 verified against published SHA-256 digests.
* Additional same-stage viewport qualification [52575493466](https://github.com/Nate27624/Site/actions/runs/52575493466) passed all eight strict trials, headed Chrome, ten tabs, verified raw result digests. Warm movement actual presentation:
  
| Hosted viewport | FPS, trials 1/2 | p95 ms, trials 1/2 |
| --- | --- | --- |
| Windows 1920×1080 DPR1 | 63.79/63.79 | 16.09/16.05 |
| Windows 390×844 DPR2.5 | 63.77/63.77 | 16.47/16.43 |
| Linux 1920×1080 DPR1 | 59.80/59.79 | 17.88/17.67 |
| Linux 390×844 DPR2.5 | 59.80/59.79 | 17.38/17.37 |

Portrait is browser emulation, not physical phone/touch validation. Mac qualification and physical Windows confirmation remain outstanding.
* Tree branch-step cache [52575278417](https://github.com/Nate27624/Site/actions/runs/52575278417) rejected at visual frame 48, width 1536: three pixels above existing five-channel-level limit (peak 6), no scoped petal exception. Do not relax parity to include experiment; comparison skipped.
* Latest qualified private stage: sparse, runtime commit `c533824e2455efe73b22a85bc66a395d092281fa`. Direct cumulative comparison with initial uncached renderer is in progress; do not add percentages across separately paired jobs. No public deployment.
