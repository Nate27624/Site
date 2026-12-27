# Selected retained renderer candidate

**Scope:** the clean, opt-in candidate; not a live deployment and not
a certification of 60 FPS on the physical Windows laptop.

The one scene renderer uses its ordered retained graph, one atlas and
one normal WebGL presentation draw. Native pointer, accessible controls,
waterfall flow and context-loss fallback remain as before. The same
code and workload budget apply regardless of operating system.

## Keep

- Original native artwork; content-fingerprinted immutable alpha bounds
  and direct cropped texture uploads, rather than destructive resampling.
- Canonical source placement where independently verified, style caching,
  staged atlas preparation, and native source restoration.
- Retained original-texture animation meshes (12 sources, 80 child nodes)
  and bounded multi-region uploads for only the changed painted source
  pixels; retain the original authored motion clocks and interactions.
- The sharper 2.5M world-pixel budget. The lower 1.8M/1.6M experiments
  visibly softened rug detail, monitor edges and fine woodwork in the
  same-pose close-ups and did not demonstrate a sufficiently reliable
  moving-workload win.
- Accelerated candidate profile `scene-v2-sharp-gpu-composite`;
  equivalent software-correctness profile `scene-v2-sharp-gpu-composite-lab`
  (the old `crop-lab` name is an alias). No separate Mac/Windows products.

## Archive, don't ship

