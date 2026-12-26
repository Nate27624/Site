# Shared scene presentation: world band migration

## Baseline and first result

The first shared renderer pilot replaced 16 displayed same-registration
source canvases with five composited stacks. It remains opt-in. This
iteration adds two bounded workshop stacks (14 sources → two targets),
for 30 original sources → seven presentation targets in the combined
experiment. Source canvases remain authoritative for alpha hit tests,
editor registration and authored drawing. There is one scene codebase;
none of these experiments selects a different OS-specific product.

The original screen-relative world projection exposed small but
systematic differences around resampled source edges. Using whole CSS
pixel edge snapping before device scaling, and an integer-aligned
target, substantially resolves the mismatch. In the staged proof at
1536×791 CSS, DPR2.5, the workshop still/motion comparison had mean
channel differences 0.012/0.021 of 255 and only 0.014/0.027% of crop
pixels with any channel delta >10. At DPR1, still/motion differences
were 0.018/0.035 mean; the independent puppy interaction capture had
some phase-dependent difference. Accelerated software-GPU emulation
also matched closely. Independent source presentation restores when
editing or on context loss. These are Chromium-based test fixtures,
not measurements on the user's physical Windows laptop.

## Do not promote unoptimized world bands

Two alternating, settled 12-second trusted-pointer software Chromium
pairs at the user's reported high-DPI viewport compared native with
the CSS-snapped world bands in **the same** staged build 527eb208a741.
All samples delivered trusted input and had both workshop groups active.

| Median | Native cold / warm | Shared world cold / warm |
|---|---:|---:|
| Scene ready (ms) | 1559 / 1044 | 1253 / 1329 |
| Startup/settlement worst gap (ms) | 233 / 200 | 200 / 225 |
| Parked FPS | 38.1 / 35.0 | 34.7 / 33.7 |
| Moving FPS | 32.45 / 31.8 | 29.15 / 27.65 |
| Moving p95 (ms) | 50.0 / 50.05 | 50.05 / 58.4 |
| Moving worst frame (ms) | 75 / 91.65 | 124.95 / 116.65 |
| Visible canvas count | 146 / 145 | 122.5 / 122.5 |

Removing independent visible canvases is not sufficient to improve
performance: additional projection/scratch replay consumes time. This
experiment worsens moving FPS and tails despite preserving artwork.
It is **not** the default and must not be deployed as a performance fix.
The next step is one common lifecycle and paint controller, cached
per-source projection for unchanged art, and cadence alignment within
a group without slowing motion. Evaluate each separately and together.
Progressive activation targets first-ready startup hitches. Only
promote variants with an actual frame pacing improvement plus visual,
interaction and lifecycle gates.

## Implementation gates

- One scene frame dispatcher and one common group controller, rather
  than separate same-box and world band ownership processes.
- Canonical authored source order, no crossing native z intervals;
  even hidden intervening layers block grouping. Dynamic native
  insertion or z changes release affected groups safely.
- General integer-backed grid for supported rational DPRs; unsupported
  projection or transform stays native.
- Preserve native source canvases for hit/depth/editor. Source schedules
  retain original authored periods and time, optional phase alignment
  merely groups deadlines; original phase restored on fallback.
- Retained world dirty planner publishes exact disjoint rectangles.
  Optional projected caches resample only a changed source and replay
  integer crops; actual image comparisons must verify the extra alpha
  sampling and alpha blending are acceptable.
- Test high-DPI and detail profiles, several DPRs and aspect ratios,
  pointer/motion, resize, edit, hidden, inserted barriers, context loss,
  and startup before choosing a candidate. No live publication in this
  sprint without a separate explicit request.
