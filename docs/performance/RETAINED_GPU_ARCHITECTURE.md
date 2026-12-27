> Research history preserved from the experiment branch. See [selected renderer](SELECTED_RENDERER.md) for the clean candidate; archived laboratory source and tools are at [a474152](https://github.com/Nate27624/Site/tree/a474152a7bb6140bcac42ee8e1f60d76683d1f75).

# Retained scene architecture: stop optimizing the wrong representation

**Status: engineering experiment only; not a release.** The existing native
Mac-quality beta remains the visual reference (`ef6faca7a12d`), and the
production homepage has not been replaced. The earlier low-resolution
shared-world experiment was rejected by the user on actual Mac hardware.

## Why change the architecture?

The physical Windows Chrome report is not a weak-CPU or no-WebGL case:
1536×791 CSS at DPR 2.5, accelerated Intel UHD / ANGLE D3D11 WebGL2, 16
logical processors. The actual report measured 28.93 callback FPS idle,
22.13 moving, movement p95 100ms, 65 long tasks in 15 seconds, and startup
worst 300ms. Scene readiness was 1.49s, but kitchen presentation did not
settle until 5.80s. These are the user's measurements, not a hosted lab
proxy. The actual report does not isolate GPU/compositor vs script cost.

In native high-DPR software Chromium, compositor Commit dominated the
instrumented frame costs. Many incremental startup, grouping and pointer
changes produced mixed results. Preserving hundreds of browser-composited
surfaces and then making each a little cheaper is not the long-term target.
The intended architecture is one scene description, one retained GPU draw
stream, with native rendering as a capability-based fallback. Do not fork
separate Windows/Mac products. Do not default to software GPU or grainy
whole-world raster. A failed GPU path must reveal the original native art.

## Workstreams and milestones

1. **Canonical retained scene state.** Independent texture and geometry
   versions, stable node identity, explicit painter order and per-source
   dirty notifications. Texture changes do not regenerate geometry.
   Geometry changes do not re-upload art. Reorder/reallocate only when
   depth order or membership changes. A pure graph is independently tested
   without needing a DOM. A single ordered atlas draw can consume it.
2. **Separate authoring from presentation.** The current adapter discovers
   the original DOM as a compatibility bridge. Replace it room by room
   with the existing `createVisualRegistry` registration and canonical
   `createLayeredLayout` geometry. Registered room surfaces already signal
   completed paints through `notifyVisualPaint`. Publish the node's
   placement, visibility, texture identity and source lifetime directly;
   preserve pointer hit/seat/occlusion coordinates as explicit metadata.
   A DOM element should no longer be required merely to store a texture.
   Keep the existing native presentation during the migration, and never
   detach an element whose hit/depth/interaction consumer needs its geometry
   until that consumer uses the canonical scene node.
3. **Close GPU fidelity gaps before scaling.** The authored right stair
   rail has an inset clip, the rocket uses a mask gradient, and pointer
   object shadows are receiver-local. Preserve those semantics in the
   ordered atlas, rather than drop the effects. An unknown visual effect
   must fall back, not silently disappear. Native CSS waterfall ribbons
   and crest motion stay native at the correct depth until an exact
   retained equivalent is proven. Native UI and pointer remain responsive.
   Audit texture sampling, clipped edges, color transforms and subpixel
   alignment against the reference. The user's allowance of a few pixels
   is not permission to invent geometry or remove shadows.
4. **Reduce authored texture traffic.** Start with the actual dirty sources,
   not the whole atlas. In steady state, keep immutable pixels in GPU
   storage and update only the surfaces whose writers publish a new
   revision. Reuse vertex storage. Measure texture upload pixels, vertex
   bytes, geometry reads and actual presentation. Move simple layout-only
   motion onto node transforms when it preserves the existing artwork and
   trajectory. No blanket animation throttling or CPU-backed world.
5. **Release acceptance.** The target is 16.7ms/frame and responsive
   startup, not a lower-resolution synthetic FPS win. Retain the exact
   production baseline and same test workloads; check moving, parked,
   interaction, startup, p95/worst gaps, real inputs and visual closeups.
   Hosted Windows software is useful for functional coverage, not proof of
   Intel hardware performance. Actual Mac quality is a hard guard; actual
   Windows 60 FPS remains unverified. Do not ask the user to repeat their
   detailed profiling; a credible, optionally reviewed build is enough
   for a normal-use test. No routine live deployment of this experiment.

## First sharp GPU probe (software GL correctness only)

The lab path uses an opt-in bounded 2.5M-pixel viewport raster and uploads
source textures at original source resolution, not 800/960px whole-world
art. The accelerated path requests WebGL2 without a major performance
caveat and refuses known software renderer names; an explicit lab path can
use software GL solely for geometry/lifecycle tests. The GPU route retains
native waterfall ribbons and can fall back if the atlas exceeds capacity.

| Probe | Output | Atlas | Mean RGB delta (/255) | Pixels >10 delta | Status |
| --- | --- | --- | ---: | ---: | --- |
| Windows-shaped light, initial | 2203×1134 | 202 members, 8.96M px | 3.247 | 12.86% | duplicate clipped stair post; rejected |
| Windows-shaped light, CSS effects fixed | 2203×1134 | 200 members, 8.96M px | 3.205 | 12.70% | strict visual gate still fails |
| Windows-shaped light, full physical-raster diagnostic | 3840×1977 | 200 members, 8.96M px | 3.262 | 12.44% | confirms raster resolution alone is not the issue |
| Mac-shaped detail | native fallback | atlas not active | .1465 | .284% | original native path, strict visual pass |

The original texture atlas consumes ~34 MiB of RGBA storage (not a direct
measurement of GPU residency). The snapshot found 298 scene records, 184
visible; no visible unregistered direct canvas. Approx. 185k texture
pixels were uploaded per GPU draw during the short reduced-motion trace;
no physical hardware performance claim. The actual clip reproduced the
extra stair post in the first comparison; its node UV/geometry now honor
the same inset. A real WebGL small pixel fixture confirms masked fade,
clipping, receiver-local shadow and incremental vertex update. Actual
context-loss test removes the world canvas, clears every source mask,
restores native art and leaves user controls working. Missing GL fallback
preserves native waterfall, receiver shadow nodes, pointer and pond click.

Strict screenshot differences are not waived: the data indicates more
than just a small change in backing resolution. The retained architecture
is an intermediate milestone, not a reason to deploy this build.

## Retained-node milestone

The staged revision `de24c66c93b1` passed 11 trusted pointer, pond feeding,
menu, mug, cat, frog and turtle interaction checks in a 1024×576 CSS
software WebGL fixture, with no errors or native fallbacks. The retained
scene made one initial atlas preparation and 90 ordered GPU draws. It
allocated the vertex buffer only three times (initial setup and two
order changes); 168 localized buffer patches transferred a total
1,018,704 vertex bytes, including allocations. This is a concrete
representation improvement, **not** a physical frame-rate result. The
same normal-motion run still uploaded 90.16M texture pixels in 90 draws
and suffered software-emulator stalls. It confirms that the next priority
is reducing authored texture traffic and avoiding unnecessary source
redraws, not merely faster vertex construction.

The next staged revision `fc674efb6984` adds a first direct-room adapter:
consume the existing authored room definitions and explicit canonical
layout snapshot, prove each eligible node's projection against native
placement, and thereafter obtain its geometry from the model when its
layout transform is unchanged. Hosted visuals, independent CSS transforms
and unknown effects stay on the compatibility adapter. This is the first
bridge from DOM-discovery to explicit room nodes, not a completed removal
of the DOM source surfaces. The diagnostic now records original texture
upload traffic by source and direct vs measured geometry reads.

## Direct room bridge and texture-traffic discoveries

The `fc674efb6984` staged direct-room build passed all 11 trusted scene
interaction checks again. The canonical model proved native placement for
102 independent authored room nodes. During the normal-motion fixture,
77 of 894 total geometry reads used the canonical direct projection
instead of a browser bounding-rectangle read; 817 compatibility layout
reads remain. The reduced-motion screenshot still failed strict fidelity
(mean 3.260 / 12.72% >10); the model does not solve that visual gate.

The source-level upload inventory exposed an unnecessary high-volume
notification: the split pond's primary bank texture is already retained,
but the generic room painter published a dirty signal on every animated
child paint. In the direct-graph visit, that unchanged 560×340 source was
uploaded 83 times (15.80M texture pixels). The bank is now published only
when its primary pixels actually change, including context restoration;
its separate koi/ripple/flight/crest surfaces still publish their own
frames. A native actual-pixel fixture checked nine child paints, an
unchanged bank raster, zero primary notifications during feeding, and one
exact bank republish after context restoration. The `31254a0a1a8b` staged
GPU visit again passed all 11 interactions, with no spillway uploads in
the active top-source inventory.

Dirty rectangles also replace full-texture revisions for the existing
monitor ink and projector chart. They retain original authoring canvases,
full geometry and animation, but publish proven source-pixel bounds.
The graph unions multiple dirty notifications; a full write dominates a
partial write, first upload remains full, and unsupported subrectangle
GL uploads fall back to full-source updates. WebGL2 upload uses row length
and skip-pixel/row coordinates, no CPU readback or interim canvas. Actual
software-GL pixel fixture updated only a 4×4 (16 pixel) region and verified
unchanged neighboring texture. The original light and detail scene
fixtures sampled 12 animated frames each, including clicks; both sources
changed RGB while all alpha beyond the declared rectangles stayed zero.

- Monitor ink: 514×191 = 98,174 full pixels → 408×123 = 50,184 dirty
  pixels per partial publication (48.9% smaller).
- Projector chart glass: 304×240 = 72,960 full → 240×130 = 31,200 dirty
  pixels (57.2% smaller).
- Exact staged `51e0a1ba00d6` passed all 11 interaction checks, with 91
  GPU draws, three vertex allocations, 177 geometry patches and 115 actual
  partial texture uploads on software GL. Authored texture traffic per
  draw in these variable-duration functional visits: 1,073,559 pixels
  (direct graph) → 854,276 (bank retained) → 824,989 (bank + partial).
  These counts are descriptive, not a matched FPS improvement. The source
  retention and subrectangle pixel tests independently establish the
  reduction without altering the authored visual animation.

Next, identify remaining anonymous hosted sources, register their stable
semantic node identities, and move simple independent motion/dirty areas
onto the retained scene. Continue reducing actual authoring transfers, not
just optimizing the drawing of a full copied world. No release claimed.

## Semantic host identity and exhaust dirty region

The canonical registration bridge now exposes all 106 authored primary
nodes, including host-following sources without DOM IDs. Four hosted nodes
retain semantic IDs independently of insertion order. The independently
projectable 102 retain their earlier native-coordinate proof. The
`f38a594cae91` staged build completed the same 11-step interaction sequence
and revealed the anonymous largest uploads as thruster, petals and
coffee-table light. They are actual room-owned textures, not generic
unknown browser layers.

The exhaust's already-tested `rocketExhaustCrop` bounds now serve as a
source dirty rectangle without changing its original 473×166 light raster,
placement, density, or native art. Each ordinary update needs only
180×92 = 16,560 source pixels rather than 78,518 (78.9% smaller). In detail
both dimensions scale with the source density. The existing exact rocket
crop fixture passed seven phases at light and detail, confirmed zero alpha
outside the envelope and preserved rotated geometry. The `849d63c712cb`
staged interaction sequence completed 102 draws without fallback/errors,
192 partial uploads, and the thruster dropped out of the top twelve
upload sources. Observed texture pixels/draw were ~767,776 in that visit;
not a matched FPS or hardware claim. All previous interacting state checks
still passed. The next acceptance run strengthens the frog click check
with explicit submersion and the turtle with a return-to-rest check.

The strengthened `849d63c712cb` staged run subsequently completed all
13 checks, including observed frog jumping/submersion and turtle pose/removal,
with no errors or shared-to-native fallback. The software GL run retained
three vertex allocations and 204 actual subrectangle uploads. It is a
functional lifecycle result, not an actual-device performance claim.

## Further hosted dirty regions

The actual light/detail source proof sampled 18 moving frames each with
room interactions. Petals and table-light had zero alpha and zero changed
pixels outside their declared unions. The portal's fixed masonry retained
identical RGBA outside the moving opening even when the portal was clicked.
The portal publishes the complete source when concept image readiness
changes, then only the proven opening rectangle. Source textures, authored
motion, and native rendering are otherwise unchanged. Per publication in
light: petals 62,660→45,600 px; table light 64,800→27,000 px; portal
55,500→26,529 px. The exact `57afa6454963` staged build passed the full 13
trusted interaction checks, 441 subrectangle uploads and no fallback or
page errors. The observed 702,000 texture pixels/draw in this functional
software GL visit is not a matched hardware performance measurement.

## First direct retained compound visual: blossom branches

The separate `scene-v2-sharp-gpu-composite[-lab]` experiment moves the
blossom's existing twelve branch textures and base into thirteen immutable
retained nodes. Original crop bounds, pivots, and all 108 authored angles
are unchanged. The source bridge projects each part into the parent's
canonical affine quad, preserves painter order and clips the compound at
the original parent surface. The native canvas remains available for hit
and occlusion sampling, and for immediate native fallback.

A real software-WebGL texture fixture compared nineteen authored phases
at the original 260×241 source raster against the native Canvas2D painter.
Maximum mean premultiplied RGB error was .1723/255, maximum fraction of
pixels with any >10 difference was .0064%, and every animation update
uploaded **zero texture pixels** after initial texture priming. It used
one vertex allocation and localized vertex patches instead of copying
62,660 pixels per branch animation update. The existing native 108-frame
cropped-vs-full-cell artwork fixture still passes unchanged acceptance
thresholds. Real staged `7e3f32e6e7ca` passed all thirteen interaction
checks with thirteen actual retained child nodes, no full sway canvas
updates in the active atlas, and no native fallback.

The subsequent exact `72f2067e68a3` build also avoids the redundant native
CPU canopy paint while the direct compound is actively displayed. A
separate geometry notification publishes each pose; when the player's
occlusion stencil truly intersects the tree it requests the exact current
native frame on demand. Context loss synchronously repaints the current
native frame before revealing it. Actual staged test: while the pose
advanced, far-away native paint count stayed at 52; two nearby depth
samples brought the count to54 and the current pose matched; away again
it stayed54 through additional poses; context loss restored native paint
count57 with exact frame90/90. All thirteen interaction and lifecycle
checks passed with the retained composite active. The functional
software-GL visit uploaded ~639,592 texture pixels per draw; this is not
an actual-device frame-rate test. Direct branches are opt-in in this
experiment only, and do not change the user's pinned GPU trial or native
beta during their review.

## Second direct motion family: shared petal texture

The room-source registration now accepts an optional retained-motion
factory with a native paint fallback. It updates direct geometry rather
than calling the CPU canvas painter while the GPU is active, and restores
exactly the latest room time/activation pose before revealing native art.
This removes the per-effect DOM/Canvas2D redraw dependency rather than
adding a second renderer. Twenty petals share one 24×16, 384-pixel texture
and use exactly their original flight coordinates, rotation, opacity and
activation timing. A 2× source tile for light improved the sampling gate
without changing the visible size. In real software-GL pixel tests of ten
phases per light/detail, max mean premultiplied RGB error was .0722/255,
max fraction >10 was .257%, coverage ratio ~.975–1.007, and per-frame
texture uploads were zero. The exact `fb3d5c7d924a` staged native fallback
fixture advanced petals four direct frames with native paint count fixed30,
then restored the current vector pose exactly (pixel mean0) on context
loss. The staged thirteen interaction checks passed with both compound
sources active (33 child nodes) and no fallback/errors in ordinary use.
The pinned public test remains the previous `57afa6454963` build during
user review; no new physical Windows performance claim.

## Third retained visual: the original orrery

The original shaft, rotating planets, tilted front/back rings, gold stars
and activation sweep now have an optional retained decomposition: 23
ordered nodes over 11 unique immutable textures. The native painter is a
literal decomposition of the existing artwork, rather than a redesign.
An independent reference containing the pre-change native draw compared
byte-exactly (zero differing source channels) at ten phase/sweep pairs in
both light and detail. The direct retained atlas compared to that same
native art with worst mean premultiplied RGB .1793/255 and fraction >10 of
.350% (light), .1272/255 and .259% (detail). All twenty sampled motion phases
had zero new texture uploads. A first diagnostic read back directly from
the repeatedly drawn native canvas; it triggered Chromium's frequent
readback raster heuristic, changing the comparison after stage two.
Reading a separate CPU scratch copy avoids changing the reference's
rendering backend and passes the same original gate without loosening it.

The exact staged `427a61e945f5` direct build passed fourteen real input
checks, including orrery activation sweep advancing while native paints
stayed unchanged. Three source visuals have now migrated to 56 actual
retained child nodes; native fallback is still present. The accelerated
capability probe now also precedes the expensive DOM/source inventory and
optional texture preparation. The denied-GL fixture verified zero graph
preparations and the original native waterfall, shadows, pointer and pond
interaction. Subsequent exact `eee9e1840679` build again passed all fourteen
input checks; 135 software GL draws, 428 dirty subrectangle uploads, 3
vertex allocations, ~583,605 source pixels per draw. This is a functional
workload count, not evidence of a physical Windows frame-rate improvement.

A same-pose visual diagnostic freezes authoring callbacks after GPU
publication, captures the composed page, then captures the same live
page immediately after actual context-loss/native fallback. No runtime
source or clock reset is used. The pinned public test `57afa6454963` at
bounded world raster measured mean 3.104/255, fraction >10 12.40%, and
`427a61e945f5` at a full physical world raster mean 3.101/255, fraction
12.25%, with no hidden native source remaining. These are CSS-size
screenshots of the same live animation phase, so the unresolved visual
error is not solely different phase or world backing density. Close-up
review shows mainly per-sprite subpixel/sampling differences. Report the
strict gate failure honestly; actual subjective quality feedback is
still required. The user's public trial remains pinned and unchanged.

## Fourth retained visual: greenhouse rail and trailing vines

The authored rail cache remains static; its two original hanging foliage
textures swing around their authored pivots. The optional direct-motion
provider now attaches to legacy room-art registrations without changing
that API or the kitchen asset provenance. The shared rail material's image
load revision invalidates the compound topology before stale immutable
textures can remain displayed. The native painter still uses its original
rail, foliage and wave formula; no artwork was substituted.

Twenty-four real software-GL source comparisons (12 samples each light
and detail) yielded worst mean premultiplied RGB .1305/255 and .0949/255,
respectively; worst fractions >10 were .258% and .118%. Alpha coverage
ratios stayed .997–1.002, with zero per-motion texture uploads. The initial
failed diagnostic had incorrectly constructed the test rectangle's lower
corner with width instead of height; the corrected fixture compares the
same non-square dimensions and the original native art. The simulated rail
load revision invalidated the direct group in both modes. All 65 unit tests
passed. This removes a full 316×146 primary canvas repaint/upload from the
retained presentation while leaving the native baseline intact.
The exact staged `218fa8478d9b` build passed the fourteen trusted inputs,
with 59 direct compound child nodes across four original room visuals,
zero interaction errors or fallback, a single graph preparation, and
536,209 source pixels uploaded per software-GL draw over 142 draws.
Garden-vines was absent from the top recurring texture uploads. Again,
these are diagnostic workload counts, not measured Windows FPS.

## Canonical kitchen geometry

The bistro leaves already carry authored atlas rectangles. Their projection
now uses a single measured parent rectangle and the original percentage
coordinates and rotation pivots, rather than measuring every rotating leaf.
Each source and rotation family first agrees with the native rectangle
within .08 output pixels; edited placement and unsupported parent/leaf
transforms retain the measured adapter. Parent/layout revisions invalidate
that proof. No independent Mac or Windows scene was introduced.

An independent browser fixture exercised 19 visible leaves, four rotating
pans, and 18 authored angle samples at each of 1024×576, 1536×791 and
390×844 CSS sizes (1.5× world raster, device DPR 2.5). Maximum actual
corner error was .0452 output pixels, with 68 direct updates and one parent
rectangle per viewport. All 65 unit tests passed. Staged `ac4841c736a7`
passed 15 trusted interactions including a real pan swing, with 154 kitchen
geometry reads bypassing the individual bounding rectangle; 149 other room
reads were direct, only one parent rectangle, 950 measured leaf reads.
No error/fallback or physical Windows FPS claim. The public test is pinned.

## Idle click-only kitchen effects

The existing satellite, toast and legacy fridge callbacks cleared and
published their complete effect canvases on every kitchen tick, even when
their original painter returned without drawing. They now paint only
inside the original action window, clear once on exit, and retain empty
pixels thereafter. The original sprite fade/restoration, action durations
and artwork remain unchanged. For the 176×157 satellite surface this
avoids 27,632 source pixels per idle upload (up to 828,960/sec at 30 Hz).
A native browser fixture confirmed zero satellite writes during 800 ms
idle while the portal continued 23 updates; two real clicks drew the
rotating dish, restored original opacity, cleared once, and kept the exact
same 75/149 cumulative update counts through subsequent 900 ms idle windows.
Exact staged `2c18eb96033f` passed 17 trusted interactions including the
actual satellite swing/return, 65/65 unit tests, no runtime errors or
fallback. The previously recurring satellite texture was absent from
idle top uploads. No claim about the user's hardware FPS or publication.

## Four kitchen lights: immutable gradients, retained alpha

The four visible legacy kitchen light sources (stair lantern, portal globe,
wall lantern, beacon) now use two original radial-gradient textures per
light. Their exact original flicker strength drives retained opacity only;
no fresh gradient allocation, Canvas2D raster or GPU texture upload while
the direct renderer is active. The same helper paints the native original
colors/positions from the same clock; native context-loss restoration
paints the current pose. The source geometry and painter order remain.

Four actual source pairs × ten frames × two densities passed real software
GL comparison: worst premultiplied RGB mean .201/255 light and .203/255
detail, zero pixels with maximum difference >10, alpha coverage .991–1.008,
zero per-motion uploads. On light full-scene GPU, all four direct counters
advanced while native paint counters stayed fixed. Detail full-scene atlas
allocation was refused and native fallback preserved the original scene;
its isolated native-vs-GPU source proof still passed. Do not claim the
full detail GPU was validated as active. The exact staged `bbace457c24e`
light build passed 17 trusted checks; 67 retained children in eight source
visuals, 185 software-GL draws with 82,892,152 total source upload pixels
(~448,066 per draw), no runtime errors or fallback. All 65 unit tests passed.
This is a further structural reduction, not a physical FPS result.

## Pixel-accurate CSS registration: a significant visual correction

A controlled source experiment compared native Chromium CSS paint against
an otherwise identical WebGL atlas quad at fractional CSS boxes. Ordinary
axis-aligned native elements snap their *CSS-pixel* edges before the device
scale, not their final GPU pixel coordinates. The prior fractional quad
registration produced outlines/near-one-pixel ghosts across most objects.
Using nearest CSS edges for unrotated quads preserves the browser's actual
art registration. The retained canonical geometry proofs still use the
original unrounded coordinates, and rotated quads remain unchanged.

Actual original sofa and stair rail images at DPR 1 and 2.5: CSS-pixel
snapping reduced mean color error from .596–.603 to .0047–.0049 for the
sofa, .130–.134 to .0058–.0060 for the rail. The high-detail monitor image
improved .437→.354 (DPR1), .391→.084 (DPR2.5), leaving minification as a
separate issue. Device-pixel snapping alone was not equivalent at DPR2.5.
The durable six-case fixture tests actual WebGL and native screenshots.

Same live pose, full world raster and CSS-size screenshots after context
loss: mean 3.101→.9635/255 and fraction >10 12.25%→1.954%. At the bounded
2.5M world raster the same comparison improved 3.104→1.4638 and
12.40%→3.839%. Full physical-size screenshot (3840×1978) of the corrected
build measures .7291/255, 1.354% >10. The strict .2/255 and .5% gate still
fails; do not claim exact visual equivalence. Visual residuals are especially
noticeable on transformed dome ribs and tiny high-frequency monitor art.
This adjustment adds no extra texture samples or new surfaces.

The exact `966e5ba22097` staged retained composite profile passed all 17
trusted interaction checks, 67 direct children across eight original
visuals, no runtime error or fallback. All 65 unit tests and six actual
native-sampling source comparisons passed. Snap is enabled only on the
experimental retained-composite profiles and dedicated diagnostics; the
public test and native-quality baseline remain pinned. User's physical
Windows frame rate is still unverified.

### Transformed registrations and physical pixel comparison

On the same `966e5ba22097` artifact and actual 3840×1978 screenshot size,
unsnapped mean 3.0943/255, fraction >10 12.1277%; snapped .7291/255,
1.3538%. This confirms the earlier CSS-size capture finding on device-size
pixels: 76% mean reduction, 89% fewer high-difference pixels, not just a
screenshot scaling artifact. The widened observatory dome uses a CSS
axis-scale around a fixed origin; it must snap the untransformed paint box
before applying that scale. An isolated actual dome screenshot found
exact .330, final-edge snap .380, pre-transform snap .305/255. Preserve
nonzero individual transforms' measured poses, and retain rotated quads.
This further reduced the full physical same-pose mean to .6985/255 and
fraction >10 to 1.222%; bounded CSS capture improved 1.4638→1.4386 and
3.839%→3.727%. Exact staged `44d260c90453` again passed all 17 trusted
interactions; the seven-case native-sampling fixture passed. Still an
engineering candidate, not a strict visual pass or Windows FPS proof.

## Startup: test whether GPU presentation really needs native image settling

The GPU compositor previously waits for the old native kitchen canvas-to-PNG
presentation to finish, even though that compositor will immediately hide
those DOM surfaces and put their same pixels into the GPU atlas. A controlled
six-pair cold/warm software-GL comparison used the same exact staged
`44d260c90453`, 1536×791 CSS/DPR2.5, local server and identical scene code,
changing only `kitchenPresent=idle` versus `canvas`. Each mode ran three
cold and three warm navigations in alternating order; all 12 reached active
GPU with the same 299 source records and 9.275M atlas pixels, one graph
preparation, no page errors or fallback.

| Synthetic startup median | Idle cold | Canvas cold | Idle warm | Canvas warm |
| --- | ---: | ---: | ---: | ---: |
| Full scene first paint | 8,902 ms | 9,342 ms | 2,907 ms | 3,425 ms |
| Kitchen presentation | 10,065 ms | 3,275 ms | 3,976 ms | 1,334 ms |
| GPU active | 15,882 ms | 13,263 ms | 10,394 ms | 6,757 ms |
| Worst initial callback gap | 2,067 ms | 2,083 ms | 750 ms | 667 ms |

Avoiding an unnecessary native source conversion advances GPU activation
16.5% cold and 35.0% warm in this emulator, but does not improve every
startup metric; worst cold gap and original full-scene paint are still
unresolved. Native fallback should still perform its established idle
image conversion, and native production remains untouched. Next candidate
should conditionally retain kitchen canvases only for the opt-in GPU route,
fall back to the native presentation policy if GPU probing/activation/later
context loss fails, and validate both paths. The probe is reproducible with
`tools/compare_gpu_startup.py --root <staged-dir> --out <report.json>`.

## Shared retained raster/halo art across rooms

The native halo operation is now one shared helper, with a reusable
source-coordinate raster tile and retained alpha descriptor. The original
kitchen lights, study monitor glow (three original halos), observatory
rail (original timber cache, two star/halo pairs), and library arch
(original masonry/rail tile plus warm halo) share this implementation.
Garden rail now uses its exact native backing density rather than a larger
2× authored-space texture; original foliage, pivots, and source load revision
remain. No new room art or animation was invented.

Native-reference software-GL source tests, light/detail: five kitchen/study
lights × ten phases (100 comparisons), worst mean .201/.203 per 255 and
zero pixels >10; original observatory rail 24 comparisons .0355/.0282,
zero >10, material revision invalidation passed; library arch 24 comparisons
.0344/.0349, zero >10; garden rail/vines 24 comparisons .1952/.0949, max
fractions .404%/.120%, material revision invalidation passed. All dynamic
mesh phases required zero uploads. Direct counters advanced while native
paint counters remained fixed in the active light renderer. Detail whole
scene still uses safe native fallback on atlas allocation limits; isolated
detail source proofs passed. One fixed-time direct-counter check under
CPU contention was replaced by a condition-based wait, preserving the
actual assertion rather than loosening it.

Exact staged `e9289c3af90f` passed 17 trusted interactions and all 65 units,
77 direct compound child nodes across 11 original visuals, no errors or
fallback. Atlas size reduced from 9.275M to 9.117M pixels despite additional
nodes, with 201 draws and 84,184,855 uploaded source pixels (~418,830/draw).
Workload counts are diagnostic, not the user's physical frame rate.

### Adaptive canvas startup on the retained-only candidate

The opt-in retained composite profiles now consume the already-mounted
light kitchen canvas sources directly, unless an explicit presentation
option overrides that choice. Ordinary native/detail paths are unchanged.
If acceleration actually fails or is lost, native sources reappear and the
existing asynchronous idle-PNG settlement runs. A temporary native return
for resizing or editor use is not a renderer failure, so it does not replace
source nodes and restart the atlas unnecessarily.

Actual lab browser lifecycle: GPU active with 36 original canvases, zero
images; resized/rebuilt (two graph preparations) still 36 canvases. Actual
WebGL loss restored native immediately and then settled to all 36 images
(35 prepared pack, one native encode), no hidden source left. Denied WebGL
also settled all 36 with zero graph preparations. All 65 units and native
full viewport, observatory/greenhouse polish, and satellite lifecycle tests
passed. The exact staged `94fd463dec7f` passed all 17 trusted interactive
checks, 77 direct compound children/11 visuals, 195 software GL draws,
~393,835 upload pixels/draw and no errors/fallback during ordinary operation.
The actual bounded composite world in a same-pose physical device-size
capture (3840×1978) measures 1.4395/255 mean, 3.786% pixels >10. Native
context-loss presentation restored all sources. The strict visual gate
still fails, so do not promote to production or claim Windows 60 FPS.

## Matched baseline versus retained candidate: equal GPU draw budgets

Two alternating trials at the user's reported 1536×791 CSS/DPR2.5 viewport
compared the exact pinned test revision `57afa6454963` (sharp GPU lab) with
`94fd463dec7f` (retained composite lab). Each parked and trusted movement
window waited for at least 40 actual GPU draws, not a fixed number of host
callbacks. Both used the same local browser software-GL environment, and
all eight windows stayed active without fallback or page errors.

| Median diagnostic workload | Pinned parked | Candidate parked | Pinned moving | Candidate moving |
| --- | ---: | ---: | ---: | ---: |
| Source texture pixels/draw | 682,740 | 357,088 | 699,807 | 417,218 |
| Vertex upload bytes/draw | 2,504 | 43,044 | 3,663 | 51,067 |
| Leaf layout reads/draw | 3.23 | 3.06 | 3.08 | 3.30 |
| Callback p95 (software GL) | 525 ms | 550 ms | 658 ms | 708 ms |

Texture traffic per actual draw fell **47.7% parked and 40.4% moving**.
Retained compound animation increases vertex changes, but total estimated
texture-plus-vertex upload bytes/draw still fall roughly 46% parked and
39% moving. Callback medians improve in this emulator, yet tail gaps do not;
layout-read reduction is not uniform in the equal-draw windows. This is a
substantial measured reduction in actual submitted scene workload, not a
claim that the physical laptop's frame rate or hitches are fixed. Median GPU
activation in these two cold visits moved from ~17.8 s to ~12.0 s (software
GL only). The original public test remains pinned at 57afa6454963.

Reproducible `tools/compare_retained_workload.py`; raw records are in
`docs/performance/results/retained-workload-20261227.json` and the separate
startup-only alternating pairs in `retained-startup-20261227.json`.

### Separate setup costs before scheduling more work over frames

Added local-only diagnostic timing of context probe, source graph creation,
backend inventory/atlas packing/program/allocation, and each initial texture
submission slice; these are CPU/driver submission timings, not GPU execution.
Three actual Windows-shaped software-GL startup visits of the instrumented
candidate produced median context probe 69.7 ms (cold max 280.6), graph
37.6 ms (max 58.9), backend 26.1 ms (packing median 20.6, program 4.2,
texture allocation .2), 41 prime calls totaling 97.8 ms CPU submission,
with max single slice median 41.1 ms. All reached active GPU/no errors. This
identifies context creation and large initial source/upload slices as
separate startup targets. Do not blindly add more atlas packing complexity;
texture allocation and shader setup are not the largest measured costs here.
Actual Intel Windows timings may differ. Reproduce via
`tools/measure_gpu_setup.py`, raw records in
`docs/performance/results/retained-setup-phases-20261227.json`.

## Disconnected texture updates and density-specific optical bounds

Monitor ink contains three disconnected original screen clips. A retained
texture may now publish a bounded list of disjoint dirty rectangles;
legacy single rectangles still merge as before, overlapping regions merge,
and a full write always dominates. WebGL applies all subrectangles to the
same source revision atomically before drawing. The monitor's three regions
cover 21,979 pixels instead of the previous 50,184-pixel union (56.2% less).
The observatory projector glass bounds now derive from its actual art matrix
and density: light 5,974 pixels vs 31,200 (80.9% less), detail 22,422 vs
31,200. Its primary halo's local dirty box covers 3,968 light/15,872 detail
pixels instead of the entire 18,240/72,960 backing (78.2% less). Native
painting, authored visuals, frame clocks and interactions are unchanged.

Actual tiny GL fixture wrote two disjoint patches (12 uploaded pixels) and
preserved the exact neighboring pixels; two partial operations were counted.
In both light/detail, 12 real animated source samples including projector and
monitor clicks recorded no nonzero alpha outside the actual published
regions, all three sources changing. All 65 units and 17 trusted interactions
passed on exact staged `cd41f7d4a172`; 171 software-GL draws, ~374,625 source
upload pixels/draw, 803 partial subrectangle submissions, 77 direct children
and 11 compound visuals. No error/fallback or production publication. No
claim that the physical Windows laptop is fixed.

## Split startup work across visible native frames; reject expensive image bands

On opt-in retained composite profiles, capability probe, source graph
creation and GPU atlas/backend preparation now occur on separate scene
frames; first texture priming is on a subsequent frame. Native artwork and
pointer remain visible throughout preparation, and a resize/editor visit
cancels pending preparation safely. The explicit setup-wall clock includes
waits between phases, while setup CPU time sums the measured tasks.

The browser lifecycle verified `preparing` → `priming` → `active`, with
zero masked native sources until the actual GPU presentation. After resize
it again became active, still 36 original kitchen canvases; denied/lost GL
restored and settled all 36 native images. Exact staged `a816c9473640`
passed 17 trusted inputs, no errors/fallback, and three separate software
GL setup diagnostic visits. Median synchronous setup tasks totaled 77.5 ms,
wall setup 119.2 ms; the median largest individual setup task was 39.4 ms.
The previous one-frame total was 149.5 ms median, but context creation
varies greatly across visits, so this is a structural hitch reduction and
not a controlled physical startup speed claim. The cold context probe can
still dominate (201.9 ms in one visit); initial partial upload slices can
also still exceed a frame budget.

An attempted immutable large-image band upload was pixel-exact in real GL
(800×400 source, five bands; simulated unsupported overload safely performed
a complete upload with identical pixels). In the actual scene, however,
43 bands raised the number of initial prime calls from ~41 to ~81 and median
CPU submission from 109.3 to 584.2 ms, despite reducing median max slice
45.5→24.9 ms. Median GPU activation regressed ~4.97→11.24 s in these
software-GL probes. Rejected the runtime experiment; the extra copies and
longer activation are not an acceptable tradeoff. Keep complete immutable
source uploads for now. Both raw diagnostic records are preserved in
`docs/performance/results/retained-phased-setup-20261227.json` and
`retained-sliced-prime-rejected-20261227.json`.

### Rejected: splitting DOM inventory into many smaller graph slices

Keeping native art visible while inventorying in 6 ms batches was functionally
correct in the lab (complete ordered source graph, active/resized/lost/denied
lifecycle, 17 trusted inputs on initial prototype). The final version
collected mutations during discovery and synchronized once rather than
repeatedly remeasuring already-discovered animated leaves. It reduced the
median largest graph slice to 18.2 ms (one trial 6.5 ms), but spread discovery
over 8–11 native frames. Median graph CPU time increased from ~31 to 68.6 ms,
setup wall 119→341 ms and GPU activation ~4.97→11.98 s in the serial
software-GL diagnostic visits. Context startup variance contributes, but the
slowdown is not a reasonable default. Rejected the chunking code; retain
three coarse preparation phases and attack redundant initial DOM geometry
reads directly instead of adding idle waits. Raw evidence:
`docs/performance/results/retained-chunked-graph-rejected-20261227.json`.

## Direct canonical initial registration and shared computed style reads

The previous direct-placement proof still measured every DOM bounding box
at discovery. For the opt-in candidate, the known canonical layout writer
now verifies its exact inline percentages, centered origin and plain stage
coordinate system; the bistro leaves verify their original atlas percentages
and untransformed parent axes. Those 121 initial cases can use their already
verified placement without repeating a DOM measurement. New/noncanonical
edits, unsupported transforms, and the first changed rotation family still
use the measured compatibility path. One computed style object per source
and shared parent per discovery or pending update pass replaces duplicated
style lookups for painter order, alpha, effects and geometry.

In the actual browser, the same 102 original room visuals and 19 bistro atlas
leaves across 1024×576, 1536×791 and 390×844 CSS at DPR2.5, 18 phases including
four rotating pans, matched independent native bounds with worst corner
error .04576 output pixels. Same source graph comparison: initial computed
style calls **1,089→305 (72% fewer)**, bounding reads **300→179 (40% fewer)**.
Three setup timing probes were mixed (trusted-only graph median39.3 ms,
style-cache graph median33.1 ms vs preceding phased31 ms); structural read
savings are confirmed, not a uniform faster startup claim. Raw timing inputs
are preserved in `retained-canonical-setup-20261227.json` and
`retained-style-cache-setup-20261227.json`.

Actual viewport smoke passed desktop 1366×768/DPR1, Windows-shaped
1536×791/DPR2.5, ultra-wide 1920×720/DPR1, and phone 390×844/DPR3 with touch:
canvas covered the full CSS viewport, scene fit without scrollbars, raster
budget stayed bounded, turtle input worked and native context-loss
restoration removed every masked source. The exact staged `01a0e70dab7b`
passed 17 trusted interaction checks and all 65 units. No release or real
Windows FPS claim.

## Next architecture feasibility: a worker-owned retained atlas (not shipped)

A different way to protect startup/input responsiveness is to move WebGL
context creation and command submission off the main thread while retaining
one scene description and the same backend, rather than add another
independent rendering engine. Small development-only probes establish
feasibility, not performance or a full-scene migration:

* The existing `createGpuSceneBackend` on a transferred OffscreenCanvas in a
  dedicated worker produced exactly the same 640×360 initial and changed
  RGBA pixel arrays as its main-thread counterpart, including the same exact
  143-pixel partial texture update. Both submitted one partial update.
* Transferring a premultiplied full ImageBitmap and three actual monitor-size
  crop rectangles (21,979 pixels) to a worker atlas produced byte-identical
  initial and updated texture pixels to native Canvas2D full-source partial
  uploads. The tiny proof does not measure real full-scene async transfer
  throughput or the physical Windows driver.

A next prototype should share the existing atlas/retained graph backend,
use a bounded one-frame-in-flight protocol for geometry and bitmap patches,
keep current native art visible until the worker has published a complete
first frame, and restore native on acceleration or context loss. Test actual
main-thread input/callback gaps with identical workloads and measure bitmap
creation/transfer cost before attempting any production worker route. More
threads alone are not an optimization guarantee. The proof uses temporary
DOM-shaped source metadata only in the development fixture; a real adapter
would use explicit source descriptors. Tools: `probe_worker_gpu.py` and
`probe_worker_transport.py` (development-only; no runtime manifest changes).

### Rejected: static image prefiltering to bounded world dimensions

Actual original monitor, coffee-table and sofa images at fractional CSS
placements were compared with native physical-pixel screenshots versus
original atlas textures and Canvas2D low/high-quality resampling to the
projected GPU world dimensions. At DPR1, high-quality resampling improved
minified monitor mean .354→.145 and table .202→.009. However at the user's
important DPR2.5 with bounded ~1.43× world raster, it made the monitor worse
(.261→.346), and the table worse (.216→.353); at full physical 2.5× the
monitor also regressed .072→.148. It would be wrong to apply a blanket
prefilter or sacrifice the original high-frequency art for atlas savings.
Keep original source pixels and the proven CSS-pixel placement. No runtime
change. Development probe and raw nine-case records in
`probe_static_minification.py` and `retained-minification-rejected-20261227.json`.

## GPU completion pacing: a more promising first step than worker migration

The development-only representative atlas batch uses the **same existing
backend** on main or worker, 2203×1134 output, 15 source canvases, 357,055
dirty texture pixels per accepted draw, and a simulated pointer plus trusted
host mouse events. A generic explicit source-kind descriptor and validated
cropped bitmap revision API lets the worker submit the same pixels without
CPU readback or a second rendering implementation. Tiny real GL verifies
an exact external 9-pixel patch, untouched neighbor, and rejected invalid
revision/bounds. The production presentation does not call that API yet.

Two alternating 6 s runs per mode, software GL only. Without GPU completion
backpressure, worker main callback median improved 33.3→16.7 ms, main long
tasks disappeared, and accepted draw throughput increased ~27.7→32.2/sec.
But worker callback/input tails worsened severely (max gaps ~700 ms and
input p95 ~76 ms versus ~48 ms main). One JS message in flight is not one
GPU frame in flight: command submission may outpace actual completion.

A nonblocking WebGL fence allows input/animation clocks to continue while
not adding another world draw until the prior commands have completed.
On the same representative batch, main fence reduced callback p95 from
~66.7 to **16.7 ms** and input p95 ~48→18.7 ms, with ~22.8 completed world
draws/sec rather than ~27.7 submissions/sec. Fenced worker also achieved
~16.7 ms callback p95 and ~16.3 ms input p95, but only ~18.7 completed world
draws/sec. Fences confirm GPU command completion, not actual compositor
presentation. These are controlled synthetic workload observations; real
Intel device behavior is unknown. First test a bounded nonblocking main GPU
fence on the full retained candidate, preserving a single renderer and
responsive native pointer; don't rush a production worker migration.

Reproduce the representative experiment with `tools/probe_worker_batch.py`
(and `--fence`); exact raw results in `retained-worker-batch-20261227.json`
and `retained-worker-fence-batch-20261227.json`.

## Full-scene GPU pacing result: keep it isolated

The actual retained world was tested in three paired, fixed six-second
parked/moving windows (1536×791 CSS, DPR 2.5, software WebGL). The exact
unpaced artifact 01a0e70dab7b and paced artifact 4de4a024ca44 had the same
art and source geometry. A nonblocking single-command fence improved
parked main callback p95 from 667 to 400 ms and median from 117 to 17 ms;
moving p95 from 617 to 567 ms and trusted input-event p95 from 834 to
681 ms. However, **submitted/completed world draw throughput fell about
45–49%** (parked 4.89→2.69/sec, moving 4.20→2.15/sec). The simulator is
abnormally slow and cannot predict the actual user's Intel GPU, but this
tradeoff is not good enough to enable by default. Single-fence pacing
remains an explicit development lab profile. The unpaced composite
candidate remains the baseline. Native presentation and published test
are unchanged. The experiment preserves latest dirty revisions across
skipped GPU commands and checks real updated pixels and trusted inputs;
it does not pause authored animation clocks.

Raw: `retained-full-scene-pacing-20261227.json`. Reproduce with
`tools/compare_retained_workload.py --seconds 6 --rounds 3` and explicit
profile names. Main callback rate, actual GPU command completion and
compositor presentation are distinct measurements.

## Sparse immutable source art: reduce overdraw and atlas allocation

The exact asset build now derives a conservative alpha bounding rectangle
from original PNG/WebP bytes, including two transparent original-texel
guards. Only a loaded immutable IMG with matching source fingerprint and
dimensions can use this metadata; dynamic, external, SVG and changed
sources retain the full quad. Source-space geometry, grade, ramp and
shadow coordinates are retained. The optional crop profile packs only
the authored rectangle and uploads original texels directly with WebGL2
pixel storage, instead of resampling. Context or driver failures still
restore the original native scene before activation.

Actual GL proof includes original dome, greenhouse, rails and blossom
branches, upright and angled with grade, shadow and ramp. Clipping
changes floating-point raster interpolation by a small amount (mean
0.018–0.064/255; at most 411 of 1.18 million channels differed by >10).
There were no significant missing pixels; one additional pixel in an
angled dome fixture crossed the test threshold. Packing the original
cropped texels instead of the full source matches the clipped output
within one LSB in all eight cases, zero missing or extra pixels.

In the actual Windows-shaped scene two visible sparse artworks (dome
and lower rail) are trimmed: atlas area 9,117,108→8,036,395 pixels,
about **11.9% less allocation / 4.3 MB of RGBA bytes** and approximately
1.57 million avoided transparent quad fragments per world draw. Three
paired six-second software GL windows showed parked world submissions
5.51→5.91/sec and callback p95 533→450 ms; moving 5.40→5.29/sec and p95
550→550 ms, input p95 822→652 ms. This is mixed timing evidence, not
Windows-device performance certification. An unnecessary per-source
getError synchronization inflated the median maximum priming slice
28→302 ms in that initial experiment; the follow-up defers error checking
to the existing first-draw gate before activation.

Raw: `retained-immutable-crop-workload-20261227.json`,
`retained-immutable-crop-pixels-20261227.json`. The crop mode is still
opt-in; compare actual same-pose screenshots and trusted interactions,
and do not change the public test until the quality/device gate passes.

### Pond texture updates

The native artwork and fish behavior are unchanged. The five long cherry
petals use their original shared motion law and publish the conservative
old/new footprint for each petal/contact ripple. Actual consecutive
source-pixel tests (light/detail, feeding/wrap-related time leaps) found
no changed pixel outside the supplied regions. The median partial
transfer is only 3.1% / 2.9% of the former full petal surface, with
large temporal jumps conservatively falling back to the complete source.

The koi swimming surface uses four disjoint guards derived from the exact
clipping polygon, not a hand-estimated bounding box: 41,963 of 61,100
source pixels per full motion update (31.3% less transfer). Food in flight
remains its own surface. Test the actual native pixels in idle and feeding
states rather than assuming that the polygon model alone is sufficient.

## Actual scene damage coverage and partial framebuffer experiment

The exact retained source graph now reports conservative world damage from
changed source texels, old/new geometry, stacking, removal and receiver
shadows. This is a diagnostic of affected pixels, not an assumption that
all rendering can be cached. The actual Windows-shaped scene had median
128-pixel-tile coverage 49.2% parked, 53.1% moving and 46.6% while feeding
the koi; 11 coalesced rectangles median, 13–15 p95. 64-pixel tiles covered
31–36% but required 25–28 rectangles, and 256-pixel tiles 68–71% with 3–4.
This justified a controlled partial world proof.

The opt-in experiment keeps one WebGL canvas, one retained atlas, one
ordered scene and a transparent persistent color framebuffer. On changes,
only old/new dirty tiles are cleared and replayed, then the whole world
is blitted to the presentation buffer. The native waterfall, cursor and
menus are unchanged. Tile plans use a conservative command-overhead proxy
and fall back to full replay for broad damage.

The initial small actual GL fixture was byte-exact, including updates,
hidden/visible sprites, motion/rotation, z-order and external patches.
More importantly, **all 17 trusted actual-world interaction states** in
artifact a9f8dad38213 were byte-exact against a complete GPU replay of
the identical pose. The test deliberately reads the retained target and
replays an identical full draw, not a screenshot of a different clock
time. Native fallback restored all sources, and a physical-sized same
pose remained comparable to the existing bounded GPU quality result.

The initial scissored replay nevertheless did not win overall in three
paired software-GL windows using exactly the same artifact. It rerendered
only 1.16–1.25 million of 2.50 million world pixels per draw, but needed
~11 scissor draws plus a full blit. Parked world submissions 6.29→5.01/s,
moving 4.95→4.78/s; callback p95 467→533 ms and 617→683 ms respectively,
moving input p95 644→798 ms. Parked/moving callback medians improved but
the tails and completed animated-world throughput did not. **Do not
enable the scissor approach by default.** Validate a single ordered draw
with a stencil union, then measure if the extra presentation copy is
worthwhile. Use the same dirty geometry events for both the vertex
updates and the damage plan rather than repeatedly scanning all nodes.

Raw: `retained-actual-damage-20261227.json`,
`retained-partial-world-pixels-20261227.json`,
`retained-partial-world-workload-20261227.json`.

The follow-up stencil mask avoids repeated vertex replay: clear the
coalesced rectangles' color and stencil, then draw the ordered atlas
**once** with the stencil union and blit. The damage selector now consumes
the same explicit geometry-dirty event batch as the vertex updater and
caches topology lookup tables. Mutable receiver-shadow values are copied
when comparing revisions so changes cannot be missed. Exact artifact
9100ba3ec738 passed the 11-stage small GL proof and all 17 actual-world
interaction replays with **zero differing channels**; 408 world draws
used 408 draw commands and 4,581 region clears. Same-pose native fallback
at 3840×1978 had mean 1.420/255, 3.706% pixels differing by >10, with
zero hidden source layers. The existing strict quality gate remains open;
this is not a public release or a physical Windows result.

The same temporal source-region helper now drives both kitchen wisteria
falling-petal effects. All 134 consecutive actual paints of each source
in both light and detail modes were contained within the published
footprints, including wrap events. Median transfer is 3.1% of the old
source rectangle and maximum below 3.9%, preserving the original motion
and paint. Together with pond regions the 17-input artifact averaged
~306 thousand uploaded pixels per draw; previous similar crop candidate
averaged ~337 thousand (different draw counts, not a matched timing
claim).

Raw exact stencil actual-world replay proof:
`retained-stencil-world-pixels-20261227.json`.

Stencil replay still lost throughput in three matched software-GL
comparisons with the full crop renderer: parked world draws/s
5.57→4.31 and p95 483→650 ms; moving draws/s 5.20→3.43 and p95
517→950 ms, input p95 606→936 ms. It used one atlas draw but still had
~11 clears and a full presentation blit. The stencil FBO is therefore
also isolated, not selected by default. To distinguish a copy cost from
the damage algorithm, an explicit preserved-default-buffer lab requests
WebGL buffer preservation and stencil on **the same canvas**, avoiding
the extra color target and explicit blit. This may still impose a browser
copy or other retention overhead and therefore requires a separate
measurement, not a performance assumption.

Preserved mode passed the 11-stage small pixel fixture and exact artifact
332a5d8eebb6 all 17 real scene replays, zero different channels. It made
456 world submissions, 456 ordered atlas draws, and 0 explicit blits,
with 450 partial and 6 complete world refreshes. No new native display
surface or OS-specific renderer is involved. None of these damage
experiments has been deployed.

Raw: `retained-stencil-world-workload-20261227.json`,
`retained-damage-fixture-pixels-20261227.json`,
`retained-preserved-world-pixels-20261227.json`.

The preserved-buffer benchmark was mixed and did not solve moving lag:
parked submissions 5.81→5.88/s and p95 467→483 ms; moving submissions
5.12→4.14/s, callback p95 833→967 ms, trusted input p95 810→992 ms.
The zero-blit experiment is therefore also rejected as a default.
These matched software-GL diagnostics show the cost of adding extra
partial-render bookkeeping/clears on the actual scene; hardware results
could differ, but these are not grounds to introduce more complexity
into a production renderer. Future clean candidates should retain the
proved source-work reductions and archive the negative experimental
paths rather than accumulate them in the primary renderer.

Raw: `retained-preserved-world-workload-20261227.json`.

## Rooftop windmill and bounded raster calibration

The windmill's exact original crop paths, source textures, and rotation
law are now owned by one room motion module. Native rendering uses the
same three cached two-density mast/blade/hub stamps; the retained GPU
mode moves their geometry rather than repainting the full windmill
surface each animation frame. Actual local pixel comparisons across 12
poses at both raster densities show maximum mean 0.106/255 (light) and
0.056/255 (detail), maximum >10 fraction 0.434%/0.090% respectively and
alpha coverage within 0.13% of native. All animated draws had zero
texture uploads. The actual world advanced direct frames without new
native paints and restored current native motion on context loss.

Raw: `retained-windmill-pixels-20261227.json`.

A separate quality-budget calibration kept the same scene, 60 Hz target
and renderer, varying only maximum world backing pixels. At the
Windows-shaped 3840×1978 physical capture, the 2.5M crop path had about
1.42/255 mean difference and 3.7% pixels over 10 versus its exact native
pose. 1.8M (1869×962 internal) measured 1.809/255 and 5.454%; 1.6M
(1762×907) 1.964/255 and 6.199%. Both remain opt-in laboratory modes,
not different Windows/Mac products. Any use of a lower budget requires
a meaningful actual workload win and visual review; never pay for
performance by freezing animation or again deploying a visibly grainy
scene. Raw: `retained-quality-budget-fidelity-20261227.json`.

The exact windmill-candidate artifact 6e97bcf00459 compared a 2.5M budget
with 1.8M in three paired software-GL windows. Parked world submissions
6.17→6.22/sec, callback p95 433→500 ms. Moving submissions 4.85→5.20/sec
and callback p95 567→517 ms, but input p95 815→839 ms and callback median
33→92 ms. Combined with the measurable loss of detail, this is not a
strong enough gain to lower the selected quality. Keep 2.5M for the clean
candidate; the two reduced-raster profiles remain research-only.
Raw: `retained-quality-1800-workload-20261227.json`.

Actual authored-paint submission profiling on artifact 6e97bcf00459
(Windows-shaped software GL) measured 75 ms synchronous room painting
across a 6.6-second parked window and 72 ms across a 7.8-second moving
window, while the world published 37 draws each. Recent kitchen
submission samples were about 0.4–0.5 ms legacy and 0.1 ms bistro.
These are Canvas2D API **submission** times, not end-to-end GPU
execution: the severe callback tails are not explained by synchronous
authored JavaScript alone. Avoid optimizing cheap pose math before
eliminating actual texture transfers and compositor stalls.

Water had the largest steady native source paint submission (~0.55 ms)
and a much larger observed initial max (~252 ms in this lab visit).
That makes first-time pond/height-dependent waterfall preparation a
specific next startup investigation. Further steady work should target
actual largest texture sources, such as sky citadel, floor dial, pond
water and portal, using original cached textures and authored state
rather than low-FPS throttles.
Raw: `retained-art-submission-profile-20261227.json`.
