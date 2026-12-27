# Sprint 6: December 27, 2026

Target: a smooth shared site on the actual Windows laptop by Friday,
January 1. No production change or claim of physical 60 FPS until verified.
The preferred isolated test artifact remains `383e47980e0d` at
`a4e9433d747cce4d0f20317fe9854757708f05e4`; live and prior test links are
unchanged. No resolution or animation-frequency cuts.

## Severe-stall recovery while Daily Dive is open

[Windows Chrome run 52112389069](https://github.com/Nate27624/Site/actions/runs/52112389069)
passed corrected actual menu continuity fixture on the isolated guard
artifact `62c5c4502202`. The test distinguishes the scene player from
the actual shadow-root menu avatar. It first initializes the trusted scene
pointer, opens the menu, observes active retained presentation with all
300 native sources hidden, injects eight test-only stalls, then observes
native fallback approximately 2.685 s after activation. The guard
accumulated four gaps totaling 1312.4 ms; the menu and actual guide
remained visible. All 300 native sources were restored, the guide never
lost visibility in recorded states, and closing the menu restored the
normal scene player. No JS errors. Guard remains opt-in, not a performance
gain or a selected runtime. Earlier false-negative fixtures sampled the
deliberately suppressed scene cursor instead of the menu avatar.

Raw summary: `results/hosted-windows-stall-menu-continuity-20261227.json`.
CI artifact 17977029680 SHA256
`ab6452e1ce8f575f1c11f4329c5b2294dfb9cf0be39d81c2afeb7eaaa2cf66a9`.

## Instrumented exact native and retained path trace

[Windows Chrome run 52112654543](https://github.com/Nate27624/Site/actions/runs/52112654543)
used the exact preferred runtime in two independent hosted Windows OS
visits, Chrome 159, 1536×791 CSS and DPR 2.5. Native test used ordinary
Chrome with software composition and settled kitchen; retained test used
explicit forced SwiftShader WebGL with the graph active. All 72 trusted
scheduled sources per arm matched exactly. Producer p95 drift differed
(20 vs 145 ms), so do not claim paired input latency superiority or
hardware FPS. Instrumentation itself adds work, and hosts are different.

Native trace: 86,008 software-compositor quad draws across 389 display
draws (about 221 quads per display draw), 5.452 s inclusive quad drawing
in a ~6.47 s interval. Renderer main-thread script duration 0.609 s.
Retained: 4.311 s inclusive WebGL GPU-process events, 4.554 s inclusive
command-buffer flush, 1.828 s inclusive finish-paint, 0.217 s
main-thread script in ~6.98 s. These are nested or overlapping intervals,
not additive. The largest named retained JS self sample is
`texSubImage2D` (85.35 ms), consistent with source-upload overhead.
The retained path produced 15 world draws, 776 changed source uploads,
5,884,051 uploaded pixels, 349 incremental geometry transfers and
375,088 geometry bytes in the window. The native path confirms the
browser compositor remains the main structural cost, not ordinary JS.
Retained command traffic remains a concrete optimization target even
though upload and fill cost still dominate.

Raw summaries: `results/hosted-windows-{native,retained}-trace-20261227.json`.
Native artifact 17977566766 SHA256
`2ab75e57d9bc75d02420a5b8431c9b3c74813480ee93cec77182de0e1e1873ef`;
retained artifact 17977498173 SHA256
`6f3166634542b808887bcfaa722b510c32cdcbb574ee76db0cc00819e4b9cb6d`.
Archives include Chromium traces and JS CPU profiles. No production change.

## Held geometry submission coalescing; compositor inventory limits

The isolated same-pixel geometry merge experiment (runtime
`6d8add52cd00`) passed pure 200 seeded full-array equality cases, all
73 units, and completed three paired Windows software-GL workload rounds
against exact selected CPU. [Run 52115937676](https://github.com/Nate27624/Site/actions/runs/52115937676).
Moving world submissions/s 1.72→1.62, 1.55→1.75, 1.55→1.76; moving
callback p95 1062.5→1078.2, 1484.3→1500, 1000→1468.8 ms. Moving
geometry bytes/draw increased ~12–17%; activation was slower in all
three pairs. Frozen screenshot capture timed out before visual or trusted
interaction qualification. This is not evidence of a visual regression,
but performance evidence does not justify pursuing promotion. Retain
selected CPU unchanged. Archive 17978654145 SHA256
`decfb35ff2c697af09e9db39d3b838bb0677cd7408cfa5448d5a90dc50147332`.

The actual Windows LayerTree inventory [run 52116252635](https://github.com/Nate27624/Site/actions/runs/52116252635)
observed correct native-fallback/retained states and no JS errors, but
headless Chrome emitted no LayerTree records in any of five snapshots
on either arm. The fixture correctly failed; zero is not a measured
layer count. The existing raw compositor trace independently records
56,359 native versus 407 retained TextureLayer::PushPropertiesTo
duration events in different sampled intervals (roughly 144 per
native commit; 29 per retained commit). Native render-pass count six
versus retained four in first sampled render-pass event. These are
structural observations, not a paired speed ratio or unique layer count.
No repeated empty LayerTree inference. Native inventory archives
17978652976 SHA256
`c07c78e6922bd4874d62bbf8cdd36cf5de5b5aab736426077e6e6e67814b718a`;
retained 17977879787 SHA256
`71a51aa5970c67c772af6b487c3be72deff11255285fafb4954db4b7657bec5c`.
Raw summaries preserved in results. Based on the observed many source
texture pushes, test existing coherent bistro pilot on ordinary actual
Windows native fallback using the same exact shared runtime and a single
query toggle. Prior synthetic evidence suggested a 20→1 presentation
surface reduction and slight moving improvement, but its art-space
resampling was not default-qualified. Require confirmed active pilot
and complete kitchen settlement before moving measurement. Hold if
performance is not materially improved and do not promote without visual
and interaction qualification.

## Native coherent bistro: confirmed structural pilot, still opt-in

[Run 52119638701](https://github.com/Nate27624/Site/actions/runs/52119638701)
passed all twelve actual ordinary Windows Chrome visits, same exact
`383e47980e0d` artifact and single query toggle. Both paths stayed native
fallback with the kitchen fully settled; each flat visit had all 20 bistro
sources coherently composited at beginning and end. All 3,456 scheduled
early and moving source events matched, no duplicates; all twelve
early/moving pair reviews had comparable producer drift.

| Median, six-second phase plus replay completion where applicable | Cold native → flat | Warm native → flat |
|---|---:|---:|
| Parked callback count | 302 → 343 | 301 → 343 |
| Parked callback p95 (ms) | 33.4 → 16.8 | 33.4 → 16.8 |
| Moving callback count | 306 → 323 | 304 → 330 |
| Moving callback p95 (ms) | 33.4 → 33.4 | 33.4 → 33.4 |
| Moving source input p95 (ms) | 33.5 → 33.7 | 30.7 → 30.9 |
| First visible pointer (ms) | 277 → 244 | 123 → 122 |
| Fully settled kitchen (ms) | 12,100 → 12,369 | 14,201 → 12,280 |

Parked callback count improves all six paired visits, moving count
improves all six; moving p95 remains unchanged, input timing mixed.
These are browser callback counts (not screen FPS). Median startup
settlement is mixed. No physical Windows result. This is sufficiently
repeatable to warrant targeted same-page visual proof and compositor
trace before deciding whether to incorporate this path; not sufficient
for default promotion. Raw trace archive artifact 17980855382 SHA256
`5efa01ba8eb5ca158170c6de249ff4157244e4bd2b9da5aa47b89a2b850d4b20`.
Compact summary in `results/hosted-windows-native-bistro-20261227.json`;
full raw source-event/RAF traces in archive. No production change.

### Coherent bistro: structural confirmation, qualification not complete

[Windows run 52123346542](https://github.com/Nate27624/Site/actions/runs/52123346542)
captured exact preferred runtime on the same host, serial native → flat
with 72/72 scheduled signals matched each, zero duplicates, producer
p95 16.0→21.3 ms. Both fully settled native; flat had all 20 sources
coherently presented for the entire sample. Normalizing the raw trace:

- SoftwareRenderer::DoDrawQuad: 69,739/319 → 68,694/348 display
  draws = 218.6→197.4 quads/draw (9.7% fewer).
- TextureLayer::PushPropertiesTo: 38,410/298 → 36,207/316
  main commits = 128.9→114.6 pushes/commit (11.1% fewer).
- Display::DrawAndSwap inclusive 6,044→5,978 ms over separate ~6.46 s
  windows; script duration 0.761→0.920 s. Do not sum nested durations.
  Instrumentation, sequential order, and software compositor limit
  timing inference. These counts corroborate structural reduction, not
  hardware FPS.

Raw archive 17981806482 SHA256
`dcc4eb3a99c513e9dc9f67940d86a91a6fed6c01d6bc6073485210458a7bec13`;
compact counts in `results/hosted-windows-native-bistro-trace-20261227.json`.

Same-page visual fixture [52123261776](https://github.com/Nate27624/Site/actions/runs/52123261776)
timed out before capturing any image while attempting to settle the
reduced-motion, frozen-clock path. Not a pixel-fidelity result. Retry
from a genuine active normal-motion scene, pause the current CSS and
authored pose immediately before same-page capture, then preserve the
original source rects and restore native visibility for comparison.
Retain the failure archive 17981666744 SHA256
`56802daf559c2e487a4521ecfdeb9cfd9ce6f6fd796b8038600a86206e8c7a0a`.

Also isolate a native-bistro ownership guard: when the selected
whole-scene renderer is requested, permit flat bistro only after a real
terminal native fallback with a failure reason. Never layer a native
coherent surface under a retained active/priming world target; editor
or nonterminal fallback is not permission. The normal unrequested
native bistro diagnostic remains unchanged. Pure matrix and 73 units
passed; exact lab runtime `ff557cc9bfb6`; actual context-loss and
reduced-motion tests pending. The preferred runtime is unchanged.

### Device-scale fidelity and actual ownership qualification

[Run 52127220449](https://github.com/Nate27624/Site/actions/runs/52127220449)
successfully captured matching current live poses at actual screenshot size,
not just CSS size. Source rects preserved; trusted pan, stool sitting,
departure, and editor restoration passed without browser errors.

| Screenshot | Full mean difference /255 | Full fraction >10 | Bistro crop mean /255 |
|---|---:|---:|---:|
| 3840×1978 (1536×791 CSS, DPR 2.5) | 0.128 | 0.463% | 1.272 |
| 2560×1440 (1280×720 CSS, DPR 2) | 0.113 | 0.419% | 1.030 |

Full-resolution kitchen crops were reviewed side by side. Character,
furniture, lanterns, pans, portal and cooktop stay recognizable and
registered, with minor localized edge resampling. This is evidence for
native bistro only, not the separate whole-scene retained GPU visual
gate or hardware FPS.

[Run 52126982679](https://github.com/Nate27624/Site/actions/runs/52126982679)
passed the exact guarded build `ff557cc9bfb6`. Ordinary terminal native
fallback activates all 20 bistro sources as one surface; editor restores
all and exit reactivates. Actual retained active keeps bistro at zero
members, while real WEBGL_lose_context restores all 300 retained sources,
then allows native bistro. Reduced motion also preserved visibility.
No errors in any sampled path. Exact guarded native paired workload is
now running before a selection decision. No live promotion.

Raw archives: fidelity 17983485649 SHA256
`d0442bf0abb322010a25f4a5a64e72b9b779ed27bffb60d9d6d259ea2b8262d3`;
ownership 17982827610 SHA256
`1b73d02686ff383a0652dcbfe59d739aafe7233a24acd7d083f3fd8f4115845a`.
Compact results in the two hosted-windows-native-bistro-* JSON files.

### Guarded comparison: steady benefit replicates, startup gate holds

[Run 52130358871](https://github.com/Nate27624/Site/actions/runs/52130358871)
compared preferred CPU baseline with exact guarded `ff557cc9bfb6` and
flat opt-in. Twelve valid visits, all 3,456 scheduled source inputs matched,
all twelve producer comparisons comparable. Parked callbacks increased
all six visits; moving callbacks increased five of six. Median parked
worst callback gap improved 50.1→33.4 ms cold and 50→33.4 ms warm.
Moving p95 remained 33.4 ms; moving source input p95 improved cold
39.5→35.2 ms (all three), worsened warm 36.3→37.5 ms (two of three).
First visible pointer median improved cold 280→241 ms, warm 130→127
ms. However, kitchen settlement medians cold 18.3→27.2 s and warm
23.4→22.4 s, early cold source input p95 49.3→61.7 ms. Do not promote.

The bistro had been allowed to start animating before legacy kitchen
source conversion finished; simultaneous work is an avoidable
confound and potential cause of startup contention, not yet proven.
New isolated `e48ddd3732e8` defers guarded activation until actual
native kitchen settlement; pure policy matrix (343 combinations), lint,
and 73/73 units pass. Repeat actual ownership and paired timings.
The original opt-in non-retained native experiment is unchanged.
Raw archive 17984742992 SHA256
`e24eca930119b6b81355392ed45c14fff4857bc63ce674dc6269561dad6cb427`;
compact timings in results/hosted-windows-native-bistro-guarded-20261227.json.

Native static band inventory [52130676895](https://github.com/Nate27624/Site/actions/runs/52130676895)
timed out before measurement because detail raster has intended canvas
presentation, not compact's settled image state. Retry compact first
and require correct terminal state independently for each. No bound
or performance conclusion from the failed sample. Raw archive
17984985546 SHA256 `cac991f357c0a58c714abfdf00be8066434f331d5f85c82f279a4b67b9917da9`.

### Post-settlement native ownership and real frame pacing

[Run 52134038432](https://github.com/Nate27624/Site/actions/runs/52134038432)
passed the actual context-loss/editor/reduced-motion checks and all 12
counterbalanced native visits for exact `e48ddd3732e8`, with all 3,456
scheduled original input events matched and all 12 producer reviews
comparable. No active retained/native duplication.

| Median | Cold baseline → flat | Warm baseline → flat |
|---|---:|---:|
| Parked callback count | 353 → 360 | 351 → 359 |
| Moving callback count (all six improved) | 361 → 383 | 358 → 374 |
| Moving callback p95 | 33.3 → 16.8 ms | 33.3 → 16.8 ms |
| Moving input p95 | 34.3 → 29.2 ms | 37.8 → 34.7 ms |
| First visible pointer | 336 → 235 ms | 96 → 90 ms |
| Terminal kitchen settlement | 8.64 → 9.08 s | 8.60 → 8.58 s |

Early cold source input p95 44→39 ms, warm 35.3→39.9 ms; cold
scene-ready 1.13→1.47 s and worst early gap 116.7→166.6 ms, warm
scene-ready .620→.607 s. Startup remains mixed, not a physical
Windows proof. The 8.9 s cold settlement penalty from the preceding
guarded run was not replicated. Store an isolated, exact opt-in
candidate branch `performance/native-bistro-qualified-candidate`
commit `49b146855b46e4364dac669805eacc8071db0b95`, not the preferred
live candidate. Requires exact-artifact visual recheck, hardware user
feedback, and authorization before any publication. Raw ZIP 17985914244
SHA256 `a92dc120ea261ea830c862bd9083369022964e57fc5d84bb6b6bdf4ee550d1eb`.

### Native static bands: low strict leverage

[Run 52134038394](https://github.com/Nate27624/Site/actions/runs/52134038394)
actually measured light/settled and detail/canvas native presentation.
Visible ordered top-level art reduces 127→123 and 126→122 under
strict allowlist (21 immutable each). Quiet upper bound 127→101 and
126→113 is not proven static, so introducing generalized static-band
reordering is not justified by four certified surfaces. Actual nested
compositor evidence remains the bistro pilot; these are DOM-source
counts, not compositor layers. The hottest source writer was water
(88.9 ms over sampled light workload, 36.6 ms detail); total draw
costs are small relative to known compositor traces. Raw ZIP
17985208329 SHA256 `ec3543fa9a4387d2c3a00d3cd1346ff53c4750221fd98472b48714767f224315`.

### Kitchen settlement wait dominates wall time

[Run 52134302633](https://github.com/Nate27624/Site/actions/runs/52134302633)
four repeat visits of the same instrumented artifact, no comparison
claim. All 36 pieces convert, 35 packed and one encoded. Settlement
work spans 33.0–55.3 s; waiting for idle callback opportunities
32.3–53.8 s (96.7–98.5% of elapsed), 188–310 opportunities.
Pack fetch 29–61 ms, one encode 429–1,270 ms, decode total 53–120 ms,
synchronous swaps 7.8–9.5 ms. Async durations are wall time, not CPU.
Earlier fixed 24 Hz motion includes six seconds of intentional quiet
gating; it cannot explain the remaining idle wait. Repeated short idle
callbacks can reset their own 1.2 s timeout. Test exact elapsed-wait
backstop **only** for preencoded asynchronous swaps once silent
at least 1.2 s, same three-swap allowance, no native encoder change.
Keep the baseline's timing instrumentation and actual trusted input
in both variants. No visual/raster or effect change. Pure policy and
72/72 unit tests pass for candidate `e5f8b7fef63e`. Raw ZIP
17986093644 SHA256 `3faa1d3cbc09237d8dc44e2cbd076b10e04aacb00de47c7c84425add7ad480bf`.

### Exact isolated bistro candidate confirms device-scale fidelity

[Run 52138038157](https://github.com/Nate27624/Site/actions/runs/52138038157)
checked branch commit `49b146855b46e4364dac669805eacc8071db0b95`
and exact `e48ddd3732e8` runtime at 3840×1978 / 2560×1440 actual
screenshot dimensions. Full mean differences 0.128 / 0.114 out of 255,
fraction >10 0.462% / 0.420%, crop mean 1.274 / 1.035.
Closeups individually reviewed: near-identical furniture/art placement,
only minor edge resampling. Trusted pan, stool, departure, editor
restoration passed. This closes the isolated native bistro visual gate,
not the whole-world retained visual gate or physical Windows test.
No main change, exact opt-in branch available pending authorization
for any preview. Raw ZIP 17986913065 SHA256
`a3e9e324d4240df280919684dd9f185d82af2bd40bd4fc36f0b26991e1c20e50`.

### Prepared wait comparison did not exercise the new backstop

[Run 52137905173](https://github.com/Nate27624/Site/actions/runs/52137905173)
all twelve actual native visits valid, 3,456 inputs matched, all twelve
pairs comparable. Baseline settled 8.58 / 8.88 s cold/warm, variant
9.11 / 8.66 s. Early source p95 cold 35.3→45.6 ms and warm
40.0→39.2 ms. Moving median source input p95 40.0→34.8 / 31.9→26.4
ms but no callback pacing gain. Critically, all six variant
`preparedBackstops` counters were **zero**; natural startup no longer
reproduced prior short-idle starvation. No speedup attribution, no
runtime promotion. A controlled test injects short idle deadlines after
the one native encode, verifies prepared progress under quiet input,
suspension under real trusted movement and eventual exact conversion.
This is a fault-injection safety test, not an ordinary benchmark.
Raw ZIP 17986699592 SHA256
`fbcae14fcc173091adc6e8a69102016981524818758faf67e385b856e8a742a4`.

### Short-deadline fault injection succeeds; clean combined qualification

[Run 52141729004](https://github.com/Nate27624/Site/actions/runs/52141729004)
actually injected repeated zero-budget idle callbacks after the one
native encode. Baseline remained at one decoded piece, candidate
converted ten (nine prepared, three backstop grants) after 4.2 seconds.
Both made no subsequent conversions during 2.5 seconds of trusted
pointer motion; pointer stayed visible. Restoring normal deadlines
settled all 36 pieces on both, 35 packed, one encoded, zero skipped
or errors. This establishes targeted starvation resilience, not the
natural prevalence or a general speed gain. Raw ZIP 17988328142
SHA256 `e025d6b698305b491027aaea9411fb7851ca26dc0a58bd4806a6e1896617ce53`.
Clean combined lab `1e24d710546a` removes only instrumentation
from the startup-policy change and uses the exact qualified bistro
parent. Lint and 73/73 units passed; actual fault plus paired ordinary
native/bistro routes started. Do not supersede the qualified
candidate without equivalent visual/interaction and workload evidence.

### Nested legacy kitchen static sources: a distinct opportunity

[Run 52141937301](https://github.com/Nate27624/Site/actions/runs/52141937301)
observed 47 renderable children inside the native kitchen's single
root stacking context, beyond the separate coherent bistro. Strict
contiguous static runs could save 13 source surfaces; rejecting
sparse union boxes ratio >1.15 leaves five bounded runs and 10
potential savings (roof seven→one; stairs, portal, clock, ledge pairs).
No global order change, hidden/animated/unsupported siblings always
barriers. Isolated prototype `48204353bb72` uses exact source art,
immutable run registration and one-shot native-only presentation
after settlement; never active retained GPU, no per-frame sampling
or new animation loop, editor/layout/source changes restore originals.
Original bistro/atlas art sources are byte-identical and bake
provenance passed. The additional `measure=legacy-bands` opt-in is
required; no production change. Lint and 74/74 units passed, actual
device screenshot fidelity/dish/editor and matched same-host workload
queued. Raw inventory 17989600499 SHA256
`1748a0c7f6648899f9f87b19f810fbde4ec4b26a4dcb89246a88dc4a44f9a31e`.

### Clean combined resilience: mechanism repeats, ordinary gate held

[Run 52142237914](https://github.com/Nate27624/Site/actions/runs/52142237914)
passed the clean exact `1e24d710546a` fault injection again:
one vs ten conversions after short idle deadlines, unchanged
during trusted motion and full 36 settlements after normal deadlines.
Natural paired workload had all 12 valid visits and comparable
producer pairs, 3,456 matched events. Settlement medians 27.61→25.41 s
cold, 21.71→24.47 s warm. Moving callback p95 remained 33.4 ms,
cold median input 34.8→37.0 ms, warm 36.7→35.7 ms. One cold candidate
had 50 ms moving p95 versus 33.4 ms baseline; warm pair three reversed
a similar baseline stall. No demonstrated ordinary throughput gain,
mixed uncontrolled host variability. Retain the resilience patch and
evidence; do not replace the qualified isolated bistro candidate.
Raw archive 17989536591 SHA256
`e5c3708bef2f156dbbc95e723c710fe36df863e4690724baff0c5e278a04fa17`.

### Legacy bands: 10 actual sources saved, visuals verified, pacing mixed

[Run 52142640092](https://github.com/Nate27624/Site/actions/runs/52142640092)
actual five bands with 15 members (10 fewer presentation surfaces)
throughout all six candidate visits. Same-page screenshots 3840×1978
and 2560×1440 full mean 0.156/0.125 out of 255; fractions >10
0.500%/0.413%; affected crop mean 0.964/1.024. Reviewed closeups:
nearly identical roof, furniture, clock and portal registration.
Trusted dish spin, editor restore and exit passed.
All 12 ordinary visits and 3,456 events valid; moving callback
p95 unchanged median 33.3 ms both, cold counts 366→357
(all three lower), warm 352→363 (two better, one equal).
Moving p95 source input 29.0→31.1 ms cold, 36.2→33.5 warm. One
cold early input outlier 1001.7 ms occurred before bands activated,
not proof of a band-caused stall. Keep candidate isolated, no default
promotion. Same exact artifact/query toggle diagnostic compositor trace
queued to assess actual quad/push reduction, not merely source count.
Raw archive 17989344071 SHA256
`bd32b4e42d2192cf466401171d748957bc2bef076f8b160ec1f9514f93211895`.

### One co-registered native target per room art group (experimental)

Four explicitly authored contiguous, identically registered canvas
groups (mailbox, media consoles, crystal cabinet, greenhouse table
and light) offer up to ten fewer independent presentation sources,
still using the same source paint/hit/occlusion state. Existing
`onVisualPaint` and `onSceneFrameComplete` publish only on source
changes; no extra frame loop, no per-frame DOM geometry discovery.
Native terminal fallback only; full source restore on layout/editor,
member mutation, context loss or interleaved sibling order. Strict
same geometry/density, no filter or mutable CSS transforms.
Opt-in `measure=native-coreg`, isolated artifact `36580ee28c73`.
Lint/74 units passed; actual device-size screenshot and trusted
mailbox interaction proof pending. Do not claim gains before actual
activation and comparable performance. No production change.

### Native legacy bands held after actual compositor trace

[Run 52145594661](https://github.com/Nate27624/Site/actions/runs/52145594661)
same exact `48204353bb72`, same Windows host, serial bistro-only
and bistro+legacy bands. 72/72 scheduled events each, producer p95
15→20.3 ms; candidate actually held five bands and 15 source members.
SoftwareRenderer::DoDrawQuad count 73,977/373→75,647/372 display
draws = 198.3→203.4 quads/draw (+2.5%, not fewer). Script inclusive
0.866→0.866 s; display inclusive 6,046→6,020 ms (sequential
trace/overlapping events, no throughput claim). Source input p95
34.0→40.2 ms. Despite ten fewer authored presentation surfaces,
the browser compositor did not do fewer quads. Combined with mixed
ordinary frame timing, hold the legacy bands, do not integrate.
Raw ZIP 17990935613 SHA256
`d79e6bfb47f2b7bb875cd940ffb5a26622be14d1970650a4f9e5cd0706bb74dc`.

### Actual co-registered candidate visual and interaction proof

[Run 52146007525](https://github.com/Nate27624/Site/actions/runs/52146007525)
validated artifact `36580ee28c73` on hosted Windows Chrome. All four
registered groups active, 14 original canvases represented by 4 canvases;
original sources and geometry restore in editor and re-enter correctly.
Matched device screenshots at 3840×1978 and 2560×1440 have full mean
0.00151/0.00166 out of 255; pixels above 10 differ by 0.00554%/0.00507%.
Largest local crop mean 0.207/0.203 (cabinet). Visually inspected all four
matched Windows crops; no conspicuous texture or placement change.
Trusted mailbox open/close, continuing authored paints and editor
restore/exit passed, no page errors. Raw archive 17990264744 SHA256
`b9e7f398f7b90d2f6668c093964e1399b5d08d411ea1360eeb3d24049554e390`.
Same-artifact baseline versus groups (both with verified bistro),
structural trace followed by 12 counterbalanced ordinary visits,
[run 52149162043](https://github.com/Nate27624/Site/actions/runs/52149162043)
now running. No proof yet of composite or frame pacing improvement;
no release or physical-device claim.

### Co-registered group compositor reduction, mixed ordinary timing

[Run 52149162043](https://github.com/Nate27624/Site/actions/runs/52149162043)
used the same exact artifact in both arms and qualified bistro both.
All 12 visits valid, all 3,456 trusted scheduled inputs accounted for;
11/12 producer pairs comparable (warm pair 3 early baseline had a
producer stall); all six moving pairs comparable. Four groups stayed
active, while baseline had none. Native trace 77,421 quads / 387
display draws → 74,515 / 392 = 200.05→190.09 quads/draw (−5.0%).
Texture property pushes/commit 34,152/377→30,534/381 = 90.59→80.14
(−11.5%); display inclusive ~5.49 s both, function calls inclusive
0.852→0.913 s. Serial trace p95 input 34.2→21.6 ms but producer
drift also improved 21.33→16 ms. Ordinary moving callback p95
cold 16.7 both, warm 16.8 both; callback counts cold 386→383,
warm 381→383. Input p95 cold 27.4→29.2, warm 38.8→33.8 ms.
Cold settle 8.08→8.63 s, first pointer 218→215 ms; warm settle
8.58→8.08 s, first pointer 98→103 ms. Source count reduction
is now reflected in actual software-compositor counts, but no clear
ordinary pacing gain; hold four-group variant. Garden group refreshed
57 times/114 additional full copies in six seconds while all other
groups remained static. One tightly scoped follow-up: remove the
hot garden group, wait until native kitchen settlement before starting
quiet grouping, and repeat fidelity and comparable workloads. No
additional scene layer work until that evidence is in.
Raw archive 17991089023 SHA256
`38e393446b085e1de717cde132dd6f908a063a81339b23de5826e9e4831ccf20`.
[Quiet groups follow-up 52152713204](https://github.com/Nate27624/Site/actions/runs/52152713204)
keeps 12 source canvases in three exact groups, preserving the original
garden canvas. Build is pinned to qualified bistro source and a
branch-local patch; CI validates lint/unit, device pose and trusted
mailbox interaction, trace, then paired ordinary workload. No release.

### Quiet room groups: preserve evidence, hold variant

[Run 52152713204](https://github.com/Nate27624/Site/actions/runs/52152713204)
qualified isolated revision `10ad32dfcc43`, lint and 74/74 units, actual
two device-size screenshots, original geometry, trusted mailbox, and editor
restore/exit. Full mean 0.00136/0.00150 out of 255, pixels >10 about
0.0055%/0.0051%. Exact three groups stayed at one paint each throughout
trace, 12→3 presentation sources. Same-artifact structural trace quads/draw
72,746/367→68,324/358 = 198.22→190.85 (−3.7%); texture pushes/commit
36,279/345→32,919/341 = 105.16→96.54 (−8.2%). Both 72/72 inputs, same
producer drift 20.33 ms, input p95 35.9→33.7 ms. Display inclusive
6.05→5.99 s, FunctionCall inclusive 0.968→0.984 s. All 12 ordinary visits
valid, 11/12 producer pairs comparable, moving callback p95 33.4 ms both,
cold callbacks 332→336 (all three improve), warm 334→340 (two regress,
one improves). Cold input p95 30.3→38 ms, warm 33.6→30.9; one warm tail
122.3 ms. Cold initialization settlement median 13.84→14.47 s, warm
10.44→10.07 s. Cold first visible 348→204 ms, warm 98→108; mixed startup
and movement, no clear benefit despite structural savings. Hold both
room group variants; do not add implementation complexity merely for
source count. Raw archive 17994160033 SHA256
`fd042377032123d2cf49cb0dab55685e8219358b5130b2143dcb851c97fdb590`.

### Broad shared-site ordinary-use gate

Before any release, exercise the strongest qualified isolated bistro
candidate (`49b146855b46e4364dac669805eacc8071db0b95`; runtime
`e48ddd3732e8`) via one exact query on two actual hosted OSes, Chrome
normal browser selection, no artificially forced software GL. Test native
fallback (with all original scene sources restored and bistro owner
only after settlement) or active GPU route (bistro off), exact build
bytes, viewport, pointer, feeding, menu open/close with guide, mug,
cat, mailbox, cold/warm, reduced-motion mobile. Save raw per-visit state
and screenshots. [Run 52156580872](https://github.com/Nate27624/Site/actions/runs/52156580872)
queued. No physical GPU or retained fidelity confirmation implied.
No release without genuine performance/fidelity and user authorization.

### Exact shared live preview and device-path QA

[Run 52156580872](https://github.com/Nate27624/Site/actions/runs/52156580872)
passed all 14 cold/warm ordinary-use visits on actual hosted OSes. Windows
Server 2025 Chrome 159 with Microsoft Basic Render Driver: eight native
fallback visits, desktop six with bistro 20, phone reduced-motion two with
bistro zero; Mac hosted ARM Chrome 159 ANGLE Metal paravirtual device:
all six active retained GPU, bistro zero. Exact revision e48ddd3732e8,
trusted pointer/pond/menu/mug/cat/mailbox desktop and reduced touch feed/menu
passed, no active-to-fallback lifecycle change. This is functional coverage,
not physical laptop frame pacing. User explicitly requested preview; the
original homepage and older routes stayed pinned. [Publish run 52159152699]
(https://github.com/Nate27624/Site/actions/runs/52159152699) passed; actual
HTTPS test route, build info and JS/CSS exact hashes verified. [Live preview]
(https://nate27624.github.io/Site/test/) is e48ddd3732e8. User confirmed ordinary
Mac use works great; browser zoom sometimes looks odd. Windows physical test
not yet provided. Do not deploy any next candidate without authorization.

### User-prioritized static-plate architecture

Goal: bake fixed room art before visiting the site, leave responsive motion
and interaction state as separate logical records, present a tiny number of
images/targets. Preserve source artwork and masks for hit/depth; logic need not
own a visible surface. The conservative previous inventory sampled 127 top-level
visible sources, 21 strict immutable, 48 observed animating; other quiet sources
are often conditional (shelf/bench pulses, turtle, chair). Relaxing max union
ratio even to 1e6 gave only 6 source savings (21 static pieces into 15 plates),
not a sufficient architecture. At logical 32px tile size active animation
bounding boxes occupy ~51.7% of 1344×756 over a sampled interval (64px62.7%,
128px79%); this is conservative accumulated touched area, not real dirty pixels.
A single backing image by itself cannot represent overlapping dynamic layers
correctly. Bake ordered depth plates, combine local dynamic sprites in one
room output, use existing frame completion and dirty rectangles, no new RAF or
runtime rebuild of static pixels. For the workshop pilot source audit: seven
actually fixed canvases (lining, mat, vials, bin, shadow, drawers, planter);
bench/shelf include finite click pulses, screens/gear/ivy/dog/printer remain
live. Four contiguous static depth runs plus ten dynamic sources can be
assembled in one presentation target. First proof bakes PNGs from exact
source in a separate browser visit, reuses the actual PNG files at fresh two
shapes, checks source fingerprints/geometry, ordered painting and matched
frozen images at idle and real gear click poses. It is an offline feasibility
fixture, not a final runtime adapter or FPS claim. Next, if fidelity passes,
connect to existing paint notifications and frame dispatcher, restore native
on layout/editor/order/source changes, measure real render/interaction costs.
If not, fix the verified registration issue before broader roll-out.
Browser zoom fidelity (source and target reprojection) is an explicit gate.
