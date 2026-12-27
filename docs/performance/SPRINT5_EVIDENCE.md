# Current sprint: source traffic and startup refinement

Detailed engineering record for the clean retained candidate. See [selected renderer](SELECTED_RENDERER.md) for current production and physical-device gates. No main deployment is implied.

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

The matched whole-world A/B uses the **same composite profile** for both
artifacts (8ab40b163b16 vs 9f8b6d5c29d6). Three alternating six-second
Windows-shaped software GL visits yielded parked world submissions
6.12→5.23/s and moving 3.63→4.98/s; moving callback p95 1,017→667 ms,
input p95 1,421→728 ms. Moving logical transfers fell 311,442→289,043
pixels/draw, parked 269,897→290,455, and vertex bytes increased. The
parked throughput regression and variable lab environment mean this is
mixed whole-world timing, not a broad FPS fix, although the isolated
source transfer saving is repeatable. All 17 actual interaction checks
passed with 13 direct providers / 90 children, and same-pose device-size
native fallback remained comparable (1.428/255 mean, 3.740% >10,
strict whole-image gate still open).

Raw: `results/retained-citadel-workload-20261227.json`.

### Fragment policy lab: transparent fragments and receiver shadow crop

An isolated experiment discarded exactly alpha-zero atlas samples and
restricted receiver-shadow quads to the original nonzero elliptical
footprint. A 16-pose actual GL fixture (rotated alpha art, grade, ramp,
clip and moving shadows) differed by at most 1/255 per channel,
worst mean 0.00318/255. That missed the fixture's strict mean threshold
of 0.001; it was not byte-exact. The numerical change is small but no
performance gate is waived. Three matching software-GL pairs:
parked submissions 5.65→6.02/s, moving 4.93→5.03/s, moving
callback p95 533→567 ms, input p95 645→751 ms. The moving tails
worsen despite slightly higher world submissions; reject the combined
policy as a default. Retain existing original shader and geometry.
Reproduce with `tools/build_fragment_policy_lab.py` and
`tools/check_fragment_policy_pixels.py`.

Raw: `results/retained-fragment-both-pixels-20261227.json`,
`results/retained-fragment-both-workload-20261227.json`.

### Observatory floor-dial retained artwork

The original floor-dial plinth, nine clipped lamp textures, and wall
shadow remain immutable; lamp brightness changes are alpha-only. Only
the expanding ellipse uses a small exclusive mutable child texture, with
the original stroke and timing. Native rendering shares the same drawing
operations with retained motion. A shared raster helper now handles both
static and mutable source pixel registration, eliminating the citadel's
bespoke detail-tile code.

A real GL local pose fixture found worst mean premultiplied RGB error
0.0381/255 at density 1, 0.0358/255 at density 2; at most 0.0863% of
pixels exceeded 10/255. Repeated Canvas2D readbacks in an earlier version
of the fixture switched the reference backend mid-test and inflated its
error; using a fresh native surface per pose isolated the authored
difference. Mutable uploads are 3,808 of 26,656 pixels at density 1
(85.7% lower) and 14,080 of 106,624 at density 2 (86.8% lower), zero
for an unchanged pose. Actual native painting stops while retained
motion progresses and resumes immediately on forced context loss.

Three matched whole-world software-GL pairs (city 9f8b6d5c29d6 vs dial
dd4631e9d645) yielded parked submissions 4.41→6.62/s and moving
4.19→5.14/s. Parked logical transfers fell 285,688→247,242
pixels/draw; moving 306,709→291,267. Moving input p95 improved
843→716 ms while callback p95 was 600→650 ms. These are noisy hosted
workload measurements, not physical-device FPS. The staged artifact
passed 65 units and all 17 trusted interactions with 14 direct sources
and 102 children. Same-pose native fallback remained comparable to the
previous build (mean 1.428/255, 3.740% >10); strict global gate is open.

Raw: `results/retained-star-dial-pixels-20261227.json`,
`results/retained-star-dial-workload-20261227.json`.

### Native startup trace after removing waterfall encoding

A separate Chromium CDP trace of the dial artifact used the native
software compositor (not accelerated WebGL). The trace ended after the
native scene-painted mark, not GPU activation: kitchen presented 585ms,
scene painted 1,252ms, worst callback gap 166.6ms. First water paint
max 23.5ms, dome crown 20.6ms, deck underside 12.7ms. Browser
compositing remained a major cost (BeginMainFrame 992ms inclusive over
33 calls, software DrawQuad 801ms over 9,921 calls), and nested timings
must not be summed. This reinforces both preparation of exact static
source art and reducing the number of native layers composited during
boot; it does not certify the physical Windows GPU. The crown depends
on viewport registration and the sampled light join; keep it native
unless exact visual matching is demonstrated. The fixed deck extension
is a candidate for an exact offline bake.

### Distant islands: shared narrow-cascade descriptor

West, east and cherry islands keep their original native path and
drift. A common retained descriptor caches each original high-density
body crop and updates only the narrow authored cascade at host density.
At density 1 the changed texture area goes from 16,150→2,125 pixels
(west), 9,401→1,144 (east), and 18,326→1,740 (cherry); density 2
reductions are similarly 88–91%. An unchanged pose uploads nothing.
All 6 source/density pose series passed, worst local mean 0.642/255,
maximum >10 fraction 2.202%. The whole-world screenshot crops were
examined at device scale: trees, island contours, cascade origins and
depth order remain intact, with small edge-sampling differences;
retained body art is slightly sharper in some places. All three
sources resume native painting on forced context loss.

Matched whole-world software GL (dd4631e9d645 vs 37a92827673e,
three alternating pairs): parked submissions5.61→6.41/s and
logical upload282,816→231,864 pixels/draw; moving submissions
4.86→4.86/s, logical transfer275,726→277,875. Moving callback
p95583→567 ms but input p95623→743 ms. No broad frame-rate win
is claimed. All 17 trusted interactions with 17 providers/108
children passed; the physical-sized same-pose mean was 1.450/255
and 3.826% >10, slightly above the previous candidate (1.428,
3.740%). The original native reference and strict global quality
gate remain in place; no public promotion.

Raw: `results/retained-distant-islands-pixels-20261227.json`,
`results/retained-distant-islands-workload-20261227.json`.

### Exact staged candidate provenance

The clean integration branch stores the exact verified source trees;
the connector-created commit identifiers differ from locally authored
commits but their Git tree IDs match. No main deployment is implied.

| Staged runtime | Verified branch commit | Exact source tree |
| --- | --- | --- |
| 8ab40b163b16 (prepared waterfall) | b3f0e3e17cfba9f06aa925831bfc8011d13d38b8 | fa629650759d260ddc6f0ca7435385d8147d10ce |
| 9f8b6d5c29d6 (citadel) | 00ab1cebecbc33d3c41a6b9ab20a3f03eef38ac1 | 301fa71c9016c5565727311f9dc55744314f04bb |
| dd4631e9d645 (floor dial) | c14580bbdb0bd4a67f3ab4aaa8b62b4701954d15 | 9723d4259ee26b8baa02167d31914d0be60b0630 |
| 37a92827673e (distant islands) | 812835dbbe043ead941b23a2a947119e17b409d1 | b96a6ef2b38911b16e7f86718827f2d222317b9f |

### Exact equal-pose source replay (no elapsed-time inference)

The scheduler is held in a development-only fixture after actual scene
startup. Each version is instructed to paint precisely the same visual
IDs at the same 24 simulation times, then issues one real GL replay.
This isolates resource traffic from different wall-clock callback counts
and source cadence. Prepared waterfall baseline 49cf9ce (tree
fa629650...) vs island candidate 888c32a (tree b96a6ef2...):

| Source group | Baseline pixels/draw | Retained pixels/draw |
| --- | ---: | ---: |
| Citadel | 24,420 | 2,700 |
| Floor dial | 26,656 | 3,808 |
| Three distant islands | 43,877 | 5,009 |
| All five + unchanged windmill and orrery | 94,953 | 11,517 |

The identical source/pose sequence therefore transfers **87.9% fewer
logical texture pixels**, from the same original art. One GL draw in
both paths. Geometry bytes increase 17,952→44,352 per draw for the
combined group because moving quads replace repeated rasterization.
That makes a compact geometry representation the next structural
target. No physical FPS is inferred from this deliberately held
scheduler. Raw: `results/retained-equal-source-replay-20261227.json`.

### Instanced quad representation lab

For the city build, a single WebGL2 drawArraysInstanced sends two
34-float descriptors per node instead of 12 duplicated 22-float
vertices (272 vs 1,056 bytes). Original painter order, UV, masks,
receiver shadow and grading are unchanged. Actual 16-pose GL fixture
with parent clipping, rotation and moving shadows passed (max 1/255,
worst mean 0.000014/255); all 17 actual trusted input steps passed
with 13 providers / 90 children. Three paired software-GL windows
showed parked geometry bytes49,749→13,088/draw, moving58,940→14,276
(74–76% lower), backend submission2.46→1.95ms parked and
1.92→1.66ms moving. But parked throughput5.97→5.31/s, moving
4.57→4.69/s, moving callback p95533→583 and input705→829ms.
No default switch from this mixed timing; repeat with the larger
retained source graph, where the deterministic geometry tradeoff
is more substantial. Keep exact visual and real-device gates.

Raw: `results/retained-instance-lab-pixels-20261227.json`,
`results/retained-instance-lab-workload-20261227.json`.

### Exact original native source replay

The isolated prepared-waterfall and island candidate artifacts were
also run through the original native renderer, with normal frame
scheduling held. At eight identical poses for each of the five changed
sources (citadel, floor dial and three distant islands), every original
Canvas2D RGBA SHA-256 matched exactly: **40/40 compact and 40/40 detail**.
This confirms the actual refactored native fallback preserves its
original art, independently of the GPU/native comparison.
Raw: `results/retained-native-source-replay-20261227.json`.

### Detail-profile idle retention experiment

The existing compact policy's fourteen reviewed finite/settled sources
were tested as the default on the detail route too, with a device-neutral
exact policy. Actual browser checks verified no idle paints, identical
final pose, and intermediate portal/mailbox/gear animation in both
profiles. In three alternating matched native detail visits
(1280×720 DPR2, hosted compositor), the fourteen sources fell from
about 100 parked / 93 moving refreshes per second to zero. Parked
callback rate improved 27.07→28.48 and p95 66.6→50.1ms.
However, moving callback rate regressed in all three pairs:
23.09→21.39, 21.35→21.03, 23.79→21.57; moving p95 was unchanged
or worse. Total moving authored paints fell approximately 19%, but
the physical-user experience is the real gate. Do **not** enable
default detail retention solely from reduced paint counts. Restore
the previous detail default; the exact opt-in `paint=retain` and
compact policy remain, and diagnostics now explicitly report the
effective idle retention state.

Raw: `results/retained-detail-idle-policy-20261227.json`.

### Canvas backing on the retained path (diagnostic)

Same island artifact, same GPU composite profile and scene, the only
change `canvas2d=native` versus `canvas2d=scene` before allocation.
Three paired hosted software-GL runs at the recorded Windows viewport:

- GPU active median 11.78→8.00s; each paired candidate was faster.
- Parked submissions6.38→7.61/s, callback p95517→350ms.
- Moving submissions5.45→6.50/s, callback p95483→417ms, input
  p95589→554ms. Moving submissions improved in all three pairs.
