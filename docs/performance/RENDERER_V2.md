# Renderer V2: performance-first scene composition

The owner has explicitly prioritized smooth Windows Chrome interaction
and startup over 4K internal resolution. Retain the full-screen layout
and core interactions while reducing rendering workload. The same scene
and codebase must serve every device; internal resolution and ambient
work budget may be chosen independently of screen DPR and operating
system. No claimed 60 FPS on the physical laptop without actual evidence.

## New architectural direction

The old room-by-room DOM layer stack and high-DPI group experiments
remain documented on their development branches. V2 migrates the
authored scene into a single low-resolution scene canvas, with one
shared frame-finalization boundary. The first migration covers the
complete upper scene above the waterfall and below foreground rails and
UI (z330–1190), **89 source records**. Source canvases remain readable for
existing hit/depth and interaction logic; their independent browser
presentation is suppressed only after the new compositor is ready.
The native scene is a safe fallback for editor/context failures.

- One source graph and cached placement record, with revisions from
  the existing visual-paint signal rather than 89 independent
  presentation loops.
- Independently budgeted internal resolution (960×540 initial target,
  800×450 lean mode) scaled to the unchanged CSS scene.
- Hardware backend: one texture atlas, progressive initial uploads,
  update only revised source textures, one ordered draw per world frame.
- Software backend: same source graph and quads, one Canvas2D target.
- One shared frame-finalization hook, after all authored callbacks.
  The environment publishes at a bounded rate independently of the
  responsive native pointer. Lean mode reduces background painting
  and kitchen cadence while retaining authored animation clocks.
- Expensive independent CSS per-object receiver shadows are deliberately
  omitted in V2's performance-first mode. Player/floor shadow and depth
  are retained in the initial upper-scene migration.

## Evidence to date

The first upper-scene build `7212fa34d5e1` was visually checked at
1536×791 CSS DPR2.5 and 1344×756 DPR1 in both software and accelerated
software-GPU emulation. 173 displayed canvases became 90 in the
explicit canvas-kitchen visual fixture. Four staged cases passed
scene activation, editor restoration/reinitialization, and context-loss
fallback. The scene looks largely the same with intentionally reduced
internal resolution (full-image mean channel change ~1.7–2.0 of 255).
The GPU backend actually uses a single WebGL2 atlas draw per world frame.

A first live-like software pair at 1536×791 DPR2.5, settled kitchen and
12s trusted movement, compared identical builds. Native moving FPS was
26.3 / 24.2 cold / warm; V2 Canvas2D 27.1 / 26.8. Worst moving gap
improved from 183.3 / 133.3 ms to 116.5 / 116.7 ms; p95 remained
~66.7ms. Visible canvas count 146 / 145 → 61. This is a structural
improvement and a small frame timing improvement, but **not close enough
to the 60 FPS objective**. The authoring and initial source painting
costs still exist. Do not publish this as solved Windows performance.

Next gates: make the entire scene use one low-res atlas (including
nested kitchen leaves and the waterfall ribbons), decouple background
work from pointer response, then compile initial static source texture
atlas at build time to avoid painting every source during startup.
Use real browser frame gaps and input fidelity to judge each candidate;
visual quality can be traded for smoothness, but not silently remove
core interactions. Keep the verified live site unchanged until requested.

## Full-scene candidate, December 26

The upper-scene prototype has now been extended to the entire authored
house, including nested kitchen artwork. The preview uses a shared
renderer and the same assets across operating systems:

```
?view=full&render=light&input=frame&kitchenPresent=direct&kitchenMasonry=baked&kitchenRetired=lazy&batch=scene-v2-full-responsive-2d
```

`/try/` is the opt-in route; the normal homepage's native default remains
independently covered by the production smoke tests.

The renderer composites about 300 source records (roughly 190–200
visible in a typical frame) into **one 800-pixel-wide scene canvas**.
The height follows the actual viewport; at the reported Windows
viewport (1536×791 CSS pixels, DPR 2.5), that is 800×412 internal pixels
rather than 3840×1978 physical pixels. Native sky, continuous waterfall
flow, character, UI, compact player effects and the exact foreground
rail/seat depth overlays remain independent deliberately: these are
responsive presentation exceptions, not separate room render loops.

- The canonical source graph handles nested ordering, transform and
  visibility changes, and registered pixel revisions. Stable adjacent
  draws are cached in detached, bounded canvases; authoring surfaces
  are not independently composited by the browser after activation.