One-command GPU pacing, external worker patch transport, scissor/stencil
dirty framebuffer replay, and preserved-default-buffer experiments are
removed from this candidate's normal renderer and its test entry points.
They were useful to measure, but software-GL full-world tests did not
show a reliable responsiveness and animation-throughput improvement.
The complete source, exact tests and reproduction tools remain in
[the research branch at a474152](https://github.com/Nate27624/Site/tree/a474152a7bb6140bcac42ee8e1f60d76683d1f75);
raw evidence is preserved under `docs/performance/results/`.

## Acceptance gate

Build the exact allowlisted artifact. Run units, original-art pixel
proofs, genuine 17-interaction check, and cross-viewport fullscreen
coverage/fallback tests. Compare actual same-pose native artwork; the
strict pixel-difference gate is still open, so do not silently deploy.
The hosted software-GL runs measure workload and correctness, **not**
physical Intel-GPU FPS. The next device checkpoint is a simple Windows
Chrome user test of a verified preview, without asking for another
manual profiling report. The production homepage and already shared
Windows trial remain pinned.

Next engineering focus: first-time pond/height-dependent waterfall
preparation (water had a large startup paint spike), and the largest
remaining animated source transfers, using original cached art and
retained geometry rather than more display paths.

## Candidate evidence at this handoff

The exact staged runtime is 33479cd5074f. It passed 65/65 unit programs,
the actual GL clipping/mask/shadow and partial texture pixel proof, the
immutable alpha/source crop proof and all 17 trusted scene interactions.
The real scene contained 12 direct art providers and 80 child nodes,
with 8.05M atlas pixels and two cropped static sources. The physical-size
same-pose check (3840×1978) measured mean difference 1.421/255 and 3.715%
of pixels over 10 against the exact native pose. This is comparable to
the prior sharper GPU preview, not a strict fidelity pass; after GL
context loss there were zero hidden native sources and no page errors.

The previously shared short `/try/` route had been deliberately restored
to native quality after the low-resolution preview, but the staged
production acceptance still required the old 800-pixel 2D batch. The
candidate corrects that outdated test to explicitly protect the native
route, fullscreen behavior and menu/pointer, instead of altering the
user-approved route. GPU fallback is tested separately on the selected
lab renderer.

Cleanup removes 518 lines of unselected experimental runtime and tools
from this branch; the GPU backend is 301 lines versus 414 in the full
research tree. The research branch retains the exact rejected algorithms
and their measurements. Neither branch changes the published user trial.

The clean staged build subsequently passed all four full-screen viewport
checks: 1366×768 DPR 1, 1536×791 DPR 2.5 (the Windows report's shape),
1920×720 DPR 1, and 390×844 DPR 3 touch. The canvas covered the entire
CSS viewport without scrollbars, turtle input worked, and GL context
loss restored native art. The corrected complete production build smoke
also passed its allowlist checks, native quality short route, layered
scene, preserved legacy route and kitchen lab. No physical-device FPS
is inferred from these hosted browser results.

### Startup warmup check

Two alternating cold startup pairs on the exact clean artifact tested an
off-main, tiny temporary WebGL worker context before native startup.
The worker obtained a context, but median main GL probe time increased
35→187 ms and GPU activation 12.36→12.64 s in the software-GL lab;
kitchen presentation 3.24→3.39 s and the worst frame gap improved only
modestly amid large simulator contention. This is not a convincing
startup win, so no worker warmup is integrated. Investigate the water
source first-paint spike and eliminate actual startup work instead.
Raw: `results/retained-worker-warmup-startup-20261227.json`.

### Final exact matched workload vs the already shared GPU trial

Two alternating paired Windows-shaped hosted software-GL visits,
40 or more actual world draws per phase, compared exact pinned
`57afa6454963` with clean `33479cd5074f`. All eight phase windows
remained active without errors or fallback.

| Metric (median) | Pinned GPU trial | Clean candidate |
| --- | ---: | ---: |
| Parked uploaded texture pixels/world draw | 695,960 | 280,740 |
| Moving uploaded texture pixels/world draw | 694,763 | 314,268 |
| Atlas area | 8,998,704 | 8,036,395 |
| Parked world submissions/sec | 5.28 | 6.10 |
| Moving world submissions/sec | 4.17 | 4.15 |
| Parked main callback p95 | 500 ms | 517 ms |
| Moving main callback p95 | 683 ms | 867 ms |
| Moving trusted input p95 | 772 ms | 1,041 ms |
| Cold GPU active | 17.65 s | 12.37 s |
| Cold kitchen presented | 9.69 s | 3.01 s |

Logical texture traffic falls **59.7% parked / 54.8% moving**, and
cold kitchen/GPU activation improve in this hosted test. But moving
world throughput remains effectively unchanged and callback/input tails
are worse. This is not a Windows-device performance fix claim. In the
next sprint, explicitly compare full, merged and multi-region upload
commands: logical bytes alone cannot prove a driver synchronization
or compositor improvement. Keep the verified art and clean renderer,
and do not ship another preview just because it reduces bytes.

Raw: `results/retained-clean-vs-pinned-workload-20261227.json`.

### Concrete startup hotspot found

A development-only source-route subphase trace isolated the first water
paint, without modifying the selected runtime. In one hosted software-GL
visit the pond pool took 11.3 ms (mask read 6.6 ms), static waterfall
sheet 0.6 ms and body draw 0.5 ms. In contrast the first procedural
waterfall CSS ribbon's synchronous PNG `toDataURL()` took **571 ms**
and the second took 27 ms (the tile drawing calls themselves took
under 1 ms). The first water paint peaked at 622 ms in that heavily
contended lab visit. This is a specific startup stall to eliminate,
not a measured physical Windows duration.

A second diagnostic used the identical authored tile painter with
asynchronous `toBlob()`. The first call still synchronously submitted
for 281 ms, second 15 ms; their callbacks took 1.67/1.43 s total.
Water max fell to 368 ms in that visit but the time to scene painted
did not clearly improve. This is not a sufficient fix. The next
candidate should precompute/version the two deterministic original
ribbon textures and load them before presentation, eliminating runtime
PNG readback/encoding completely. Verify exact tile pixels, seamless
flow, viewport resizing and startup gaps before integration. The clean
runtime is unchanged.

Raw source diagnostics:
`results/retained-pond-startup-subphases-20261227.json` and
`results/retained-pond-startup-async-ribbons-20261227.json`.
Reproduce via `tools/probe_pond_startup.py` with/without
`--async-ribbons`. These are source diagnostics, not equivalent
staged cold-load comparisons or physical-device measurements.

An offline bake proof is now ready: the original deterministic veil
(225×186) and streaks (225×142) PNGs total 61,724 encoded bytes.
Both decoded exactly to the original Canvas2D RGBA pixels (zero
different channels). The bake utility and checksums are preserved as
`tools/bake_waterfall_ribbons.py` and
`results/retained-waterfall-ribbon-bake-20261227.json`.
The next step is to use these exact versioned files in the scene and
test cold startup, continuous waterfall animation and native fallback.
They are not yet incorporated into or deployed with the clean runtime.

### Next sprint: prepared waterfall ribbon implementation

The deterministic veil and streak tiles are now loaded as original
versioned lossless PNG assets instead of synchronously encoding a
Canvas2D tile during first paint. Their decoded RGBA matches the exact
procedural source; the prepared path requests them as soon as the room
registers, reuses the same CSS animation and keeps its original
duration/phase/crest. An explicit native diagnostic and a failed asset
request still use the identical procedural fallback. The build validates
source and tile hashes, sizes, and provenance.

Exact paired startup A/B (baseline 33479cd5074f, prepared candidate
8ab40b163b16, three cold and three warm visits each, Windows-shaped
1536×791 CSS/DPR 2.5, hosted software GL):

| Median | Cold baseline | Cold prepared | Warm baseline | Warm prepared |
| --- | ---: | ---: | ---: | ---: |
| First water paint max | 565 ms | 14 ms | 207 ms | 8 ms |
| Synchronous ribbon encoding | 550 ms | 0 ms | 200 ms | 0 ms |
| Scene painted | 8.46 s | 8.25 s | 3.23 s | 2.66 s |
| GPU candidate active | 12.43 s | 11.67 s | 6.19 s | 5.94 s |
| Kitchen presented | 3.03 s | 2.82 s | 1.92 s | 1.27 s |
| Worst startup frame gap | 2.10 s | 2.12 s | 0.67 s | 0.52 s |

The targeted waterfall stall disappeared across all six prepared visits
(no tile PNG encoding); cold overall tail remains mixed, so other
startup work remains. These are matched hosted diagnostics, not a
physical Windows certification. The source and staged waterfall flow,
resize, reduced-motion, PNG parity and forced-network-fallback tests
passed on the exact artwork. Unchanged actual interaction and
release-artifact validation is required before any public update.

Raw: `results/retained-waterfall-prebake-startup-20261227.json`.

### Actual texture command tradeoff (multi-region, union, full)

Identical artwork and source scheduling, isolated instrumented builds,
three alternating six-second visits per variant at the recorded Windows
viewport and DPR, hosted software GL. These count real texSubImage2D
calls and synchronous CPU submission time, not GPU completion.

| Paired median | Multi (union pair) | Union | Multi (full pair) | Full |
| --- | ---: | ---: | ---: | ---: |
| Parked texture commands/draw | 40.96 | 30.40 | 41.18 | 30.05 |
| Parked logical upload pixels/draw | 284,272 | 312,873 | 283,970 | 489,270 |
| Parked world submissions/s | 5.88 | 6.32 | 5.56 | 6.26 |
| Moving texture commands/draw | 42.11 | 33.64 | 45.46 | 31.14 |
| Moving logical upload pixels/draw | 292,866 | 347,976 | 317,599 | 501,984 |
| Moving world submissions/s | 4.97 | 5.05 | 5.00 | 4.45 |
| Moving callback p95 | 683 ms | 567 ms | 617 ms | 1,017 ms |
| Moving input p95 | 695 ms | 609 ms | 974 ms | 1,000 ms |
| Moving synchronous upload submit/draw | 1.27 ms | 1.39 ms | 1.66 ms | 1.35 ms |

Union reduces command count by ~20% moving but increases logical
traffic by ~19%. Its improvement in hosted moving throughput is only
1.6%, with mixed submission cost; full-source writes worsen moving
throughput and long tails despite fewer calls. Neither warrants replacing
the existing multi-region policy. Focus on eliminating unnecessary
texture updates rather than choosing a blanket larger upload rectangle.
Do not interpret this software renderer as physical Windows FPS.

Reproduce with `tools/build_upload_policy_lab.py` and
`tools/compare_retained_workload.py`. Exact results:
`results/retained-upload-union-20261227.json`,
`results/retained-upload-full-20261227.json`.

### Citadel ripple mesh

Original body and both cached wave-half textures are retained; six
independent ripple quads keep the exact authored time, fade, painter
order and island drift. The moving cascade and star use only two tiny
exclusive mutable child textures; the static halo is retained. This
extends the existing compositor rather than introducing another scene
renderer or an extra visible canvas. Native context-loss restoration
returns immediately to the same authored painter.

At density 1, a changed citadel source previously transferred
222×110 = 24,420 pixels. The new two detail tiles transfer at most
2,700 pixels (89% lower); an unchanged pose transfers zero. At density 2
the old source transferred 97,680 pixels (97% lower). The actual GPU vs
native local framebuffer comparison across 12 poses plus a repeated
pose, both densities, has worst mean premultiplied RGB error 0.036/255
and at most 0.033% pixels over 10/255. Native frames remain unchanged
while retained motion advances; forced context loss resumes native
painting. Whole-world workload, interaction, and visual validation
remain necessary.

Raw: `results/retained-citadel-pixels-20261227.json`.
