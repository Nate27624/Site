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

### Eight exact source cutouts, one offline atlas

The largest remaining startup source readbacks were in chart/canopy,
garden trail, middle/corner leaves, console foot correction and rail
material strip. Prepared source-local art now uses one 512×464 PNG
(315,635 bytes after exact recompression, 237,568 decoded pixels).
All eight original tile RGBA roundtrip differences were zero. Exact
reduced-motion room canvases matched the original independent staged
baseline and deliberate missing-resource fallback in both light and
detail; after the furniture readiness barrier the original observatory
rail also matches exactly. Light targeted reads 7→0, detail retains
the original one rail-strip read for noncanonical rail source. Explicit
native mode remains intact. Rebuilt full kitchen rig and presentation
pack after the rail material source change; all five content payloads
were byte-identical, only generated provenance changed.

Three counterbalanced cold/warm Windows-shaped software GL visits,
both arms explicit scene backing; source candidate `98ee5fb11dcf`:

| Median | baseline cold | prepared cold | baseline warm | prepared warm |
| --- | ---: | ---: | ---: | ---: |
| Scene painted | 6360ms | 3960ms | 2352ms | 731ms |
| GPU active | 9624ms | 9553ms | 5323ms | 3828ms |
| Kitchen presented | 2629ms | 2169ms | 829ms | 602ms |
| Targeted synchronous reads | 3606ms | 0 | 1249ms | 0 |
| p95 startup callback gap | 783ms | 400ms | 300ms | 150ms |
| Worst startup callback gap | 2000ms | 1633ms | 517ms | 1317ms |
| Longest main task | 1194ms | 1561ms | 524ms | 204ms |

Scene paint 38% cold / 69% warm faster. The four specific room
hotspots fall from hundreds/thousands of milliseconds to ~1ms; the
new largest source readback is dome crown (310→623ms cold, 18→151ms
warm). GPU-ready improvement is cold flat/warm good; worse warm
largest callback gap remains an unresolved compositor/startup concern.
This is not a Windows hardware readiness claim. Strong exact art and
scene-readiness benefit supports continuing with the combined
candidate, subject to full interaction and workload gates.

Raw: `results/retained-prepared-cutouts-startup-20261227.json`.
Source-only candidate was saved independently on
`performance/prepared-cutouts-candidate` before integration.

### Combined prepared startup art: keep isolated pending moving regression

Combined runtime `5d023d8770bc` passed 71/71 unit, 17 real trusted
interactions (scenario scene backing), full staged production smoke,
four viewport/touch and actual context-loss recovery. Same pose scene
backing mean 1.3601/255, >10 3.5004%, no strict visual pass.
Three matched moving workload pairs, rotation-only baseline vs combined:
median parked6.37→5.57 draws/s, moving5.79→5.49/s, callback p95
500→517ms and moving trusted input p95 532→712ms. All hosted
software-GL, not physical Windows. Two of three moving pairs slower.
Despite excellent exact-source and early scene-ready gains, do not
select combined as the clean default while moving tails regress.
Preserve on isolated prepared-cutouts branch for follow-up.
Hypothesis: prepared immutable Canvas2D tiles copied with default
backing can incur avoidable cross-context transfer when consumed by
CPU-friendly source canvases; test targeted CPU backing and the shifted
dome crown readback independently, with exact native art proof.
Raw `results/retained-prepared-cutouts-combined-workload-20261227.json`
and `results/retained-prepared-cutouts-combined-pixels-20261227.json`.

### Display-scale visual diagnostic with negative control

Physical raw-pixel threshold remains unchanged. A complementary
local luminance structure and edge-energy diagnostic at the actual
CSS viewport reduces sensitivity to subpixel physical raster jitter.
Combined 2.5M world: CSS mean 1.0323/255, blurred1px mean .4824,
local luminance median .99875, fifth percentile .99137,
median detail edge ratio .9215. Negative control same art and scene
backing at 1.6M world: CSS mean1.4910, blurred .6127, fifth percentile
.98444, detail edge ratio .8700. The lower budget measurably softens
the detail, consistent with the earlier visually rejected build.
Neither metric replaces human close-up judgment or releases the raw
strict gate. Keep the sharper selected budget and user preferences.
Raw `results/retained-display-scale-art-diagnostics-20261227.json`,
reproduce with `tools/inspect_pose_quality.py` and isolated raster labs.

### CPU-backed prepared copies and shifted crown hotspot