- Synchronous backend submit increased from1.71→6.21ms moving;
  logical transfers remained similar. This is a backing/submission
  tradeoff, not a texture resolution or animation-cadence change.

The measured context attributes confirmed 140–142 CPU-friendly scene
contexts, compared with 10–12 intentionally readback-oriented native
contexts. Prior detached/all-CPU experiments in a different renderer
also showed strong emulator-specific effects and native software
regressions. This test suggests a real device-neutral hypothesis on the
current retained path, but **does not certify Intel/Windows behavior**
or justify changing the normal context defaults without visual and
physical review. Pixel/interaction verification is pending.

Raw: `results/retained-scene-backing-workload-20261227.json`.

### Two-ribbon waterfall material proof (isolated)

A real standalone WebGL quad composites the same two immutable
prepared tiles with the exact CSS periods, negative phase offset,
layer alpha, sloping clip, and 200° feather. Unlike multiplying
the mask into each child separately, it first alpha-composites the
two ribbons and masks the combined output. Compared to the actual
CSS overlay at three depth/scale/DPR shapes and five phases each,
worst full-overlay mean 0.1011/255 and 0.0352% of pixels >10.
The close-up shows matching streak shape, density, crest feather and
flow. This is an isolated material proof, not another visible
production renderer. Before integrating, measure whether the original
CSS flow contributes meaningful compositor cost; it currently
continues smoothly even when world draws are delayed.

Raw: `results/retained-waterfall-material-pixels-20261227.json`.

The subsequent diagnostic hid only the native CSS flow (not the crest)
without changing the GPU world. This is **never a release variant**.
Three paired software-GL visits showed parked6.03→5.65 submissions/s,
moving5.08→5.17/s, moving callback p95517→567ms and input569→716ms.
No meaningful compositor win was observed. Therefore keep the original
CSS flow; the near-exact GL material proof is archived for future
consolidation only, and no animation is disabled.

Raw: `results/retained-flow-overlay-diagnostic-20261227.json`.

### Renderer-independent koi pose groundwork

The original koi route, tail easing and segment painter now accept an
explicit completed simulation pose. Steering, food claims, bites and
linger timing remain in the room; painting no longer mutates those
states. A real native raster proof used the original baked cels and the
actual water/stone clip. Across 64 regular and edge/feeding poses, two
moving 100×72 tiles reproduced the original full-surface koi painting
with worst mean premultiplied RGB error 0.00097/255 and zero pixels
above 10. Total raw tile area14,400 vs full470×130=61,100.
This validates a possible future moving-source representation, not an
integrated pond renderer or a claim of texture savings for the entire
water surface (glints, rings, food, lily occlusion still matter).

Raw: `results/retained-koi-tile-pixels-20261227.json`.

### Repeat instancing on the larger retained graph

The exact island artifact 37a92827673e and instanced lab
4b0658370bbe contain identical art and source ownership (17 providers,
108 child nodes). Three matching pairs:

| Median | Existing vertices | Instanced quads |
| --- | ---: | ---: |
| Parked geometry bytes/draw | 59,443 | 14,976 |
| Moving geometry bytes/draw | 61,578 | 16,032 |
| Parked world submissions/s | 5.52 | 5.61 |
| Moving world submissions/s | 4.74 | 5.42 |
| Moving main callback p95 | 667 ms | 600 ms |
| Moving trusted input p95 | 815 ms | 720 ms |

The larger graph makes the compact representation materially useful:
roughly 74% less geometry traffic, 14% higher moving world submission
rate in this hosted pair, with better moving tails. Parked callback p95
slightly worsened (517→533ms), and physical Windows remains unverified.
All 17 trusted interactions passed. Same-pose comparison to native
mean1.45074/255, 3.82918% >10, essentially unchanged relative to the
original island candidate (1.44980 and 3.82554%); strict global visual
gate remains open. The clean implementation now uses instance-oriented
names and the same one draw, retaining the statistics contract. Final
combined artifact validation remains required before any branch or
preview promotion.

Raw: `results/retained-islands-instance-workload-20261227.json`.

## Integrated candidate plus Codex release engineering