- Scene publication and pointer response have separate work budgets.
  Free motion retains the already composed scene while decorative
  animation waits for a quiet interval; the waterfall still flows.
  A click animates the affected object instead of waking unrelated
  rooms. Fish feeding, Wii playback, cat petting, seats, and direct
  player reactions preserve their own lifecycles and receive bounded
  updates. A 1.5-second motion hold and staggered recovery avoid a
  surge of work immediately after movement stops.
- The player uses coarse overlap while freely moving; exact silhouette
  depth resumes when settled or interacting. Foreground rails are
  preserved. This and the lower resolution are deliberate performance
  trade-offs, not a separate Windows implementation.
- The lifted mug table patch and all dynamic room/interaction sources
  have stable registration with paint notifications, including monitor
  and blossom animation. This avoids rebuilding the scene graph for
  a temporary drink animation. Scene resizing and graphics context
  failure restore the native interactive sources safely.

### Measured behavior and caveats

Tests use real browser-delivered pointer events in software Chromium
at the dimensions and DPR of the supplied Windows report. These are
controlled comparative measurements, **not a physical Windows result**.
The exact previously deployed native build measured approximately
26 FPS in motion (moving p95 about 66.7 ms). The full responsive
candidate has repeatedly measured about 58–60 FPS moving, p95 about
16.7–16.8 ms. The earlier upper-only prototype did not achieve this.

Candidate build `1a3a3162f944` (before the final cat-specific source
cadence adjustment) measured:

| Route | Cold | Warm |
|---|---:|---:|
| Immediate startup input, first ~3 seconds | 50.0 FPS | 48.0 FPS |
| Post-load 6-second trusted movement | 59.0 FPS | 59.1 FPS |
| First idle second | 59.5 FPS | 60.6 FPS |
| Daily Dive open and interrupt | 56.8 FPS | 56.2 FPS |
| Resumed movement | 58.5 FPS | 59.2 FPS |

Longer stationary samples remain less consistent (~46–52 FPS in this
build); cold immediate input still has occasional >100ms gaps. A
startup trace shows the largest stalls in browser compositor commits,
not a single application JS call. Keep both startup and steady idle
work open. A complete dirty-tile compositor experiment lost steady
performance versus retained runs, so it is not shipped. A static
startup raster and native-loading-plate experiments showed mixed
results and are not selected for this preview.

The key interaction regressions use original scene art and exact
density-aware samples. Production smoke checks cover the real preview
route, standard/ultrawide/portrait layouts, Daily Dive open/close,
graphics context fallback, the native default, legacy route, and
kitchen lab. The underlying static artwork pack and baked masonry PNG
are byte-identical to the previously verified binaries.

The next actual Windows test should simply use the preview in Chrome,
note how startup and movement feel, and try the usual interactions.
There is no need to collect another user-side profiling report.

### Verified interim checkpoint

Build `a04e0e855cb9` preserves the interaction-priority changes and
fixes a monitor phase bug exposed by a longer idle/movement run. The
monitor now advances a monotonic active clock and cannot acquire a
negative animation phase after a held frame.

Two cold/warm pairs at the same reported Windows viewport, with real
Chromium mouse events, gave stationary FPS of 55.6, 57.0, 55.5 and
52.9; moving FPS of 59.3, 58.4, 58.5 and 57.1. Moving p95 was
16.7–16.8 ms on all four. No page errors occurred. First full scene paint
ranged from 902 to 1640 ms. The separate immediate-input route was
46.4/48.9 FPS cold/warm through startup and 58.3/59.6 after loading;
its first idle second was 59.7/60.6 FPS. The Daily Dive transition
still needs more headroom (a cold interruption reached a 117 ms gap).
Production smoke passed. All 52 unit programs and the focused
density-aware interaction suite passed at this development checkpoint.

A more aggressive plan is recorded in
[RENDERER_NEXT_PHASE.md](RENDERER_NEXT_PHASE.md). Keep testing and
improving rather than deploying solely to meet an arbitrary time.

### Progressive startup checkpoint

Build `3faff905368c` presents the available authored source pixels on
the same shared scene canvas during preparation, rather than briefly
displaying the independent native layer stack. The backing target is
reused during startup. The retired kitchen artwork is suppressed
until the current kitchen is ready, and initial room paints share a
resting clock without repeatedly repainting the pond while other
rooms initialize.

Across two cold/warm release-route pairs at 1536 × 791 CSS pixels and
DPR 2.5, the earlier build reached full scene presentation at 1271,
1098, 1415 and 1745 ms. This checkpoint reached it at 957, 1098, 1274
and 888 ms (about 24% lower median). Immediate startup input averaged
about 49 FPS rather than 45 FPS. Worst individual startup gaps remain
variable and can still exceed 150 ms. Post-load moving FPS was
58.5, 58.4, 55.3 and 58.2, so there is not yet a claim of stronger
steady-state performance or guaranteed 60 FPS. All routes completed
with zero page errors.