The small immutable cutout tiles were tested with explicit CPU backing
(`willReadFrequently:true`) to avoid repeated cross-context transfer.
The atlas rebake reproduced the exact same encoded PNG SHA256 and all
8 zero-difference tiles. Actual stable native room pixels match the
original staged baseline and missing-resource/native fallback in light
and detail. Runtime `383e47980e0d`; isolated patch in
`experiments/cutout-cpu-backing.patch`.

Three matched scene-backing software GL pairs against the held combined
candidate: median moving5.30→5.15 draws/s, p95 callback667→683ms,
trusted input683→703ms, host contention extreme in one pair. Against
the verified rotation-only clean runtime, median moving5.90→6.00/s,
callback483→517ms, input557→608ms; parked6.48→6.56/s and p95417→400ms.
Moving throughput is broadly comparable, but latency improvement not
robust. CPU backing does not conclusively fix the previous regression.
Startup qualification and full release-candidate correctness follow;
do not present as physical Windows readiness.
Raw `results/retained-cutout-cpu-vs-combined-20261227.json` and
`results/retained-cutout-cpu-vs-clean-20261227.json`.

The remaining dome crown one-shot 620×24 readback was independently
tested with explicit CPU backing. Actual native light/detail crown
canvases (310×52,620×104) zero differing decoded channels. However,
three paired cold/warm software runs show cold median readback
712.5→828.2ms (worse), warm123.3→112.8ms (slightly better), actual
cold GPU active11165→9749ms but warm4726→5291ms. Tail effects mixed.
The readback still appears to wait for queued source work; a CPU
hint alone is insufficient. Hold isolated patch
`experiments/crown-cpu-backing.patch`. Raw
`results/retained-crown-cpu-{art,startup}-20261227.json`.

### Independent Codex fresh-source synchronization investigation

On verified clean source, wisteria updates consumed ~8 of27–29
texture commands but only .09–.11ms combined; a single shared sheet
expanded transfer from ~4.7KB to131KB/update, no consistent timing win,
1 channel difference by1 across100 poses. Reject shared sheet.

Fresh portal upload averaged4.76ms idle and5.04ms moving in the
hosted diagnosis, compared to .035ms reupload of unchanged source;
CPU hint alone inconsistent. Follow-up GPU-native portal producer
using original mask/masonry, analytic spiral/stars/glow, and hybrid
native stars/glow both lowered median isolated synchronized work
but failed local quality and 1× pacing. Native/GPU/hybrid medians
5.5/2.2/3.55ms at1×, p95 9.3/13.4/15.9ms. At2× native9.2/17.3,
GPU4.35/8.5, hybrid4.55/9.0ms median/p95. Up to1.62%/1.18% opening
pixels >10, max85; 207KiB/829KiB extra source allocation. No pixels
outside actual opening, context loss restores source visibility.
These are isolated hosted SwiftShader proof and completion timings,
not whole-world physical Windows measurements. Reject default,
preserve original art. No deployment.

### CPU-backed copies: candidate qualification against clean rotation

Three complete counterbalanced cold/warm scene-backing visits on
the hosted Windows-shaped run, compared CPU cutout runtime
`383e47980e0d` against clean rotation `f16ed062daf1`:

| Median | clean cold | CPU cutout cold | clean warm | CPU cutout warm |
| --- | ---: | ---: | ---: | ---: |
| Scene painted | 7018ms | 4495ms | 2355ms | 2034ms |
| GPU active | 10574ms | 8652ms | 5166ms | 5181ms |
| Kitchen | 2495ms | 2128ms | 822ms | 785ms |
| Targeted readbacks | 4068ms | 0 | 1241ms | 0 |
| Startup callback p95 | 933ms | 417ms | 233ms | 267ms |
| Worst callback gap | 1383ms | 1500ms | 583ms | 500ms |
| Longest main task | 1362ms | 1018ms | 573ms | 429ms |

All six prepared visits used all eight exact tiles and eliminated the
seven targeted readbacks. The colder startup is meaningfully faster
on this host and warm largest gap improved (unlike the earlier
non-CPU-copy variant); warm GPU-ready flat and cold largest gap
slightly worse. Full correctness: actual baseline room canvas pixels,
native/missing fallback, 17 trusted interactions with scene backing,
four viewport/touch/fullscreen/context-loss cases, staged production
smoke, no-WebGL fallback all pass. Actual physical-size same-pose
scene backing: mean1.3627/255, >10 3.5023%, zero errors and hidden
sources restored. Strict global visual gate remains open.