Runtime `9e637e1a0b70` verified and saved as source commit
`8e39e39b5518e2ce8ed6828dbf813fd3d4e86b11`: 68 units, 17 trusted
interactions, actual staged production smoke, four viewport shapes and
native context-loss restoration passed. A reproducible rebuild produces
identical JS/CSS. Geometry transfer is about 73% lower in matched moving
workload; hosted software-GL rates are mixed. The new device-gate test
brings the unit count to 69. Independent Codex [draft PR #27](https://github.com/Nate27624/Site/pull/27)
adds paired cold/warm reports, actual presentation traces, trusted input,
strict host qualification. Its tools were reviewed and integrated, with
additional finite/missing timing validation. No runtime change.
The physical Windows goal remains unverified. The separate Codex portal
work reduced per-update portal cleared pixels 55,500→26,529 and ivy
upload 15,555→12,774, but moving p95 250→283ms; reject default.

### Contiguous static-run opportunity, no new surfaces

Read-only actual descriptor diagnostic (`tools/probe_static_run_lab.py`,
`tools/measure_static_runs.py`) measures frames with changing source
revisions, geometry, and painter order across parked plus moving windows.
It does not measure true fragment coverage or render-cache timing.
31 Windows-shaped and 48 Mac-shaped real GL draws:
7.36M/4.55M conservative bounding-area pixels, ~80% stable during these
short visits, but only 0.530M/0.324M positive savings if flattening
contiguous stable runs into their bounding rectangles (7.2%/7.1%).
Those candidate caches themselves span 2.61M/1.59M extra pixels; largest
run is the house foundation and rail, with 1.86M extra cached pixels for
0.36M avoided estimated area. Overlap of non-contiguous runs cannot be
assumed safe. Do not allocate another framebuffer by default or flatten
arbitrary z order for such a modest estimated gain.

Raw summary: `results/retained-static-run-opportunity-20261227.json`.

### Physical-size raster fidelity isolation

Actual same-pose screenshot after context loss, original art retained:
bounded 2203×1134, mean 1.44164/255, fraction >10 3.78457%;
lab-only full 3840×1977, .78654 and 1.58018%;
bounded with scene backing, 1.37804 and 3.53383%. All had no errors and
zero hidden native sources after fallback. The strict visual gate fails
even at full raster. Close-up review found residual on wisteria and dome
registration even with full world scale, plus softening of fine text and
wood edges at bounded scale. Raise neither default resolution nor burden
solely for this image metric. Probe rotated source registration next.

Raw: `results/retained-integrated-raster-quality-20261227.json`.
`tools/build_quality_raster_lab.py` reproduces the isolated full-raster
lab; the selected profile is unchanged.

The new backing-policy gate's integrated-artifact wide diagnostic was
interrupted after five of eight visits by a host session change. The first
complete cold/warm round favored scene backing (GPU active 10.06/6.00s
versus 15.78/7.60s; world movement 6.14/6.61 versus 3.56/3.10/s), but its
second counterbalanced pair is incomplete; do not report a paired winner.
Raw partial evidence is explicitly labeled
`results/retained-integrated-backing-incomplete-20261227.json`.

### Library motes — four-region transfer budget rejected

The lab retained original 13 mote coordinates and alpha, preserved the
native painter, and bounded old/current positions with four conservative
dirty regions using least-extra-area merges. Pure coverage proof across
180 poses and real native consecutive-paint proof (12 samples each,
103×158 and 206×316 source) had zero actual pixels outside regions.
Median dirty area ~20.3% light and ~21.4% detail; no extra geometry.
However, 3 matched whole-world pairs at Windows viewport/density in
software GL showed all moving draws/s regressions:
5.08→3.66, 5.25→4.27, 5.98→4.67. Median moving callback p95
550→750ms; median input latency also worsened. Parked improved slightly
5.96→6.15/s. Additional partial uploads per moving draw 16.0→19.9;
host workload varied and total moving uploaded pixels did not fall.
Do not integrate even an exact local pixel optimization when pacing
consistently worsens. Patch is reproducible and held in
`experiments/dust-regions-rejected.patch`, raw
`results/retained-dust-regions-rejected-workload-20261227.json`.
Selected runtime stays unchanged.

### Repeat backing comparison on the integrated runtime

Three counterbalanced matched windows, same immutable 9e637e1a0b70
artifact, same 1536×791 DPR2.5 hosted software GL. Explicit scene-source
CPU-friendly contexts vs native backing, without changing density or clocks:
GPU active median 11686→9426ms; moving world submissions 4.84→5.60/s
(all three pairs improved), moving callback p95 566.7→483.3ms and input
p95 746.6→525.3ms. Parked 5.83→5.72/s and p95 516.6→533.3ms mixed;
synchronous backend submission moving 1.70→5.24ms. Scene backing
therefore deserves a real Windows ordinary-use test, not an automatic
default switch or physical performance claim. Raw
`results/retained-integrated-scene-backing-20261227.json`.

A targeted authored-paint snapshot (`tools/profile_retained_art.py`,
debug-only) revealed startup maxima at garden-trail 1829/1311ms,
garden-vines 1524/546ms, media-console 610/509ms, dome-crown
398/634ms, and observatory-rail 221/508ms (native/scene).
Steady-state synchronous authored paint costs were far smaller.
The readbacks in these source extraction paths are high-leverage
startup targets; do not sum timing as measured GPU execution.
Raw `results/retained-integrated-paint-top-20261227.json`.

### Portal spiral cel proof — hold

Original three additive gradients/strokes preserved in 16 sampled
modulation phases, rotated continuously. At 1× native source, nearest
cel worst full opening mean 1.210/255, 5.06% pixels >10; interpolated
1.086/255 and 3.30%. At 2× these rise to 1.640/255 and 7.21% nearest,
1.774/255 and 7.50% interpolation. 48 cels total 3.05M source pixels.
Short isolated paint batches submit faster in some samples, but
loss of exact texture/light and extra memory are not acceptable.
No production change; preserve original portal. Reproduce with
`tools/probe_portal_spiral_cels.py`. Raw
`results/retained-portal-spiral-cels-20261227.json`.

### Pure rotation registration calibration

Eight actual original textured-image/canvas cases (DPR1 and 2.5)
show pre-transform CSS box-edge snapping with original fractional
pivot reduces color error in every case: branch ~.392→.244/255,
sofa ~.600→.027/255 at DPR2.5. Actual wisteria closeup error drops
5.988→5.022 and 5.178→4.323 in a staged diagnostic; full bounded
same-pose mean1.4416→1.4221, >10 3.7846→3.7481%. No strict
global visual pass. Pure rotation with untransformed ancestors only;
compound transforms, skew and unsupported placement unchanged.
Raw `results/retained-rotated-registration-20261227.json`.
Candidate f16ed062daf1 awaits matched workload before selection.

The pure rotation implementation passed runtime calibration, 17 trusted
interactions and all four actual fullscreen/context-loss/turtle checks.
Three matched workload pairs using identical explicit scene backing:
parked median 6.39→6.89 draws/s, moving 5.77→6.11/s and moving
callback p95 483.4→466.6ms, input p95 691.7→627.3ms. The third moving
pair was nearly flat 5.77→5.72 with worse tail 450→583ms, so do not claim
a universal speed gain from a geometric correction. The visual accuracy
improves in the isolated rotated source fixtures and actual closeups,
with no consistent workload regression. Raw
`results/retained-rotation-workload-20261227.json` and
`results/retained-rotation-same-pose-20261227.json`.

## Next initialization/transfer diagnostics

### Static-first atlas priming

Actual 3 counterbalanced cold/warm Windows-shaped scene-backing
software GL visits, exact selected rotation source and instrumentation,
original order `bf60699a5f59` vs static-first `5461cbd01f3b`.
Prime 244 real unique uploads, 7.00M pixels for both. Median repeated
upload pixels on first render: cold741,557→735,194 (-.9%), warm736,676
→712,107 (-3.3%). Median first synchronous submit ~6ms either way.
GPU-ready submit mark cold9841→9660ms, warm6266→5423ms; native scene
ready also varied, cold input response proxy144→378ms (worse),
warm348→264ms. No robust enough improvement to alter selected priming.
The first-frame duplicate work is real, but sorting by immutable source
class alone barely changes it. Raw
`results/retained-prime-static-first-20261227.json`; tool
`tools/build_prime_order_lab.py` + `tools/compare_prime_order.py`.
Trial a larger upload batch only with an explicit input-pending yield
and actual response/startup comparison; do not assume less hitch.

Additional lab-only diagnostics remain separate from the selected
runtime: `build_opaque_sky_lab.py` (one opaque view, native source
cover and fallback), `build_pressure_budget_lab.py` (visible sustained
pressure only; oldest due nonurgent texture budget, simulation clocks
unchanged), and `build_double_atlas_lab.py` (two texture banks inside
one WebGL renderer, no extra visible surface/readback, explicit memory
and accumulated dirty costs). These scripts build isolated allowlisted
artifacts and are not default policies.

`tools/propose_performance_preview.py` produces a private,
version-pinned workflow diff from the exact approved main workflow,
verifies artifact hashes and preserves all old public routes. It does
not publish. The user has not authorized a replacement preview in
this turn.

### Opaque sky consolidation: not selected

Lab b037d30dd761 vertically integrates the static opaque sky into
the existing single WebGL output (no extra surface). Four real
viewport shapes use alpha:false, hide only the source sky while
retained rendering is active, and restore it on fallback. Actual
same-pose mean 1.5632/255, >10 difference 3.673%; atlas at the
Windows geometry increases from 8.45M to 9.55M pixels. In three
counterbalanced software GL workload pairs, median moving
draws/s 5.09→4.43, p95 callback 600→783 ms, p95 input 709→849 ms.
Two of three moving pairs regress. Parked 5.59→5.19 draws/s;
no compelling startup advantage. Reject the opaque sky strategy.
The diagnostic remains reproducible and fallback was confirmed.
Raw `results/retained-opaque-sky-{proof,workload,same-pose}-20261227.json`.

### End-to-end comparison against the previously shared GPU preview

Actual pinned public trial source 0210bac1556cf3db1362cfd2700a9db8b404b3dd
(runtime 57afa6454963, original sharp GPU profile/native backing)
against isolated CPU-backed cutout candidate 92d107cd037996d956d6fdfe40810647f97ad737
(runtime 383e47980e0d, composite scene backing). Same software GL,
1536×791 CSS / DPR2.5, three counterbalanced visits with a six-second target
for parked and trusted movement phases. Actual duration is used for Hz;
trusted input dispatches vary with host backpressure (old 9–11, new
15–19), and these are not matched hardware presentation traces. All candidate visits active, no errors.

| Median | Previous pinned preview | CPU candidate |
| --- | ---: | ---: |
| Parked draws/s | 5.33 | 6.24 |
| Moving draws/s | 3.98 | 5.65 |
| Moving callback p95 (ms) | 683 | 500 |
| Moving trusted input p95 (ms) | 1032 | 668 |
| Moving upload pixels/draw | 671,838 | 238,499 |
| GPU active mark (ms) | 17,406 | 9,461 |
| Native scene paint mark (ms) | 9,270 | 4,703 |

Moving draw throughput improved in all 3 pairs (3.63→5.65,
3.98→5.29, 4.44→6.46); startup and both moving tail metrics
improved in every pair. Parked median improves, but one pair
slightly regresses (5.77→5.45). This is real end-to-end evidence
that work since the previous preview materially improved the same
hosted workload; it is not a measurement of Windows hardware or
proof of 60 FPS. The native control/fallback and actual visual
qualified candidate remain separated from the public release.
Raw `results/retained-pinned-vs-cpu-20261227.json`.

Complementary two-pair comparison of the same pinned source against
clean rotation f16ed062daf1 with scene backing: moving median
4.25→5.64 draws/s; callback p95 642→558 ms, input p95 755→580 ms,
uploads 694,026→253,517 pixels/draw, GPU active 19.82→10.35 s,
scene paint 9.91→6.56 s. Both moving draw rates improve (4.88→5.18
and 3.61→6.10); first pair has worse moving tails, second improves.
This supports the broader renderer consolidation, while the CPU
candidate's independent clean→CPU startup gains and stronger
three-pair pinned comparison make it an attractive isolated
ordinary-use test. Do not compare absolute numbers across independently
timed host runs as though they were a single hardware experiment.
Raw `results/retained-pinned-vs-clean-20261227.json`.

Next isolated canvas backing diagnostic: `tools/build_backing_partition_lab.py`
changes only explicit scene backing to scene-only or bistro-only,
preserving native/CPU routes and authored art. The all-scene policy is
already a useful candidate; diagnose whether a narrower role avoids
unnecessary CPU path costs before considering any policy change.

### Alternating atlas banks: exact fixture, cost unresolved

One context, one ordered draw per frame, initializes the second bank
by a GPU-to-GPU copy; retains pending per-bank revisions and dirty
rectangles. Lab c8205b83980a against f16ed062daf1 passes all 40
actual WebGL pixel-identical sequential fixtures (dirty/full updates,
visibility, shared entry and ordering). Test fixture cumulative
texture uploads 4,244→7,841 pixels (+85%) with identical 33 upload
calls, median 34→59 pixels, in addition to doubled atlas memory.
Only consider if actual whole-scene pacing improves materially
enough to justify transfer and memory. Workload pending.
Raw `results/retained-double-atlas-pixels-20261227.json`.

Three counterbalanced actual whole-scene software GL pairs completed:
moving draws/s median 5.18→5.54; moving callback p95 650→567 ms,
input p95 778→657 ms (two of three input pairs improve). However
parked draws/s 6.23→6.11, parked p95 callback 383→517 ms, moving
upload pixels/draw 261,658→376,479 (+44%), and atlas memory doubles.
The modest moving benefit is insufficient to justify poorer parked
pacing and substantially more pressure on integrated memory. Hold
the current single-bank renderer; preserve the exact negative control.
Raw `results/retained-double-atlas-workload-20261227.json`.

### Sustained-pressure ambient transfer budget: rejected

The lab a9c87c9457fb avoids exceeding an estimated 85k ambient native
texture pixels per frame only after sustained visible slow callbacks.
It preserves essential/interactive/direct clocks and oldest-due fairness.
Three pairs with matched per-room debug counters show median moving
uploads 264,886→166,515 pixels/draw (-37%), but moving draw rate
4.49→3.82/s, callback p95 750→967 ms, input p95 955→1000 ms.
Parked median 4.80→4.49 draws/s, p95 617→717 ms. Two of three
moving pairs regress. Independent source rates expose a greater
quality loss: median table light 2.25→0.95 paints/s, cat dreams
2.72→1.06, cat 3.17→1.06, library dust 2.01→0.95, thruster
2.72→1.06. Affected clocks are not frozen, but sparse paints can
still look stuttery. Reject; keep original continuous scheduling.
Raw `results/retained-pressure-budget-workload-20261227.json`.

Next isolated transfer hypothesis: `tools/build_split_atlas_lab.py`
separates static artwork and mutable source writes into two compact
packed pages (no double buffering, no change in total logical uploads,
one WebGL context, one original painter-ordered instanced draw).
Page index is encoded in the existing grade descriptor; exact texture
sampling and native fallback must pass. Test `tools/check_split_atlas_pixels.py`
uses original source mutation, crop, grade, ramp, shadow, visibility,
and order with both pages in the same actual draw. Syntax checks only
so far, no production policy.

### Updated exact candidate source inventory

A diagnostic source inventory on CPU prepared candidate 383e47980e0d
records actual texture traffic during the moving phase. Subtract the parked
cumulative counter from the moving one, not the cumulative total:
pond 1,468,705 pixels, portal 1,061,160, table light 702,000,
gateway ivy 622,200, monitor ink 593,433, thruster 529,920.
The pond remains the largest dynamic authoring source, about 40k
pixels per moving world draw in this sample. No unregistered
GPU sources. This inventory overlapped a different host task due to
a diagnostic queue failure, so do not use its timing or overall draw rate
for evaluation; the logical source counters are useful for targeting.
Independent Codex pond task uses exact parent 92d107 and the existing
koi pose/clip proof; do not assume a new pond renderer is accepted.
Raw `results/retained-current-cpu-art-profile-20261227.json`.

The role-specific backing lab initially failed the declared kitchen
provenance check (canvas policy is an explicit authoring source). The
builder now performs genuine full kitchen/bistro rebakes and requires
all five original visual payloads to remain byte-identical, preserving
the integrity checks. Rerun only after the current performance fixture
is complete; do not interpret the failed builds as measured outcomes.

### Prepared crown follow-up held

Separate CPU-cutout descendant d12110913da3 captures the exact
invariant original 620×104 warp ImageData (two compressed
71–72k payloads, selected per source density), restores the normal
canvas drawing pathway, and retains native route for renegotiated
layout, missing/prepared-unready asset, or explicit native. A direct
decoded PNG variant was visually incorrect and rejected. Corrected
raw path passed all 11 actual crown-native canvas comparisons
byte-identically, including missing asset, explicit native and
noncanonical forced registration. Seven of eight normal samples
avoided every strip readback and one narrow detail sample safely fell
back initially. All six matched startup visits used raw with zero
strip reads: median native crown cold 534→2.0 ms, warm 211→1.9.
Whole cold activation 9850→10128 ms (mixed), warm 6439→4565 ms.
Steady parked 6.21→6.80 draws/s, p95 500→400 ms; moving
5.64→5.01/s, callback p95 550→617, input 610→675 ms (worse all
three pairs). Hold current variant and try eliminating its persistent
cap canvas, preserving the exact CPU bytes and original ephemeral draw.
No selected renderer or public preview has changed.
Raw `results/retained-crown-cap-{pixels,startup,workload}-20261227.json`.

### Independent Codex pond control: narrower upload bands held

The exact CPU-cutout parent 92d107 was tested in an independent
software-GL Chromium workspace. Six tighter strips transfer 36,388
vs 41,963 pixels per pond refresh (-13.3%), with 6 vs 4 commands.
All 112 original raster comparisons (including 39 feeding frames)
were byte-identical; 71 unit checks, lint, staged smoke and native
desktop/touch feeding passed. Cold input p95 328→272 ms but warm
252→258 ms and warm callback p95 40.6→40.0 ms. The standard release
fixture timed out because its prior /try/ route omits the expected
batch parameter; it is not a release pass. The worker held patch
0c0a493f6876 as a negative control, no source integrated or published.
The full raw evidence archive is preserved separately for review.

Additional exact staged crown candidate regression checks: 73/73 units,
17 trusted interactions, all four fullscreen/touch/context-loss shapes,
staged production smoke and sharp GPU unavailable/native fallback pass.
The real nested opt-in route resolves the content-hashed prepared raw cap
in both production-safe fallback and actual software GL, zero page errors.
The frozen same-pose global comparison still misses strict gate
(mean 1.3771/255, 3.6146% pixels >10), and all hidden sources return after
forced context loss. These correctness checks do not reverse the held
moving-performance decision. Raw consolidated test evidence:
`results/retained-crown-cap-qualification-20261227.json`.

New fixed-input hosted diagnostic `tools/compare_fixed_input.py`
uses asynchronous trusted CDP pointer dispatch at the same scheduled
count and coordinates in both arms. Record actual delivered event
count/coalescing, scheduling drift, input delay, active-window RAF gaps
and drained world draws independently. Unlike synchronous mouse moves
blocked by browser response, sends are scheduled on wall time. Software
GL only; it does not measure hardware scanout or guarantee all events
present. Syntax checked, runtime calibration pending.

### Ephemeral crown and static/mutable atlas page proofs

Ephemeral crown variant b621fa269278 retains the exact raw CPU source
but uses an ephemeral cap canvas, matching native source lifetime. All
eight normal density/viewport/motion rows were byte-identical (six
prepared on the first paint; one narrow detail visit prepared after a
native fallback, one detail visit retained the safe original path).
Missing asset and explicit native rows were likewise byte-identical;
the simulated noncanonical fallback had 414 differing channels, mean
premultiplied 0.01826/255 and 0.124% >10. It did take native fallback,
but this did not meet the strict zero-over-10 fixture. Do not call a
failed proof exact; retain isolated and investigate native repeatability
before inferring the raw cap caused a fallback-specific variation.
No steady qualification was run automatically after this failure.
Raw `results/retained-crown-ephemeral-pixels-20261227.json`.

The separate static/mutable atlas pages lab 0b8e0d1b0830 passed all
40 actual WebGL byte-identical ordered draw frames, including updates,
visibility, sharing, source cropping and shadows. The fixture's two
pages hold 7,584 and 480 pixels respectively, with the original exact
transfer counts/areas matching every frame. This uses a single draw,
no extra visible surface or double upload. Actual whole-scene allocation
and movement comparison still pending.
Raw `results/retained-split-atlas-pixels-20261227.json`.

Static/mutable atlas page workload completed (3 matched pairs):
atlas 8,453,148→8,433,237 pixels (-0.24%), parked 6.44→5.33
draws/s, moving 4.89→4.52/s; input p95 625→827 ms,
callback p95 633→600 ms. Moving logical transfer/draw median
257,970→291,107, likely differing source cadence; two moving pairs
regressed. Reject the second texture page: splitting the resources
does not improve the target workload enough to justify it. Keep
the single atlas selected. Raw
`results/retained-split-atlas-workload-20261227.json`.

### Larger input-aware prime batch: held

Fresh serial 3 cold/warm pairs, original vs larger input-aware
batch (12/4ms, original 6/2ms): activation submit median
cold 12367→9353 ms, warm6656→4909 ms; prime calls
45→23 cold, 45→25 warm, duplicate first-frame pixels
744,629→670,318 cold and 732,122→720,043 warm.
Cold worst callback gap 2000→1683ms, cold first visible
pointer response 506→1226ms; two cold pairs substantially worse.
Warm pointer345→263ms but longest task781→938ms.
The native first-interaction quality requirement is not met
despite shorter total activation, so do not select it.
Raw `results/retained-prime-input-aware-20261227.json`.

Next bounded startup hypothesis: `tools/probe_static_rail_cache.py`
captures the actual original density-2 garden/observatory timber
cache canvases across viewport/profile cases. Only create a
prepared raw cache if source RGBA is exact; leave current original
source and animation pipeline untouched. Syntax checked, actual
capture pending.

### Four-shape guarded world envelope opportunity

The exact instance observer sampled 50–75 ordinary parked/moving
frames per shape. Union of all visible clipped quads plus a 5%
world-pixel guard leaves 7.58% empty on Windows 1536×791 DPR2.5,
17.03% on narrow Mac, 31.10% on portrait phone, and 22.47% on
ultrawide. These are geometric potential savings, not measured
speed gains or proof of coverage for all future interactions.
The complete raw 391-entry-per-shape evidence is preserved; its
SHA-256 is recorded with the summary.

An isolated `tools/build_world_envelope_lab.py` uses a more
conservative envelope from all finite authored source box geometry,
not the sampled alpha bounds. Keep the exact full logical coordinate
system and raster density; the smaller transparent target is chosen
only for ≥10% theoretical empty area. Native sky stays fullscreen.
Before drawing newly visible geometry outside this guard, restore the
native sources and rebuild the original full target. No silent clipping.
Test `tools/check_world_envelope.py` compares the same frozen scene
with and without the crop across four shapes and exercises overflow
rebuild. Lab not integrated; prove visible equivalence and actual
workload before considering any change.

Raw summary:
`results/retained-world-bounds-summary-20261227.json`.

### Real Windows OS build portability and hosted Chrome verification

A pinned three-build diagnostic was triggered on a separate read-only
workflow branch. The first hosted Windows run 52078582307 built the
prior shared artifact exactly, then exposed a Windows-specific path
separator assertion in `waterfall_bake_integrity.py` on CPU cutouts.
The verifier compared the OS-native string against the repository's
POSIX manifest path. Fix to `relative_to(root).as_posix()`, preserving
every original SHA, dimension and channel validation. A regression
test checks both PureWindowsPath and PurePosixPath and actual original
provenance. Applied to clean, CPU and table candidate branches.
No runtime file changed. The second hosted run 52078959958 built all
three exact JavaScript artifacts and passed the new path checks on real
Windows. Chrome paired software-GL diagnostics, fixed-count coalesced
input, and the unforced production route remain underway.
This is Windows OS verification, not the user's physical Intel laptop.

### Equal scheduled input with all coalesced source timestamps

Three independent hosted pairs, five seconds ×24 Hz (120 scheduled
trusted CDP inputs per arm). Every sample accounts for all 120
original events through the delivered/coalesced pointer events.
Exact previously shared pinned runtime 57afa6454963 vs CPU-cutout
383e47980e0d, same Windows-shaped software-GL viewport. Median
delivered callbacks 15→21, source-event dispatch p95 659→464 ms
(-30%), latest cursor dispatch p95 74→46 ms, callback p95
750→517 ms, drained world draws 25→30. All three pairs improve
individual coalesced source delay and callback p95, and each
candidate delivers more callbacks and complete world submissions.
Together with the previous blocking-travel comparison this supports
an ordinary Windows test of CPU-cutouts, without a physical 60 FPS
claim. The real Windows OS diagnostic is separate and still underway.

CPU-cutouts vs table-light 5aaafbc1bd6c on three fresh pairs:
delivered callbacks 23→20, original source-event p95 428→473 ms,
latest dispatch p95 44→49 ms, callback p95 517→533 ms, drained
world draws 34→37. All three deliver all 120 source events; source
tails worsen in two of three, despite a local texture reduction and
the prior blocking-travel improvement. Keep table-light isolated,
not the selected ordinary-use candidate, pending hardware feedback.
Raw `results/retained-pinned-vs-cpu-fixed-input-20261227.json`
and `results/retained-table-light-coalesced-fixed-20261227.json`.

### Guarded world envelope, corrected sampling alignment

The first cropped-world lab showed an avoidable full-image sampling shift
on mobile and ultrawide Chromium. A same-density crop is not sufficient:
the browser snaps the replaced canvas CSS paint box before sampling.
Expand each guarded crop boundary to a logical pixel mapping within
0.02 CSS pixels of a whole CSS pixel, then use integral CSS edges.
If such expansion erases the 10% theoretical savings, use the full target.
The aligned 008198714929 runtime was measured with the same exact artifact
and full/cropped routes, no source scale change.

Actual Windows-shaped viewport retained the full target (mean difference
0.110/255, 0.334% pixels >10, corresponding to run-to-run control).
Narrow 709×775 DPR2 saves 17.03% physical target pixels, mean 0.074/255,
0.224% >10. Mobile 390×844 DPR3 saves 30.92%, mean 0.039/255,
0.027% >10. Ultrawide 2560×1080 saves 20.62%, mean 0.069/255,
0.192% >10. All three cropped cases exercised a deliberately moved
rocket outside the crop: restore to original fullscreen target with
one guard fallback and two total graph preparations, no loss of art.
The comparison is a same-pose screenshot, not broad animation acceptance.
This is still an isolated lab: Windows-sized target cannot benefit
from a crop of the empty viewport border, and mobile whole-scene
workload is not yet measured.
Raw `results/retained-world-envelope-aligned-pixels-20261227.json`.

### Source-exact prepared timber caches

Isolated CPU-cutout descendant b302df9c2029 restores the original
density-two RGBA cache for garden rail/vines and observatory rail instead
of rerasterizing source-sampled timber on the startup thread. Record
the exact compact rail-material identities: detail mode intentionally
uses a different native source. Add 108,917 compressed bytes across
two verified raw assets. The native fallback remains authoritative
when explicit native, detail source, missing or not yet ready assets.
Actual source-canvas comparison across 6 matched visits (both light and
detail widths, missing assets and explicit native) produced zero
differing channels for both authored sprites. On the light desktop visit
targeted paint times were garden 489.9→1.0 ms and observatory 357.8→0.5
ms; narrow 178.7→1.0 and 56.0→0.8 ms. These are local debug paint
costs, not FPS or full first-input measurements. Cold/warm and whole-
scene fixed-input validation underway before candidate selection.
Raw `results/retained-timber-cache-pixels-20261227.json`.

### Remaining full-scene visual difference localization

On the already-frozen CPU-cutout 3840×1978 native/GPU screenshot pair,
raw mean absolute channel difference is 1.363/255, with 3.502% pixels
having a max-channel delta >10. The annotated difference concentrates
along foliage, dome roof ribbons, roof/monitor edges, and furniture
outlines; the large sky and floor interiors are largely unchanged.
A diagnostic comparison after symmetric 0.8/1.5/3 physical-pixel
Gaussian radii gives mean 0.996/0.653/0.387, >10 fractions
1.535%/0.681%/0.285%. This supports investigating subpixel source
sampling and compositor density rather than wholesale artwork
differences. It does **not** replace the unmodified screenshot gate,
does not excuse blurred rendering, and is not proof of human
acceptance. The full-resolution original captures remain preserved.
New repeatable `tools/analyze_visual_registration.py`; raw
`results/retained-cpu-registration-diagnostic-20261227.json`.

### Windows-hosted runtime diagnostic completed

Real Windows runner, installed Chrome 159.0.8154.113, forced ANGLE
Vulkan SwiftShader for reproducibility (not the Intel hardware target).
All pinned artifacts built byte-identically. Prior 57afa6454963 vs
CPU-cutout 383e47980e0d: three matched moving visits each improve
world submission throughput, original upload area and input tails.
Median moving submissions 1.53→2.15/s, callback p95 1109→859 ms,
input p95 954→812 ms, uploads/draw 1,027,821→409,258 (-60%).
GPU activation 50.96→26.70 s (-48%); parked callback p95
703→438 ms. Slow software-GL rates are explicitly not physical FPS.

Two independent fixed-count pairs on the same Windows host, all
120 original/coalesced events accounted for in every arm:
original source p95 992→488 ms (-51%), latest delivered-event p95
777→136 ms, callback p95 1164→805 ms, delivered callbacks
76.5→99.5, drained world draws 10→12. Both pairs improve the primary
source and callback tails. CPU retained candidate also passed actual
Windows nested production route (native fallback under unforced VM
graphics, pointer and pond feeding correct) and forced lab WebGL2.

Table-light was not selected. Only its first ordinary pair completed;
round-two candidate activation exceeded the 120-second fixture deadline,
reason not captured. This fails the workflow, not the completed CPU
vs prior comparison. Two table fixed-count pairs also worsened original
source p95 529→599 and callback p95 820→1195 ms with fewer delivered
callbacks despite matched input count. Do not rerun or promote it
without evidence changing the decision.

Run [52078959958](https://github.com/Nate27624/Site/actions/runs/52078959958),
artifact 17964198712 passed ZIP integrity and SHA256
a9e320ef177959b40ee27b2c06145114c7ad1bbc94b38a56806e012f82d2dfbf.
Full raw output is preserved; summary
`results/retained-hosted-windows-20261227.json`.
Only CPU-cutouts is preferred for an ordinary-use test, not released.

Prepared timber follow-up: three cold/warm pairs completed with exact
prepared raw modes. Median local paint, garden 653→1.3 ms and
observatory 105→0.5 ms cold; 263→1 and 155→0.4 warm. Cold scene
paint 5142→4963 ms, worst gap 2333→1633, but activation 9167→9609
and callback p95 550→683. Warm activation 4533→5225, worst gap
283→400, callback p95 183→300. Three ordinary workloads: moving
5.39→5.64/s, input p95 535→563 (two pairs worse), callback p95
517→500, parked 5.8→5.9/s. Three fixed-count pairs (all 120
source events accounted per arm) improve source p95 526→479 ms in
all pairs, aggregate callback p95 600→550, delivery 22→23 and
draws 37→38; individual callback p95 worsens in two pairs.
Hold isolated pending stronger first-usable-input evidence: local
paint and source-event improvements are real but warm startup
and ordinary input regressions prevent selection. Preserve exact
candidate patch and test archive for any follow-up. Raw
`results/retained-timber-cache-{startup,workload,fixed}-20261227.json`.

### Fixed-schedule input through initial load: explicit remaining hitch

New startup replay sends 80 trusted CDP moves beginning at navigation
commit, without waiting for DOMContentLoaded or synchronous mouse-move
acknowledgements. Two counterbalanced cold/warm pairs compare the
exact prior pinned artifact and CPU-cutout. First visible player
(observed in RAF, not measured scanout) improves in both pairs:
cold median 1828→325 ms, warm 440→129. Kitchen paint cold 12032→2865,
warm 16264→762; GPU activation cold 18093→15353, warm 22951→5434.
Warm worst callback gap improves 5975→1733 ms; cold worst gap
2117→3042 worsens, although p95 gap 1317→1125 improves.
Importantly, original source-event p95 during loading is worse:
cold 1466→2774, warm 566→1406 ms. Both cold prior arms miss the
initial event before the page listener; all candidate arms match
all 80 scheduled timestamps, and one candidate warm sample has two
duplicate coalesced copies. New timestamp-deduplication helper reports
unique matches, duplicates and missing inputs; corrected raw rows
preserve original event arrays and report matched source p95.
This means the first usable pointer and steady-state candidate are
substantially improved, but intermittent boot-time input blockage is
not solved. Do not describe startup as hitch-free.
Raw `results/retained-pinned-cpu-startup-inputs-20261227.json`.

### Mobile envelope workload (same density, exact same artifact)

Three paired software-GL visits at 390×844 DPR3 compare the guarded
same-density 30.92% crop with the full framebuffer. Parked median
8.08→9.53 draws/s, moving 6.69→7.18/s, moving source-pointer input
p95 473→395 ms, callback p95 400→350 ms. Two moving pairs improve,
one regresses (8.29→6.33/s and 295→395 ms input). No crop overruns
in actual movement. The earlier forced overflow restores the full
target. Fixed-count mobile replay and separate ultrawide workload
are needed to establish any broader benefit; no primary Windows
target improvement, no selected runtime change.
Raw `results/retained-world-envelope-mobile-workload-20261227.json`.

### New shader experiments (isolated)

Flat interpolation for the eight per-instance constants (UV clamps,
alpha, grade, ramp, shadow and parent clip) preserves all actual 16
rotated/effect WebGL fixture captures byte-identically; candidate
b2ba8ed6dbfe has exact same source art and motion, no extra draw.
The whole-scene paired test is pending. Separate parallel compile
prototype starts the exact existing shader program via KHR extension
while native startup remains visible, polls completion before linked
status, transfers program ownership once, disposes on resize/context
loss/timeout, and preserves synchronous path when unsupported.
Mocked GL tests pass cleanup and link/error scenarios; actual
extension and staged route proof queued. No runtime selected.
The role-partition canvas build failed the unchanged-kitchen-payload
gate after genuine full rebakes, so no benchmark ran; hold (not
permission to rewrite authored assets). 

Mobile envelope fixed-count follow-up: all 120 source timestamps
accounted for in all six arms. Median original-source p95 296→279 ms,
latest dispatch 53→51, callback p95 unchanged 350, delivered events
36→39, world draws 49→57 (+16%). Every pair increases draws; two
improve source p95, one regresses slightly. Broader shape and
interaction validation still required before integrating into the
common renderer. Windows full-frame behavior is unchanged.
Flat-varying ordinary workload three pairs: moving throughput
5.58→5.93/s improves each pair, input p95 696→598 ms (2/3 improve),
callback p95 600→450 (2/3 improve), parked 6.44→6.70/s.
One baseline arm was notably slower, so independent fixed-count
replay remains necessary; no selected runtime change.
Raw `results/retained-world-envelope-mobile-fixed-20261227.json`
and `results/retained-flat-varying-workload-20261227.json`.

### Hold broad framebuffer crop and input-aware room priming

Ultrawide 2560×1080, fixed density 20.62% cropped target, three
matched software-GL ordinary movement pairs: source-pointer input
p95 486→609 ms, worse in every pair; callback p95 500→567, world
draws 5.66→5.78/s. Mobile gain does not establish a cross-device
selection; keep the isolated aligned crop and unchanged preferred
Windows renderer, which did not qualify for cropping.
Raw `results/retained-world-envelope-ultrawide-workload-20261227.json`.

Same exact CPU candidate, existing input-aware `prime=budget` startup
query against normal room priming: three fixed-input cold/warm pairs.
Cold first player 339→251 ms, activation 12711→11983, worst callback
1833→1850, matched source-event p95 1494→1802. Warm first player
136→139, activation 5253→9862, worst callback 867→2067, matched
source-event p95 737→1662; all three warm source delays worsen.
Hold the existing budget option; limiting each first-paint batch did
not remove the expensive individual paint and extended warm stalls.
Raw `results/retained-room-priming-budget-inputs-20261227.json`.

### Flat constant varyings: additional independent replay

All six arms account for 120 original inputs per arm. Compared with
preferred CPU 383e47980e0d, candidate b2ba8ed6dbfe increases drained
world draws 25→31 (+24%; all three pairs), delivered events 16→19,
callback p95 883→617, latest delivered-event p95 278→55.
Original-source p95 748→767 (aggregate +2.6% despite two of three
counterbalanced pairs improving). This remains mixed, not a verified
universal improvement or a replacement for the CPU candidate.
Isolated artifact visual and regression tests plus nonblocking GPU
command diagnostics are underway; no actual hardware FPS claim.
Raw `results/retained-flat-varying-fixed-20261227.json`.

### Parallel shader and role diagnostics

Built isolated 08f016c494e0 with asynchronous WebGL program
preparation using the [KHR specification](https://registry.khronos.org/webgl/extensions/KHR_parallel_shader_compile/).
The actual local Chromium/SwiftShader does not expose KHR; both
available-probe and deliberately denied routes correctly fell back
to the existing synchronous compile, activated WebGL2, displayed
trusted player movement, and restored every native source on real
context loss. No async-driver benefit is claimed. New synthetic
completion-status control will verify the deferred handoff path
with real shaders, not simulate driver speed. A separate lab submits
both shaders/link before graph preparation even when KHR is absent,
then checks link validity after the graph is ready; link may block
on unsupported drivers, so only measured startup tails decide.
Mocked ownership/cancellation tests pass; stage proofs pending.
Exact source patches in `experiments/{parallel,deferred}-program-lab.patch`.
Raw actual fallback `results/retained-parallel-program-route-20261227.json`.

Role-partition rebake second attempt narrowed the mismatch: the
other four encoded authoring payloads were exact, but freshly baked
masonry PNG had one RGBA channel differing by one unit. Strict exact
source-art gate still fails, so do not replace the original material
or manufacture a passing provenance hash. New same-artifact,
test-only context backing control adjusts the unselected named
scene/bistro role at first 2D context acquisition and records actual
context attributes; it leaves authoritative stage bytes and detached
explicit readback contexts intact. Test before considering any
runtime source/provenance change.

Windows early-input diagnostic run 52082212614 built both pinned
runtimes byte-identically but the first prior arm timed out waiting
for active GPU at 120 seconds. No complete arm or comparison result.
The harness now preserves terminal native fallback/timeout inputs,
stage state and errors, continues otherwise independent arms, and
still fails when a GPU arm is invalid. Exact retry 52082947049 is
underway; no claim that boot-time source latency is solved.

### Native reference variance isolated; actual synchronous GL stall found

Repeated the noncanonical dome-crown fallback fixture three times
each with the unchanged original and ephemeral cache candidate.
All candidate visits used native fallback; two reference visits and
all three candidate visits were byte-identical. The first reference
visit differs from every other visit, including the other two
reference visits, by exactly the earlier 414 channels (max 37,
0.124% >10, premultiplied mean .01826/255). This establishes that the
prior strict fallback discrepancy is present in the unmodified
reference itself; it does not establish a candidate-specific paint
regression. Keep exact normal/transformed verification and do not
relax the visual gate. The ephemeral candidate now merits matched
boot/steady validation; the persistent-canvas candidate remains held.
Raw `results/retained-crown-fallback-repeatability-20261227.json`.

The optional GPU timer extension was actually available under hosted
SwiftShader for the flat-varying test. Diagnostic moving clear+draw
median 61.12→47.81 ms (six samples each), p95 96.14→98.16; parked median
62.54→59.37 (five/six samples). This measures software GL command
execution, not physical hardware or user frame presentation.
More important to startup: actual gl.getError host call after first
retained draw blocked 645 ms on baseline and 1474 ms on candidate;
first active partial-upload check blocked another 692/296 ms.
A later candidate active periodic check blocked 204 ms.
No checks removed in this diagnostic. New isolated real-canvas
capability probe before atlas priming tests the same DOM subrect
API rather than synchronizing the busy atlas on its first active
partial upload. Initial/later publication checks and full-upload
fallback preserved; mock unit passes and exact GL mixed upload
fixture queued. Separate unpack-state caching proposal keeps defaults
at public batch boundaries and full-source writes, with actual
mixed/forced partial failure fixture pending.

Flat frozen-artifact comparison at Windows shape mean .205/255,
fraction >10 .471%, same source count and atlas, zero page errors.
Detail arm did not activate within 120 seconds before producing a
comparison (first baseline arm, no detail screenshot). Full
qualification therefore has not passed; keep isolated. Raw
`results/retained-flat-varying-artifact-pose-partial-20261227.json`
and `results/retained-flat-varying-command-profile-20261227.json`.

Test-only emulation of KHR completion (actual software driver lacks
extension) successfully waited two frame polls, transferred the
real linked program exactly once, performed no synchronous individual
shader status queries, activated original scene/interaction and
restored all native sources on real context loss. This validates
handoff control logic, not real driver support/speed.
Raw `results/retained-parallel-program-emulated-20261227.json`.

Exact source patches for the two newly measured-command-driven
experiments are retained separately:
`experiments/atlas-unpack-state-lab.patch` and
`experiments/early-partial-probe-lab.patch`. Both descend directly
from the preferred CPU source. The first avoids redundant
pixelStorei commands within a batch but restores three unpack
defaults before full texture writes and at public batch boundaries.
The second tests a tiny subrectangle of an actual registered scene
canvas on the fresh GL context (temporary texture, no extra visible
surface), before expensive atlas initialization. It retains the
original full upload fallback, first publication check and later
error detection; only a validated capability replaces the first
active subrect check. If no eligible source exists, retain the
original first active validation. The control fixtures include
mixed full/partial uploads, immutable crop, exact visible pixel
readback and a deliberately failed partial upload; no rollout until
those and real pacing checks succeed. Prototype unit assertions pass.

Deferred link check without KHR: exact runtime 7dc010c0e4fa,
actual software-GL supported/denied routes both transfer the real
deferred-linked program, no individual compile-status check, and
actual context-loss fallback restores the source stack. Three paired
fixed-schedule startup tests all valid: cold first player 307→236,
GPU activation 9845→10003, worst gap 1700→1717, matched source-event
p95 1456→1673. Warm first player 163→221, activation 4815→5702,
worst gap 750→1000, source p95 733→873. Hold the deferred-without-KHR
variation, as shifting the same compile work does not deliver stable
boot responsiveness. The genuine KHR path remains unmeasured because
this driver does not expose it; its synthetic handoff is a correctness
test, not a performance result. Current preferred CPU renderer intact.
Raw `results/retained-deferred-program-{route,startup-inputs}-20261227.json`.

### Windows startup-input retry: seven valid arms, one asset transport failure

Actual Windows Chrome 159, forced software GL, exact prior and CPU
artifacts rebuilt and checked by SHA. Retry [52082947049](https://github.com/Nate27624/Site/actions/runs/52082947049)
completed all eight observation arms and preserves actual errors.
All four CPU arms activated with zero page errors or failed asset
requests. Three of four prior arms activated. The invalid second
prior cold arm had six explicit localhost asset connection refusals,
including both kitchen atlas/owner images, fell back to native
kitchen encoding and remained in kitchen settling after 120 s.
Do not count it as a renderer speed result or as a failing CPU arm.
The overall CI run is explicitly failed because one prior arm was
invalid; there are three valid matched pairs.

Cold first pair, prior→CPU: first visible pointer 2642→1295 ms,
kitchen presentation 64639→4379 ms, GPU activation 89386→36933
ms, matched original-event p95 2196→1946, worst callback gap
2672→2563 ms. Second CPU cold also activated at 37312 ms; do not
compare it to the transport-failed prior cold visit.

Both warm pairs are valid and each improves first visible pointer,
activation, matched-source input latency and callback tails.
Warm median first player 576→252 ms, activation 55661→31147
(-44%), kitchen presentation 32445→2850, matched-source p95
941→884, worst callback gap 1930→1406, delivered callbacks 32.5→42.
Every arm accounted for all 80 scheduled original inputs. Software
GL warnings still show GPU stalls due to ReadPixels, and the valid
cold pair still has multi-second frame gaps. This is strong
independent Windows-hosted startup evidence, **not** certification
that initial loading is hitch-free or that an Intel laptop reaches
60 FPS. Preferred CPU runtime unchanged; the later shader/cache
experiments remain isolated.

Raw artifact 17966320037 ZIP verified SHA256
90b5d4380f3324079d88936441286bc3147b2fc85155def9a1904d7f2e722b37.
All original event arrays and failed-request URLs are retained in
the archive. Summary
`results/retained-hosted-windows-startup-inputs-20261227.json`.

### Cloud restart recovery and exact upload experiments

The cloud workspace was re-provisioned between checkpoints, so the
uncompleted local benchmark queue and unuploaded raw role-diagnostic
files were lost. Recovered the exact clean and preferred CPU source
trees from GitHub and the verified crown experiment archive from the
Library. Rebuilt the original CPU artifact 383e47980e0d, unpack-state
6afdd99e1bee, early partial-probe 0b5db72721c5, and ephemeral crown
b621fa269278. The CPU and unpack JS SHA256 values match the prior
verified artifacts; crown revision also matches. No production route
or selected candidate changed.

The completed same-artifact role override experiments before the
restart support retaining both CPU-backed named roles. Scene-only
removed 20 bistro hints, moving submissions 6.26→6.19/s, input
p95 553→596 ms. Bistro-only removed 110 scene hints, moving
5.68→5.08/s and input p95 563→783 (all three pairs worse).
These are observed checkpoint summaries; the raw local results
were not saved before the cloud restart. Do not interpret as
physical device FPS. No role partition selected.

The unpack-state lab completed 40 actual GL matched mixed-upload
frames before restart with identical visible channels and transfer
sizes; both arms took the deliberately injected full-upload fallback
once and restored all unpack state. Calls 288→244 (-15%). Its
ordinary performance workload was interrupted, not a completed
measurement. The new workspace rebuilt this exact source, but local
browser launch is blocked by the environment's socket restrictions.
Re-run the actual GL proof and Windows-hosted comparisons using
the isolated diagnostic workflow instead, with no security or
correctness bypass.

Windows Chrome exact-upload diagnostic run 52088596527 separately
stages the two text-only source patches from the preferred CPU
parent, verifies exact runtime SHA, runs the mixed-upload pixel
fixture, then compares unpack ordinary/fixed input and early
partial-probe synchronization/startup. Both jobs are on hosted
Windows forced software GL, not physical Intel hardware. No
homepage or pinned preview update.

Reconstructed flat-varying b2ba8ed6dbfe also matches its prior JS
SHA. Fresh lint/module-graph checks pass for unpack, partial probe,
and ephemeral crown; restored complete unit suites 73/73, 73/73,
and 74/74 respectively. Crown lint needed the two legitimate
browser API names Response and DecompressionStream registered in
the test-only global allowlist; runtime bytes are unchanged.
Unpack and partial local mock-state tests also passed explicitly.
Raw unit reports in `results/retained-{unpack-state,partial-probe,ephemeral-crown}-restored-units-20261227.json`.

### One-time initial GL validation experiment

The measured first publication error check synchronized a busy GPU
queue for hundreds of milliseconds. Early partial capability probing
targets the next active upload check; a separate, not selected startup
experiment instead targets the first publication itself. It submits
one hidden validation draw, keeps the original native stack visible
and checks GPU completion with a zero-timeout fence poll on subsequent
frame callbacks. Only after the fence signals does it check actual GL
errors and publish a freshly rendered current frame. No steady-state
fence pacing, animation throttling, or correctness check removal.
Unavailable sync falls back to the original synchronous validation;
error, timeout, context loss and disposal retain native fallback.
Unit checks cover successful nonblocking poll, failed sync, link/GL
failure, timeout, and idempotent disposal.

Isolated exact artifact ddee8f8b86ee, JS
a0a5d2afe6d981279854259c87266dbb39f23809d029f443f4c7183cf6e8bfc3.
The prototype patch is saved as
`experiments/initial-fence-validation-lab.patch`. Actual staged proof
checks hidden validation and absence of source masks on real polls,
including a test-only two-poll delay and no-fence fallback, then
trusted player movement and native restoration on real context loss.
It is not a measured optimization until that proof and paired input
tests pass on a real browser. Local browser launch is presently
unavailable after cloud restart; hosted Windows diagnostics are the
current verification environment.

The ephemeral crown is now recoverable from a **text-only** source
and deterministic generator patch as well:
`experiments/crown-ephemeral-reproducible-source.patch`. It contains
no prepared binary or generated provenance; testing on another OS
must freshly capture the authoritative original cap and verify its
raw RGBA against the eight-visit original proof before producing
an ephemeral test artifact. Existing binary Library archive remains
the exact reconstructed local source. Nothing is uploaded to the
public runtime or deployed by a generator test.

### Actual Windows upload diagnostic completed

[Run 52088596527](https://github.com/Nate27624/Site/actions/runs/52088596527)
both independent Windows jobs passed exact staging, 40 actual WebGL
mixed/cropped/full/forced partial-failure pixel frames, equal upload
payloads and fallback once per arm. These are real Windows OS and
Chrome 159 tests using forced software GL, not physical Intel FPS.
The larger diagnostic server backlog avoided the previous asset
connection refusals; all eight partial startup and all unpack
movement/fixed-input arms are valid.

**Unpack-state 6afdd99e1bee** reduces redundant driver state calls
288→244 (-15%) in the exact fixture. Three paired ordinary moving
visits: input p95 496→355 ms (each pair improves, although the first
two by only 6 and 5 ms), callback p95 375→375 ms, world submissions
3.55→3.35/s (two pairs improve, one regresses); activation mildly
improves in all three. Two independent 120-input pairs account for
every scheduled source event in each arm. Original event p95
194→184 ms, callback p95 453→297 ms, latest event p95 112→122 ms,
delivery 106→105, draws 22→23. One pair source p95 worsens, so this
is a modest candidate, not a universal performance gain. Keep
isolated pending full trusted interaction and viewport/fallback
qualification and actual laptop feedback. Raw artifact
17968261298, SHA256 953abd92509946a2226ba0cdff05964ed9603515814b1edd1c65f190406ef1aa.

**Early partial capability probe 0b5db72721c5** removes the measured
first ACTIVE getError synchronization, but the fresh probe itself
introduces pre-active driver checks (observed 186 and 250 ms on
this hosted command trace); startup check still blocks 569 ms.
Two valid matched startup pairs: cold matched source-event p95
875→749 ms (split directions), activation 16955→17839 ms,
first player 717→756 ms. Warm original-source p95 419→975 ms,
activation 12918→14144 ms, latest dispatch 131→857 ms; one
candidate warm arm substantially regresses. Hold: moving a sync
does not reliably remove latency, despite exact mixed-upload
pixels and actual capability support. No candidate selected.
Raw artifact 17967413330, SHA256
ec91924d295b81f14fbd4bbc54c6c0c73389d0405f549ba63f5002a8e5c01d1c.
Summaries `results/retained-windows-upload-{unpack,partial}-20261227.json`
and full raw CI archives saved to the owner's Library.

### Crown pre-bake cross-OS source gate did not pass

The reproducible source-only Windows crown job on
[run 52089489218](https://github.com/Nate27624/Site/actions/runs/52089489218)
built the exact original CPU artifact. Its fresh native cap captures
were stable across both desktop motion preferences, but the desktop
raw SHA values differ from the verified Linux artifact for BOTH
light and detail. The first narrow light capture then differed from
the Windows desktop reference by 538 RGBA channels. This is a
reference renderer cross-shape/cross-driver difference, not an
approved prepared cache. The source capture gate stopped the job
before any candidate art generation, staging or performance test.
Hold this universal pre-bake; do not substitute a Windows-only
texture or relax the evidence gate. Any future approach should
preserve the native pixels locally and invalidate on source,
registration, density and browser changes. The source-only
generator and exact original Library archive remain recoverable.
Raw partial capture in
`results/retained-hosted-windows-crown-bake-partial-20261227.json`,
artifact17967908852 SHA256
9b17880abcccb8c96320ce76506c158c135d58ddda189e5d18bb0edd854cfa34.

### Windows upload-state qualification — 09:49 UTC

Actual GitHub-hosted Windows Chrome software-GL run [52089782262](https://github.com/Nate27624/Site/actions/runs/52089782262), job 161065596868, completed successfully. Diagnostic commit a46efa6e99eb4f6559559542d9189c80a97fef5a; candidate runtime 6afdd99e1bee, main SHA256 6295f35327692b8e77806942f7bdad0d00caf2b8336b0509da9d23fd24e7746a. The raw artifact 17968940495 was downloaded and ZIP-tested with SHA256 5c167d4ebb830add450978377040ad2e6b2570ded17d10d9d248efee10de0cc2. It contains 73/73 passing unit programs, all 17 trusted interaction steps, four viewport/context-loss native restorations, and both nested production and lab route checks. The production software-GL route restored native; the lab route activated WebGL and verified the exact revision. Both Windows-sized and compact frozen retained images passed the paired-candidate margin (mean channel deviation 0.189 and 0.054 out of 255; >10 deviation 0.460% and 0.212%). High-detail atlas initialization failed identically in both builds and restored native, with paired native difference 0.165/255 and 0.420% >10. That is a successful fallback check, not a qualified high-detail retained path.

The transparent review tool reads this artifact and the earlier upload performance artifact; all pre-physical comparison gates pass, including exact upload pixels and complete delivered workload. It is an eligible ordinary-use review alternative, not a release or physical-device claim. The 15% fewer unpack-state calls and improved hosted input median are useful, but draw throughput and fixed-source latency are mixed. Keep the prepared-cutout CPU baseline selected until a physical-device comparison and explicit preview authorization. The native-vs-retained fidelity gate remains independently unresolved; the paired candidate screenshots do not measure that difference.

### Initial validation fence — actual Windows result, 09:52 UTC

[Hosted Windows run 52089489218](https://github.com/Nate27624/Site/actions/runs/52089489218), job 161064651396, passed route, startup replay, and command observations; exact candidate ddee8f8b86ee, SHA256 a0a5d2afe6d981279854259c87266dbb39f23809d029f443f4c7183cf6e8bfc3. All 73 unit programs passed separately. The normal hidden fence, injected two-poll delay, and no-fence fallback all activated with trusted pointer events and proved native restoration on context loss. On the instrumented host the initial GL checks moved before active presentation, with no active-state getError, whereas baseline had a 145ms active check. No fence is added to the steady path. Median cold worst callback gap fell 2383→1805ms (both pairs better), warm 1500→1203ms (both better). First visible pointer after commit improved in all four cache/pair comparisons. Cold source input P95 was mixed (1410→1894, 2195→1246ms) and latest cold event P95 regressed 168→263ms. Activation stayed roughly unchanged: 37.4s cold and 32.7s warm. Warm fixed events improved but one baseline arm had 1465ms producer dispatch drift, so the large warm median benefit is confounded. All eight visits were active and 80/80 source events matched. Instrumented GPU medians were close and sourced from only two samples per phase. The native stack remains visible during the hidden validation; driver ReadPixels warnings appeared in baseline startup but not this candidate. These results justify a useful startup design hypothesis, not a stable candidate promotion. Hold independent fence patch until repeat pairs with comparable producer drift and no cold latest-input regression. Raw artifact 17967849783, SHA256 856caf61b82fc06b056cd0beefcc7d97820c07680dd325ed7ff4e7f960f7aa7b, preserved. This runner is software GL, not the physical Intel laptop.

### Compact monitor ink authoring — isolated lab

The largest remaining measured mutable sources include the three-screen monitor ink (593,433 transferred pixels over the prior sampled moving phase). The existing renderer paints a 514×191 source and uploads three dirty subrectangles; this can still require the driver to import/read the full source per operation. This isolated alternative schedules the identical original animation and paints three exclusive 83×95, 90×89 and 89×92 pixel guarded tiles, using exact integer source-space translations rather than rescaling. Total source pixels 98,174→24,083, but steady logical region transfers are slightly larger than the prior dirty rectangles; no performance claim. Uses the existing direct composite pipeline, not an extra world renderer. Original full native painter remains available, active handling skips its redundant paint only while the retained compound is active, and restores its exact current revision synchronously on fallback. Native, reduced motion, typing and animation clocks remain unchanged by design. Source-only patch `experiments/monitor-ink-tiles-lab.patch` against a4e9433d747cce4d0f20317fe9854757708f05e4; candidate runtime 3b8ebffd791b, JS SHA256 60313c6afd4068a2421241f267264c50871ff2656aa4e602b21d55dadc080d68. Unit geometry/clock and lint/build pass. Require exact raw native source recombination across 18 poses, strict actual GL presentation sample, current native fallback, and paired Windows-hosted matched timing before any consideration. Not deployed or selected.

Actual Windows Chrome run [52091953876](https://github.com/Nate27624/Site/actions/runs/52091953876), job 161072561711, verified exact builds and 73/73 unit programs. The separate-source native proof failed strict raw equality on all 18 tested poses: 450–467 channels out of 392,696 differ, maximum delta 2, mean .00116–.00120/255. The independent rotated/fractional GL comparison was within its declared margin (mean .0335–.0371, max 10, no pixels >10), but the source exact gate intentionally failed. Do not label it exact or weaken that gate; no later route/performance test ran. Initial logical monitor area 98,174→24,083, steady prior dirty rectangles 21,979→24,083, so transfer area is not a demonstrated steady gain. Artifact 17968199861 ZIP SHA256 3c0c0bd35debb4f3910aeb5903977e08e98d7e10ebf2383a5bc7a0dd5444e63b preserved. Hold direct re-authoring. A simpler alternate copies the original painted source exactly into small independent tiles, specifically testing whether avoiding repeated DOM subrectangle imports helps; original native painter remains live for fallback. It must pass the same exact check; no extra variant is selected.

The source-copy alternative 348fdbbc5219, main SHA256 579c0ca583b828bfdbd92cc389766f8dc5c0bbcf47f2fae3220d504d74d5d7be, preserves full original native painting and uses exact integer copy compositing into three tiles. It specifically tests smaller independent full-source uploads instead of multiple DOM subrectangles. Source backing state and exclusive texture revision restore are covered by pure checks. The prior re-authoring difference is not ignored: raw equality remains required. No measured benefit yet; test actual hosted Windows and then decide. Patch `experiments/monitor-ink-copy-lab.patch` from exact selected CPU commit.

The ordinary-use route dry-run was successful (52092172021, job161073276887, artifact17968924027, ZIP SHA256 7d50e075395cee606eecdfb5dcd0884ec32abe64308dc6faec0389c42438f461). Every one of 1,032 old staged files retained its byte hash and only 377 intended new route files were added. Original native beta, existing GPU production-safe and actual lab, and new exact CPU production-safe and actual lab route smoke passed. No deployment occurred; main and pinned preview unchanged. Raw `results/ordinary-preview-dry-run-20261227.json`.

### Stronger paired evidence, producer scheduling and original timestamps

The review now requires exact fingerprints for both artifacts, unique matched arm/round sets, explicit matched Windows profile, finite complete metrics, no duplicate original source timestamps, comparable producer scheduling and identical detail fallback reason. Thirteen positive/negative controls pass, including duplicate-arm, same-count duplicate-input, wrong-baseline and unfair producer-drift rejection. The upload-state prior 120-event evidence remains eligible for ordinary-use review: all four arms have 120 unique originals at 49.9–50.1 ms intervals and producer drift 31–43 ms. It is still not an actual hardware test. The fixed replay tool now records original scheduled epoch in the browser timebase, matched/duplicate/unmatched counts and exact query/mode for new runs; the earlier raw timestamp cadence can be independently verified without claiming access to an absent epoch.

Important refinement of the previously reported Windows steady input evidence: the actual prior-GPU versus prepared-CPU fixed-count artifact 17964198712 (run 52078959958) has all four arms' 120 unique source timestamps at the declared 24 Hz cadence, but producer-dispatch P95 in baseline was 261 and 917 ms, compared with 51 and 47 ms in candidate. Thus the 992→488 ms original-event P95 is a whole host observation that includes materially unequal producer delay, not isolated renderer latency proof. Retain the recorded numbers, classify both pairs as confounded under the new producer comparability rule, and do not overstate them. Ordinary moving throughput and source-transfer reductions and the separate early-startup readiness are independent supporting observations; physical Windows remains unverified. New exact repeat at two input rates with fixed producer gate before placing weight on the input-latency magnitude. Raw re-review `results/hosted-windows-prior-cpu-fixed-review.json`.

### Actual Windows follow-up — 10:28 UTC

**Monitor source-copy alternative: hold.** Hosted Windows Chrome software-GL run [52092539886](https://github.com/Nate27624/Site/actions/runs/52092539886), job 161074471106, succeeded at its diagnostic tasks. The exact 348fdbbc5219 build passed 73 units and all 18 raw source comparisons (zero changed channels); rotated/fractional GPU samples remain inside the declared margin and native painting continued while active and was current after fallback (no route errors). Timing does not justify promotion: moving world draws/s per matched pair, prior CPU→copy: 1.80→2.13, 1.95→1.57, 1.95→1.93; median steady upload pixels/draw 400,395→407,476. Moving input callback P95 varied, and fixed-count source P95 769→586 ms in first pair with producer drift 75→43 ms, but second 734→2772 ms with producer drift 656→2734 ms. All four arms delivered 120 unique original events; second pair is confounded. Exact-source change adds copying and two extra upload commands, no robust moving throughput benefit. Retain the original dirty-region monitor and hold both monitor alternatives. Raw proof, workload and fixed replay are in results/hosted-windows-monitor-copy-*.json; artifact 17969642119 (SHA256 abf53845ac946e31af8b693c499c66a8768207a21016a9772d8bfbf8e1bd1132).

**Calibrated replay: insufficient comparable pairs.** [Run 52093253748](https://github.com/Nate27624/Site/actions/runs/52093253748) completed both actual Windows software-GL matrix jobs, exact prior and preferred CPU fingerprints, modes and source backing queries. All six matched pairs and unique original source stamps were accounted for, but the predeclared producer drift gate accepted only 2/3 pairs at 12 Hz and 0/3 at 24 Hz. At 12 Hz the two comparable pairs' original-event P95 median 750→858 ms is mixed/worse; latest dispatch P95 279→173 ms, callback P95 1305→1070 and drain draws 9.5→11, but the minimum three comparable pairs is unmet. At 24 Hz both ordinary pairs drift ~89–99 ms; the third suffers seconds of producer delay (7906→14067 ms). No isolated latency magnitude inferred, and no gate relaxed. Earlier Linux fixed-input replay and independent actual Windows ordinary throughput/source-transfer/startup gains remain useful, but neither establishes physical 60 FPS. Results: results/hosted-windows-fixed-producer-{12,24}hz-{raw,review}.json. Artifacts 17969778373 (12 Hz, SHA256 b379cc3162e86a737b4add5d86ede13dabf54de105235e45195b954e14ac90ef), 17968869944 (24 Hz, SHA256 a7fc6fa6cd0c02d3555c109a60682fcd6ba9d8d0f32822acdc63d5a37bec9913).

**Strict visual qualification remains open.** Actual Windows Chrome frozen native-versus-retained screenshots for exact preferred CPU runtime 383e47980e0d: [run 52093378294](https://github.com/Nate27624/Site/actions/runs/52093378294), both jobs failed the strict raw visual gate, though native restored with no hidden layers or errors. At physical 3840×1978, raw mean-channel deviation 1.378/255, 3.575% of pixels have any channel >10; at 2560×1440, 1.569/255 and 4.367%. Comparison crops show broadly matching scene registration, but softness/detail loss in wisteria/roof foliage and monitor fine pixels on the bounded 2.5 MP retained raster. At 1 physical-pixel Gaussian blur on both screenshots the differences fall to .875/.827 and 1.118%/.927% respectively; this is *diagnosis*, not permission to waive the raw gate. The screenshots are static frozen software-GL captures, not Mac or physical Windows motion/fidelity proof. Do not make retained rendering the production default on this evidence. No blanket resolution increase, no low-cadence mode, no premature promotion; use targeted artwork registration/raster testing or ordinary-use feedback on a clearly labeled isolated candidate. Raw results and localization JSON in results/hosted-windows-native-retained-{windows,compact}-*.json. Original screenshots retained in CI artifacts 17970105338 (Windows SHA256 f8a69690d8ab879ec435961d127b37abdb0553fc972c786a22a285c190397a16) and 17969822372 (compact SHA256 ba31a71461babcb4c55a144a01a5351a5704c04d90c94227a2e0519ad865af42). No published change.

### Production-safe native fallback timing, queued

Prior performance trials intentionally force actual WebGL2 on software GL. They do not answer whether the same underlying candidate improves the ordinary native fallback if a browser rejects accelerated rendering. The new read-only hosted Windows Chrome diagnostic uses the exact prior/CPU build fingerprints and ordinary production mode queries without forced GL flags. Counterbalanced cold/warm visits collect first-visible pointer, full scene and kitchen readiness, parked/moving browser callback cadence, and a fixed count of original trusted pointer events. A sample must actually report native fallback with zero hidden scene sources, the exact revision, and no asset or browser errors; mixed backend, missing or duplicated input samples are not valid comparisons. Producer timing pairs are still evaluated independently. No physical screen-scanout or hardware claim. Run 52095712854 is in progress; keep selected candidate unchanged and do not publish.

### Production-safe native fallback — initial actual Windows test

[Run 52095712854](https://github.com/Nate27624/Site/actions/runs/52095712854), job 161084694196, completed three counterbalanced cold/warm pairs in actual hosted Chrome without forced GL flags. Browser reported Microsoft Basic Render Driver/SwiftShader, not Intel hardware. Both exact prior and preferred CPU production-safe queries restored native with zero hidden sources and no errors. All 12 visits passed the input count/identity check (72 original events in each early and moving phase, 1,728 total), and all 12 producer pair reviews were comparable (P95 scheduling drift 16–21.3ms). First-visible player cold median 229→184ms (all three pairs faster); warm 107→115ms (mixed/worse). Scene-painted median cold 1042→930ms (two of three better), warm 606→573ms (all three better). Early original input P95 cold 72.9→42.4ms (all three better), warm 42.4→38.4ms (two of three better); worst startup callbacks ~133ms cold and ~100ms warm in both arms. Parked callback P95 16.8ms in both.

**Important comparability limitation:** prior's `realm-kitchen-presented` mark means the kitchen source image conversion has finished (state settled), but candidate's mark occurs when the already visible canvas can prime WebGL; fallback then settles in the background. The prior 8.50/9.00s vs candidate .552/.344s mark is not comparable as completed kitchen readiness. At measurement start the prior kitchen was settled and candidate was still settling. The moving cold P95 callback 16.8→33.3ms and event P95 30.7→41.3ms regress; warm callbacks 33.3→33.2ms and event P95 33.7→38.9ms are mixed. This is valid ordinary-use experience while the candidate settles, not a matched fully settled compositor benchmark. Do not omit the regression or claim better sustained fallback. A follow-up now records equivalent initial kitchen-ready mark and actual terminal native settlement, requires both kitchen states settled before parked/moving replay, verifies terminal state after replay, and repeats at 24Hz. New CI run 52098322009; do not relax gate if a fallback fails to settle. Raw original artifact 17971145764 SHA256 f58a2d956e524a3bf3794cd4b2f3a9c4b9085f1aeafa319f03d21c6d24d841c9; compact analysis in results/hosted-windows-production-fallback-summary.json. Unforced native result is independent of forced-software GL and does not establish physical 60 FPS.

### Fully settled ordinary native fallback — actual hosted Windows

[Run 52098322009](https://github.com/Nate27624/Site/actions/runs/52098322009), job 161093128083, passed all 12 visits. Host default Chrome with Microsoft Basic/SwiftShader, no forced GL. Both exact production-safe routes fell back natively and completed all 36 kitchen conversions (35 packed, one encoded); no hidden retained layers at the beginning/end of steady replay, no browser or asset errors. All 3,456 original events matched (144 early and 144 moving per visit), all 12 pair producer comparisons passed (15–21.3ms drift). Thus the earlier settling-state disparity is removed for the steady comparison.

- First visible cold median 271→184ms (two of three faster); warm 90→92ms mixed. Equivalent scene painted cold 1074→1212ms (mixed/worse), warm 661→586ms (better). Equivalent kitchen-ready cold 676→807ms (mixed/worse), warm 354→362ms (mixed). Terminal native kitchen settle cold 8.97→9.10s (mixed), warm 8.11→7.73s (mixed). No large settled-kitchen timing difference.
- Early matched source P95 cold 46.4→44.5ms, warm 43.5→38.3ms (both mixed); worst cold callback gap 150→133ms, warm ~117ms unchanged.
- Fully settled parked callback P95 16.7→16.8ms cold, 16.8ms warm unchanged. Moving P95 33.3ms for **every** visit. Moving original-input P95 cold 33.2→29.3ms (all three better), warm 41.5→38.9ms (two of three better). Raw RAF interval-derived callback rates, not actual rendered FPS: moving cold median 55.22→55.67 callbacks/s and warm 55.67→55.36, roughly flat; fraction gaps >25ms cold 7.8%→7.2%, warm 7.5%→8.4%. This does not establish 60 rendered frames/s on real hardware.

Candidate fallback is safe and comparable after settling, with some cold first-pointer and input benefits but no consistent native frame-throughput gain. The earlier first-use test exposed a transient moving tail during settlement, which remains useful. Do not treat either as a physical Intel result. Keep CPU candidate preferred for retained path evidence; no default promotion. Raw 17971813138 ZIP SHA256 8dbd286a6ce46e08a4694980c3c9a012066ea23a0a1356f97cfc3049a1fb735b; compact summary results/hosted-windows-native-settled-fallback-summary.json.

### Isolated severe frame collapse escape hatch

The user has seen an older live renderer animate around 1 FPS and expects no separate OS-specific site. The exact selected CPU runtime has native fallback for unsupported acceleration and context loss, but not sustained active presentation stalls. An isolated opt-in safety guard watches the existing shared frame boundary only once presentation is fully active and visible. After a 750ms grace, only three or more consecutive gaps of at least 125ms, totaling at least 1,200ms, cause the supported atomic native restoration. Startup, resize/editor and visibility changes reset the sample. One hitch or an intermittently missed frame cannot trigger. The original selected profile stays unchanged; the separate safe laboratory profile still uses the same renderer, no animation throttling, adaptive OS rules, or resolution reduction. This is a conservative severe-regression escape hatch, not a 60 FPS selector or visual fix. Native source state and input handlers remain authoritative on restore. Local lint (158 modules), 73/73 units, runtime exact 62c5c4502202 JS SHA256 c9e5836e21e9665b1699292f1ccc7cdceb9c448b35ecee76f3fd66ee28e994d5, CSS SHA256 b61b47d066da850aec4980037f155f28c3331781a24f90beed7647223b529969 verified. Independent Windows Chrome test injects test-only repeated visible active stalls, requires native fallback exactly once and checks pointer, pond, Daily Dive and kitchen restoration. Ordinary safe mode must reject the hosted software accelerator without the stall guard. Patch preserved on diagnostic branch, not selected or deployed. Further ordinary hardware comparison remains necessary.

Actual hosted Windows Chrome [run 52101931567](https://github.com/Nate27624/Site/actions/runs/52101931567), job 161104689037, passed exact staged fingerprints and 73/73 units. Forced software WebGL laboratory route transitioned preparing→priming→active, then native-fallback once; 4 consecutive severe frame gaps accumulated 1,390.7ms after grace, with 8 injected test-only stalls. Time from active transition to fallback 2.91s on the software runner. All 300 previously hidden sources were restored (zero hidden remaining, no retained canvas), and trusted pointer movement, pond feeding, Daily Dive open/close all passed after restore. All 36 kitchen conversions settled, zero skipped. Ordinary production-safe mode on the same hosted environment rejected software accelerator without activating the stall guard and also passed these interactions and complete kitchen settlement. Both had zero browser/asset errors. This demonstrates the specific recovery behavior, not a throughput/fidelity gain or guarantee on the physical Intel GPU. The original preferred runtime remains unchanged, guard stays isolated pending stable active-route qualification and real device feedback. Raw artifact 17972374832, SHA256 3c0154fb94a1497ba294eb03573c1f3aa0e5ed76b9de84d2c8d423f7c817f280 and result JSON in results/hosted-windows-slow-frame-guard.json.

Additional interaction continuity fixture [run 52105317703](https://github.com/Nate27624/Site/actions/runs/52105317703), job 161115590579, built the exact guard and passed units, but timed out at initial menu-open-and-avatar-visible predicate **before enabling the stall injection**. It did not establish continuity or demonstrate a guard regression. Job log confirms line 32 timed out at the initial condition; raw artifact 17975035196 SHA256 8b3ed106d5b5e7f3aeab9709010d9cbe59126393170a7debb55a2e71ba2bc58e. The earlier proven after-restoration interactions first moved the player normally over the scene, then hovered the menu. The new fixture attempted to start directly over the menu without that initialization. Retry 52108639112 initializes the cursor via trusted normal scene movement first and logs all pre-fault state and timeout diagnostics. It retains the exact runtime, original guard threshold and strict continuity assertion. This is a fixture refinement only, not a runtime fix or a relaxed criterion. Guard stays isolated.

The focused initialized-pointer retry [run 52108639112](https://github.com/Nate27624/Site/actions/runs/52108639112), job 161126241659, captured the cause of the fixture timeout. Trusted scene pointer is visible at priming, menu opens and remains open across active→native-fallback (natural severe software-host gaps, with zero injected stalls), all 300 retained sources are restored. The predicate still tests only the regular scene DOM sprite, which Daily Dive deliberately suppresses while its actual shadow-root `.dive-guide .menu-bot` is presented. Thus false scene-player visibility is expected in a modal and cannot establish whether the actual selection character disappeared. No guard injection enabled and no valid continuity result; retain the failure. Test 52112389069 samples the actual guide (visible CSS, nonzero bounding area, real cloned SVG) while modal is open and regular scene player when closed. It still demands an open menu and actual avatar both before and after fallback, injected stalls, zero hidden sources, and normal close; exact runtime and guard thresholds unchanged. Raw retry artifact 17975858015 SHA256 f0bfddfb718d0393947e87add8f53463ac7fb5d91b84b137f298f6e755f7f07a.