Matched reduced-motion screenshots at the desktop and portrait
sizes differ by less than 0.05 per RGB channel on average (out of
255). Resizing and graphics-context loss recover correctly. All 52
unit programs, production smoke, and focused pond, lounge, desk,
kitchen, study, workshop and Daily Dive interaction checks passed.
No new binary artwork was required. Physical Windows acceptance
remains open.

### Actual compositor presentation and targeted readback reductions

The next pass measures browser presentation events as well as callback
cadence. In matched software Chromium at the supplied Windows viewport,
six seconds of browser-delivered pointer movement produced:

| Trace metric | Previously deployed native build | Shared progressive build | Startup-dependency pass |
| --- | ---: | ---: | ---: |
| `AnimationFrame::Presentation` events/sec | 28.25 | 56.41 | 55.72 |
| Presented-frame interval p95 | 59.33 ms | 20.71 ms | 18.84 ms |
| Stationary presentation events/sec | 32.15 | 51.06 | 48.91 |

The trace means the improvement is visible in Chromium's compositor
events, not only in JavaScript callback counts. These remain single
controlled software-browser runs, not physical Windows validation.
Idle variance and long frame gaps still need work.

The startup-dependency pass also waits for both landing rail materials
before revealing dependent rails, builds the dome light before its
sampled crown, and color-grades only the actual atlas tile. At rest the
matched original canvas samples were unchanged. Four release-route
runs averaged about 50.5 FPS during initial input, 58.7 FPS moving,
and full scene readiness at 916, 973, 1118 and 998 ms. The alternate
comparison build reached readiness at 1255 and 1015 ms. Startup
outliers have not disappeared.

The exact merged build `a43553468724` adds a further interaction
improvement without changing the world artwork:

- Eight actual pond feeds used 64 synchronous one-pixel bank reads
  previously. They now use a tiny cached hit plane and zero reads
  after loading. Desktop/touch feed and koi motion tests passed.
- The two coffee mug interactions share one copy of the exact painted
  table instead of reading the full table four times. Both cleared
  table images were pixel-identical to the older implementation. The
  first two lifts used one read rather than four and the complete
  mug/cat interaction regression passed.

All 54 unit programs passed on the preceding dependency/hit-mask build;
the two new browser readback assertions, Daily Dive pointer/recede,
desk polish and staged production smoke also passed on the exact
merged version. The candidate remains isolated from the live homepage.

### Localized reaction replay

Build `6fa8f5d50a72` retains the neighboring world pixels during a
held pond/menu interaction. When at most three overlapping sources
change in a small stationary region, only those sources and the
cached ordered layers intersecting them are replayed. A geometry,
visibility, source-set, or larger change falls back to the normal
compositor. The total cache pixel budget is unchanged. Intermittently
changing sources also stay out of ordinary retained groups until they
have been quiet for 60 publications. Blossom sway draws only each
branch's padded alpha bounds, using the same pivots and animation.

Four alternating matched Chrome software-browser trials measured
the overlapping pond feed and Daily Dive interaction at the same
high-density viewport (current candidate versus preceding candidate):

| Metric | Before | After |
| --- | ---: | ---: |
| Mean animation-callback FPS | 47.03 | 54.07 |
| Mean trial p95 gap | 33.40 ms | 25.08 ms |
| Mean trial worst gap | 120.83 ms | 58.35 ms |
| World draws per published frame | 61 | 6 |

A separate real-input Chromium presentation trace measured stationary
presentation events at 53.87 versus 57.04 FPS (p95 59.27 versus
50.35 ms), moving at 58.52 versus 58.39 FPS. Cold/warm release-route
moving FPS was 57.9/58.0, with Daily Dive interruption 54.0/55.0.
Startup readiness was 1320/1128 ms versus 1323/956 ms in that pair;
this pass does not claim a startup improvement. All observed runs
were on software Chromium rather than the user's physical machine.

The 55 unit programs, pond feed, lounge mug/cat interaction, Daily Dive
recede and pointer, desk polish, 108-pose blossom visual comparison,
and staged production smoke passed. The independent real Canvas2D
replay fixture also checked 112 frames of translucent overlapping
layers, source changes, movement, visibility, alpha, ordering and
return to normal composition; maximum mean absolute premultiplied
channel difference was 0.012 out of 255 (76 localized frames).