The median moving rate vs clean was broadly comparable (5.90→6.00/s)
but callback and input tails mildly worse in software. Preserve as
isolated release-test candidate, do not claim 60 FPS or promote it as
a proven universal default. Physical feedback is needed. Existing
preview routes/main unchanged. Raw
`results/retained-cutout-cpu-startup-20261227.json` and
`results/retained-cutout-cpu-same-pose-20261227.json`.

### Lounge table-light retained mesh (isolated)

Five children preserve original painter order: activation constellation
visible for the original 3.6 seconds, static radial halo with alpha-only
updates, original variable-width rotating ellipse strokes in a small
mutable tile, and two original steam strips that hide only for the lifted
mug. Original painters were independently compared byte-for-byte against
the native refactor at 16 actual poses per density (32 exact).
Actual same-pose WebGL local comparison worst mean 0.05362/255 and
0.034% >10, alpha ratio within 1%. At density 1 the retained children
pack to 55,926 pixels vs original 64,800; steady maximum 11,496
uploaded pixels vs original 27,000 guardian rectangle, activation
up to 33,120. Detail steady max 43,472; activation max 128,312.
Repeated identical pose uploads zero. Actual stage activation,
trusted mug lift, and native restoration after real context loss pass.
Staged candidate 5aaafbc1bd6c; whole-scene workload pending.
Raw `results/retained-table-light-mesh-20261227.json`.

Three matched software-GL whole-scene visits complete on exact
CPU parent 383e47980e0d vs table-light 5aaafbc1bd6c. Moving world
draws improve in all three (5.84→5.87, 5.01→5.41, 5.25→5.69),
median 5.25→5.69 (+8.4%). Trusted input p95 improves in all three
(575→456, 669→590, 807→777), median 669→590 ms. Callback p95
median 600→467 ms, with one slight regression. Parked
6.54→6.24 draws/s, p95 450→417 ms. Aggregate moving upload median
245,776→243,164 pixels/draw, modest relative to the local
57% idle reduction. The result is promising and warrants full
staged qualification and fixed-count trusted replay; do not promote
or claim physical Windows performance from these hosted samples.
The user-facing original CPU candidate remains unchanged.
Raw `results/retained-table-light-workload-20261227.json`.

Staged qualification on exact table candidate: lint, 71/71 units,
17 trusted interactions with 18 direct providers/113 children,
four fullscreen/touch viewport and forced context-loss cases,
production smoke, sharp noGL native fallback, original nested
production and lab test routes all pass. The native/retained
whole-world frozen comparison remains outside strict global
threshold at mean 1.3706/255, 3.5427% >10 (CPU parent 1.3627/255,
3.5023%); all native sources restored after real context loss.
Original local table artwork exact in all native comparisons.
Cold activation marks in the matched workload median 9573→8165ms,
scene ready 4805→4708, kitchen 2335→2133, with mixed individual
visits. This qualifies an isolated candidate for ordinary physical
feedback, pending the supplemental fixed-input hosted comparison.
No claim of Windows 60 FPS or default/public release. Raw
`results/retained-table-light-qualification-20261227.json`.

Supplemental fixed scheduled input calibration: both arms receive 120
trusted CDP move dispatches at 24 Hz over five seconds in each of two
counterbalanced pairs. Chromium delivers only 17–18 coalesced cursor
callbacks per arm on this software host. Scheduling drift p95 2–5 ms.
Candidate callback count within the scheduled window 24→27 and 21→23;
callback p95 500→500 and 650→550 ms. Latest delivered event latency
p95 58→427 and 414→413 ms (one large final-event delay drives the
first pair, and the sample is so small that p95 is the maximum).
Latest-event median delay 15→21 and 17→23 ms. Thus the fixed-offer
test is mixed, not independent confirmation of input-tail improvement.
The diagnostic has been extended to record every source timestamp
inside a coalesced callback on future runs. Keep the current CPU
candidate as a conservative test option and this table variant as an
isolated, staged-qualified experiment pending further evidence;
neither is a physical Windows certification.
Raw `results/retained-table-light-fixed-input-20261227.json`.

Enhanced fixed-input replay for three fresh pairs accounts for all
120 source events per arm. CPU parent→table candidate median
delivered callbacks23→20, coalesced source-event p95428→473ms
(two of three worsen), latest event p9544→49ms, callback
p95517→533ms and drained draws34→37. This is mixed; keep isolated
rather than make the table variant the preferred ordinary-use test,
despite exact local native pixels and earlier synchronous-travel
movement gains. No physical Windows assertion. Raw
`results/retained-table-light-coalesced-fixed-20261227.json`.
