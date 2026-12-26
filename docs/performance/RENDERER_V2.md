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
