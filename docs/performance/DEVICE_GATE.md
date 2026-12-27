# Retained scene performance gate

This is an engineering screen for two staged retained builds. Use the same
two immutable directories on both hosts. The reference is the retained
candidate at 812835dbbe043ead941b23a2a947119e17b409d1, runtime 37a92827673e.
Keep the approved native Mac artwork as the separate visual reference.
The strict paired gate requires both artifacts to support its retained
composite instrumented route. The historical shared preview 57afa6454963
pre-dates these counters and is compared separately by the hosted workload
runner; do not interpret unavailable legacy metrics as passing the gate.

## Run

Build each checkout with `npm ci` and `npm run build`. Copy the two dist
directories as baseline-site and candidate-site. Install requirements-dev.txt
and stable Chrome on an authorized physical Intel UHD Windows machine
and a Mac with Metal. Use an interactive desktop, AC power, a 60 Hz
display, no remote streaming, no competing tests and no DevTools. Keep
Chrome foregrounded. The operator should record model, driver, power mode,
display and zoom with the evidence. Device provenance requires human
verification even when the reported adapter matches.

Run the first command on Windows and the second on macOS. Collect both
reports on one machine for the third command. Use new output names each run.

    python tools/device_gate.py baseline-site candidate-site --out win.json
    python tools/device_gate.py baseline-site candidate-site --out mac.json
    python tools/grade_device.py win.json mac.json

The runner serves loopback only. It opens the built homepage at
`/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=native`.
This tests the retained opt-in route. It does not change the live homepage.
To isolate backing hints, use one build for both arguments with
`--policy scene native`. Both arms keep the same art and clocks. The
scene policy requests willReadFrequently for scene and bistro canvases.
The browser chooses actual backing. Native here means normal Canvas2D
context acquisition within the retained renderer.

The Windows viewport is 1536×791 at DPR 2.5. Mac uses the reported narrow
709×775 DPR 2 viewport. Chrome viewport emulation exercises those raster
budgets but does not reproduce the in-app browser or prove panel scanout.
Check native full-window Mac and in-app appearance separately.

For software diagnostics only, add `--lab --rounds 2 --seconds 4` and
optionally `--executable /usr/bin/chromium` or `--narrow`. The lab profile
allows SwiftShader. A lab report always fails hardware qualification.

## How to interpret the JSON

Four counterbalanced rounds (AB BA AB BA) yield four cold and four warm
visits per arm. Cold means a fresh browser profile. Warm is a second
navigation in that profile, allowing HTTP revalidation. Neither flushes
the OS cache. The test drives a real browser mouse after DOM readiness,
parks it, then sweeps the stage for 15 seconds after a 15-second idle
window. The startup response is time from a page clock sample before
the first move to a visible player detected on a callback. This includes
automation latency and is a proxy. Missing evidence blocks qualification.

Chrome AnimationFrame::Presentation events, callback wall-clock intervals
and world submissions are independent measurements. A moving cursor alone
can cause presentation. World Hz counts complete frame updates irrespective
of the number of draw commands. The dispatch-to-next-presentation metric
does not identify the actual input-bearing frame. Per-draw backend time is
synchronous submission. Trace costs overlap. Do not add them or interpret
them as measured GPU execution. The trace itself adds overhead.

Proposed engineering thresholds, subject to review:

* Require complete paired reports, consistent browser and adapter, accelerated
  compositing and WebGL, actual WebGL2 scene, matched policies and builds,
  correct world dimensions, visible player, no lost context or errors.
  Require at least 55 sent and 30 trusted moves/s, spanning 24% of the stage.
* Every candidate visit must have both kitchen and retained readiness by
  3 s, startup worst callback gap at most 100 ms and player response by 150 ms.
* Require at least 58 presentations and world updates/s in every candidate
  phase, callback and presentation p95 at most 20 ms and worst at most
  50 ms, with moving dispatch proxy p95 at most 34 ms.
* Separately for cold and warm, median paired startup ratios may grow at
  most 5%, and median paired presentation rates may fall at most 3%.
  Exit zero means these performance checks passed. Inspect raw outliers.

## Release decision

Also require build, lint, units, staged smoke, trusted room interactions
including reduced motion, forced context-loss recovery, and the existing
same-pose comparison against native art. Review the stairs, player,
waterfall, fish, fine woodwork, text and continuous animation at both
viewports. A strict fidelity failure blocks promotion even with good pacing.
Verify the final integrated URL after routing is chosen. No automatic deploy.

The physical Windows report establishes poor pacing and long tasks, but
does not identify driver cost. At 3840×1978 one RGBA surface is 30.4 MB.
One full write per refresh would be 1.82 GB/s at 60 Hz before blending.
That is a scale estimate, not observed traffic. The retained world is
2203×1134. Browser composition still has to cover the output. Compare
Commit, Layerize, Paint, RasterTask and long tasks with world update rates
and uploaded pixels. High synchronous backend time can include driver
backpressure. If submissions stay high while presentation falls, inspect
the compositor and display path. If both fall while main-thread costs are
small, capture a GPU scheduling trace on the authorized target before
changing the renderer. Software timing cannot select a Windows default.

## Isolated harness check on runtime 37a92827673e

[Eight visits](results/device-gate-narrow-37a92827673e.json) on a two-core
Linux cloud host using software GL. Run from the checkout after building:

    python tools/device_gate.py dist dist --lab --narrow --executable /usr/bin/chromium --policy scene native --seconds 2 --rounds 2 --out paired.json

All eight visits stayed active with zero page/HTTP errors recorded and
no observed context loss. The scene policy requested 130 hints versus
zero for native. Compare each cold and warm pair independently.

| Order | Cache | Scene ready (s) | Native ready (s) | Scene / native trusted moves |
|---|---|---:|---:|---:|
| Scene first | cold | 34.55 | 45.66 | 6 / 5 |
| Scene first | warm | 27.04 | 28.14 | 6 / 6 |
| Native first | cold | 38.39 | 46.33 | 5 / 4 |
| Native first | warm | 33.66 | 29.88 | 5 / 5 |

The median of the four moving per-visit mean backend submission times was
10.93 ms for scene and 3.68 ms for native. Lower synchronous time did
not predict faster cold startup. The later warm result reversed direction.
Only 4–6 trusted moves landed per visit, so the samples cannot rank
motion quality. These are short software diagnostics at the narrow
viewport. The hardware gate rejects them. An earlier wide-viewport
development trial overlapped smoke tests and was discarded. Repeat
on physical hardware before choosing a policy. No runtime change.
