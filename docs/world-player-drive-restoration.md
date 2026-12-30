# Player drive restoration, private candidate
Reference source: 465a3e0416a4e32a55339a77a1b290f27d6ffcc1. Tested predecessor:
d932c4cc642312e5a604c6e1f463d2f0aed35cab, exact compact avatar atlas from
the staged preview. The predecessor always chose its flight atlas, even on
native authored floor contacts. It had no wheel state or floor shadow.

The port reuses the same original floor polygons, projected furniture
footprints, rail-contact paths and distance-driven wheel-cel phase. The
native CSS colors, two-wheel placement, perspective/tread/hub proportions
and jet/body artwork are retained using existing atlas body frames and
small vector wheel art. On open sky the exact previous flight frame remains
unchanged. Contact transitions take 300ms to land and 210ms to launch,
reverse continuously, keep the same arrow face/hat and do not spin
stationary tires. A projected shadow uses the native floor gradient and
receiver polygons, and both previous and current shadow bounds join
the dirty-region plan. No mounted drawing surface or runtime pixel readback
was added. Reduced motion switches directly to the corresponding drive.
The normal world coordinate/mouse anchor is deliberately unchanged.

The original native mask has three silhouette attenuation levels (.20,
.43, .62), plus .84 whole-avatar alpha for substantial overlap, and solid,
independent foreground rail windows. The observatory rear sill is not a
foreground occluder. The tested stage lacks depthOcclusion metadata. The
port restores a dim locator in the existing tree/sofa/table painter bands
without painting over subsequent foreground rails. It does so only when
existing authentic sofa/table binary artwork hit masks cover at least two
of nine center-support samples; tree requires the actual registered trunk
footprint. It does not duplicate a free avatar on mere bounding-box overlap. This is an interim
painter-band approximation, not equivalent to native per-pixel attenuation
across all other furniture and moving models. The native alpha capture
branch remains independently unqualified, and this patch does not install
any alpha data. It also protects its optional compositor from multipart
source-in loss: a rolling avatar must be flattened into one bounded,
unmounted scratch before one source-in pass. Both small scratches are
released on hidden-tab suspension. The existing single-draw flight path
does not allocate the extra scratch.

Local checks: actual renderer entry with compact sprite fixture (ground wheels, projected hover, depth traversal, single frame queue, hidden/resume), existing world-entry-lifecycle/static-render-plan, world-player-drive (700 authored contact/projection points,
roll/hover transitions, stationary cel phase, body-asset selection, dirty
bounds, zero runtime readback), world-player-atlas, world-depth-occlusion
including its multipart synthetic check. A software Canvas probe with the
actual staged compact WebP checked every 64 heading: airborne output was
byte-identical to the predecessor and tire ink was visible in all ground
headings with no pixels leaving the authoritative player damage rectangle.
The rendered contact sheet shows full roll / transitional / full hover
poses. A deterministic 3,599-move Lissajous path traversed the frozen scene
(616 rolling, 2,983 hovering, 309 blocked). One immutable contact snapshot
is built at setup, reused for moving contacts and shadow projections; no
per-move snapshot allocation. Warm software timings (median / p95 / p99):
heading-only .00044 / .00103 / .00143ms, heading+contact .00557 / .07018 /
.19070ms, heading+old single draw .00300 / .01891 / .03125ms,
heading+contact+shadow+wheel/body .02946 / .25209 / .95102ms. These
numbers are CPU/implementation proxies, not Chrome presentation or the
user's physical Windows performance.

Required before promotion: real staged Chromium visual and dirty/full
replay on rolling, hovering, scene-edge, seated, sipping and menu transitions;
repeat cross-platform presentation/startup and 10-loaded-tab gates. The
`?no-player-drive` diagnostic disables these intentional appearance changes
for isolated A/B or depth-only qualification; do not use it as a device
specific production route. Full native matching for unsupported silhouettes,
projected receiver depth and trail particles remains unverified.

Integration note: world.js changes are confined to drive/render/damage/pose/tab
state, not mug input retention, menu event handling, or profiler telemetry.
The candidate stage must provide its existing body-only atlas (player-compact
or player-seated); the bare lab fixture without it retains old behavior.

Independent integration atop feedback commit 046c0b2d976334be80dd6edca3346a60059cd05d:
the exact frozen stage was verified (81 files; only bundled world.js and the
stamped index replaced; asset set SHA-256 52ebfb90bd7099b67988573db218a8180e5e086f3a940341301cc1eba3d2f091).
Local lint: 186 modules, 427 imports, no errors; units: 129/129. Local
headless Chromium 158.0.8127.0 fixed-pose test with drive disabled: 16/16
matched snapshots, peak channel delta 0. Live rolling and hovering in an
actual staged canvas showed left/right wheel-region changes (225 and 201
pixels at desktop) and an independently located projected shadow (433
pixels); open-sky flight had peak channel delta 0 vs control. These are
stage pixel/interaction observations, not physical FPS measurements.

Existing sparse/full precision error remains a blocker under the strict
max-five-channel-difference gate. In the initial 60Hz-approx manual replay,
frozen d932 (original) and the same integrated ?no-player-drive runtime
reproduced exactly one channel-delta-six pixel at the identical coordinates:
desktop launch-start (454,613), compact roll-1 (231,831), compact
launch-start (230,836). All 14 sampled frozen-vs-disabled sparse frames were
byte-identical. This evidence isolates those three defects from the wheel
appearance changes; it does not waive the sparse/full accuracy gate. The
dedicated replay reports the actual wheel-enabled and disabled full/sparse
outlier bounds independently and still fails if wheel-enabled peak >5.
The hosted strict on/off ten-tab comparison must pass separately before
promotion. The stable homepage and existing preview remain unchanged.
