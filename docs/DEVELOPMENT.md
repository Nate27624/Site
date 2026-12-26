# Developing PersonalRealm

The site is a static ES-module application, not a server application. The
canonical house is the 1344 × 756 registered artwork; viewport size changes the
projection, not the authored coordinates or room relationships.

## Where a change belongs

- **New room artwork:** add a room-specific function under `src/rooms/<room>/`.
  Register it with the compositor in the intended back-to-front order. Use an
  existing room-owned helper rather than adding ad hoc drawing to the app entry.
- **New interaction:** own its animation state, activation, cancellation and
  cleanup in the room or an independent `src/player/interactions/` controller.
  Expose the same hit target to keyboard and touch; keep the player pointer
  visible and preserve reduced-motion behavior.
- **A geometry change:** update source registration and the corresponding
  contact/depth record. Use the shared scene-space/projector functions to
  map into edited geometry. Test normal, compact, and edited placements.
- **A rendering optimization:** keep drawing and authored timing identical.
  Cache unchanged geometry or pixels; never change the art to hit a benchmark.
- **A new asset:** preserve source art and provenance, add the public file to
  `tools/runtime-files.json`, and resolve it using `assetUrl()`. Do not copy
  confidential/reference files or the checkout into the production build.

## State and dependency rules

Room draw functions receive the current canvas context through the explicit
room-drawing adapter. When drawing to an auxiliary layer, restore the previous
context before returning. An atlas which may be initialized later is a getter,
not a captured early value. A room should not read another room's mutable
animation state through incidental markup.

Use stable authored IDs; don't introduce another naming system for the same
object. Use hyphenated names for JS modules, snake_case Python tooling,
`*.mjs` modern unit checks and `test_*.py` browser regressions. Keep browser-only initialization in the composition roots and
export pure logic where practical. Use the shared timing policy rather than
creating extra independent frame loops unless an interaction truly needs one.

A paint layer is **continuous** if its pixels vary while idle, **retained** if
it has a finite activation and exactly settles, and **static** only if its
artwork is independent of time. A still first frame is not proof of staticness.
Document which source invalidates a cache. Keep original masks and hit sources
available even when their presentation is cached.

## Checks before a pull request

1. `npm ci`, `npm run lint`, `npm run test:unit`. Lint verifies undefined references, allowlisted module paths, room dependency boundaries and import cycles.
2. Run relevant real-art browser tests with Playwright Chromium and the normal
   motion/reduced-motion modes. Use the virtual clock for logical animation
   trajectories where machine timing makes sampling unreliable; do not change
   visual or geometric assertion thresholds to hide a failure.
3. `npm run test:smoke`, `python tools/run_tests.py --group interaction` and
   `python tools/run_tests.py --group legacy`. The legacy diagnostics also
   support `SITE_REAL_ART=1`.
4. `npm run build` (also enforces the complete import graph and exact staged input allowlist), then serve the generated `dist/` and verify actual runtime
   requests and scene behavior. A source-checkout pass alone is insufficient.
5. For visual changes, compare captures at the same scale, pose, viewport,
   clock and reduced-motion settings. Inspect seams, contact and occlusion
   close-up, not merely whether the page loaded.
6. For performance changes, run independent cold/warm trials and fixed-duration
   moving/idle samples on the same computer. Record exact source/build
   revisions, rendering profile, device and flags. Keep any experimental
   optimization opt-in until evidence supports promotion.
7. Pages builds run lint, unit contracts and smoke-test the exact staged artifact
   before an upload. The wider browser test matrix is still the review gate.
   For an already built artifact: `REALM_BUILD_DIR=dist python tests/test_production_build.py`.

The optional device-neutral Canvas2D policy is selected before context
allocation: `canvas2d=native` records the original context attributes,
`canvas2d=scene` requests CPU-friendly backing for registered room and
bistro canvases, and `canvas2d=cpu` requests it across all 2D allocations.
Existing explicit readback hints are preserved. The normal route has no
policy instrumentation or custom backing choice. Context attributes describe
the request, not verified GPU residency. WebGL is untouched. These are
diagnostic routes, not separate operating-system builds or established
physical-device optimizations. The explicit `canvas2d=adaptive` route samples
trusted movement locally after scene readiness and can trial CPU backing on
a later navigation only after repeated severe frame gaps. It sends nothing
remotely and normal URLs do not access its calibration record.

Experimental flags `kitchen=owner/prepared`, `depth=watch`,
`depthmask=rect`, `paint=retain`, `pond=split`, `preload=art` and
`furniture=async/baked`, `kitchenPresent=canvas/idle`, `fallbody=crop`, and `prime=visible/budget/adaptive/parserraw/lazy/lazyvisible` are diagnostic, not promised production speedups. Report
normal-motion Windows hardware separately from synthetic Windows-profile
headless Chromium results.

## Furniture cache

`furniture=baked` loads five exact native-generated furniture PNGs from the
approved runtime manifest. Build checks source and output digests;
missing/undecodable images fall back to native async encoding per sprite.
The five PNGs total 914,780 bytes and are requested only in baked mode. The
smaller WebP experiment was pixel-exact with a special decoder, but its
extra runtime encoding and network comparison did not establish a startup
advantage; keep the simpler native direct PNG path in the current candidate.
Rebuild with `PLAYWRIGHT_BROWSERS_PATH=... python tools/bake_furniture.py`.
Verify exact decoded pixels and fallback with `tests/test_furniture_bake.py`.

## Kitchen cache

The optional owner PNG contains only authored shape ownership, not a replacement
for the editable pixel artwork. Regenerate with
`PLAYWRIGHT_BROWSERS_PATH=... python tools/bake_kitchen.py` after owner-source
changes. The script uses the native Chromium extraction and writes provenance.
Build rejects stale cache fingerprints. Verify exact native/cached sprite,
base, room and hit-map parity using `tests/test_kitchen_baked_owner.py`.

`kitchen=prepared` is a second opt-in path: lossless native base/room and
all 128 individual editable sprites packed into a single 2,451,473-byte
lossless PNG atlas. A 1,581,328-byte WebP experiment was exact with
unpremultiplied bitmap decode, but the comparable startup trials favored
the direct PNG path; retain PNG for the current candidate.
The owner map still supplies exact hit queries. Runtime validates geometry,
material, dimensions, and tile bounds, and falls back to owner-assisted
or native extraction if any required cache is missing. Rebuild with
`python tools/bake_kitchen.py --full`; verify exact decoded art, metadata,
render and hits with `tests/test_kitchen_prepared_atlas.py`. Full atlas
source/output provenance is distinct from owner-only geometry provenance.

`kitchenMasonry=baked` is a compact-only experiment for the later bistro
construction. `tools/bake_bistro_masonry.py` captures the exact 628×433
native masonry before presentation filtering and records the registered
portal pin. The cached path retains the original canvas type, placement,
layer order and interactive parts, and falls back on missing/invalid assets.
After changes to the bistro renderer, regenerate both the masonry cache and
the kitchen presentation manifest:

```sh
python tools/bake_bistro_masonry.py
python tools/bake_kitchen_presentation.py
```

`kitchenFilter=split`, `kitchenPresent=direct`, `shadow=crop` and
`input=frame` are independently selectable experiments. Keep any experiment
out of the default profile unless matched visual, interaction and frame-time
checks justify adopting it. `tools/trace_scene.py --viewport 1536x791 --dpr 2.5`
supports a high-density synthetic profile; it does not claim a hardware test.

The previous `batch=1/2/live/live-dirty/live-screen/gpu-screen/gpu-snap/dom` and `surface=image/bitmap` comparison modes are retired from the release candidate. Old links stay on the native modern route and expose an explicit `data-retired-presentation` marker. Their source and test fixtures remain reproducible at commit `64db33539bca43fafbbd09ed25b39eee2963afde`; see the recorded sprint comparisons rather than treating the aliases as active speedups.



For a long unattended validation, keep one JSON report and per-test logs:

```sh
python tools/run_tests.py --group all --report test-results/release/report.json --log-dir test-results/release/logs --timeout-seconds 600
python tools/run_tests.py --group all --report test-results/release/report.json --log-dir test-results/release/logs --timeout-seconds 600 --resume
```

Resume checks a content fingerprint of the exact runtime and test inputs,
real-art/diagnostic flags, and exact staged build digest if supplied; it
refuses to reuse results across source or configuration changes. Use
`--resume --retry-failed` to retry only failed checks on the same inputs,
retaining prior attempt records and separate logs. To rerun
only a focused test, use `--match 'test_pond*'` (or repeat `--match`).


Use `tools/compare_scene.py --resume` to resume the same multi-variant
comparison after interruption. It validates full staged-artifact content
digests and query flags, skips complete cold/warm pairs, and does not reuse a
cold-only sample with a later warm run. Compare results only on like hardware
and browser environments; a new physical computer warrants a new comparison.
The older standalone Node profiling scripts remain historical diagnostics;
the Python benchmark, trace and inventory tools use the pinned browser test
dependency.

Use `tools/compare_startup.py` for alternating isolated early-pointer
startup probes on exact staged artifact hashes. Do not mix these input-probe
results with passive startup samples or use them as real-device FPS evidence.

The optional `measure=1` browser route captures real-device startup and
offers a local JSON download of 15-second idle and 15-second movement
samples. It starts recording before the diagnostic overlay loads. Ordinary
pages do not start any measurement loop. The user must keep the test tab
visible; incomplete/backgrounded samples are flagged. Do not use the
diagnostic FPS overlay (`debug=1`) for uninstrumented comparison runs.

Use `--settle-ms` in `compare_scene.py` to separate immediate post-startup
frame pacing from a fixed delayed measurement. The report records whether
legacy kitchen presentation had settled, static snapshot/member counts,
and visible image/canvas surfaces. A fixed wait is not a claim that each
variant has finished all background jobs; inspect the reported state.

For a CPU-sensitivity comparison, pass `--cpu-throttle 1.5` (or another
factor from 1 to 10) to either benchmark or comparison tool. This applies
Chromium CDP's CPU slowdown to the page before navigation; it is **not**
an emulation of any specific CPU, GPU or Windows device. The report records
the rate and the resume guard rejects different rates. Older reports with
no rate were unthrottled. For example:

```sh
python tools/compare_scene.py --variant before=/path/to/before --variant after=/path/to/after --profile windows --viewport 1536x791 --dpr 2.5 --cpu-throttle 1.5 --settle-kitchen --rounds 3 --duration-ms 15000 --output test-results/cpu-sensitivity
```

Compare the cold and warm medians separately, including maximum startup
frame gap, idle and moving maximum/p95 frame gap, long-task counts,
delivered pointer events and the completed kitchen presentation timestamp.
Missing historical measurements remain unknown rather than zero.
The CPU rate is identical for all variants in one comparison.

For input-path sensitivity, use `--pointer-mode trusted` on a desktop or
Windows-shaped Chromium profile. The host sends real CDP mouse moves along
the same time-driven route as the default synthetic DOM dispatch, at most
60 calls per second and without catch-up bursts. The report separates issued
calls from delivered trusted events; a window with fewer than sixty
delivered events or with unexpected untrusted events is not a valid
trusted-input comparison. CDP transport latency and headless compositor
behavior are part of this measurement. Don't mix trusted and synthetic
reports, or infer physical mouse/device behavior.

The default idle window measures no visible player. Use
`--idle-pointer parked` to measure a visible, settled pointer over the
central landing before the movement window. The report records whether
that pointer is visible, its drive mode and shadow receiver. Keep both
input flags identical across variants; resuming with different flags is
rejected. The two flags can be combined:

```sh
python tools/compare_scene.py --variant before=/path/to/before --variant after=/path/to/after --profile windows --viewport 1536x791 --dpr 2.5 --settle-kitchen --pointer-mode trusted --idle-pointer parked --rounds 3 --duration-ms 15000 --output test-results/trusted-parked
```

Startup reports also record cumulative gap/long-task snapshots at the
scene-ready check and at the settled presentation check. Each snapshot
includes its actual observation time; the browser readiness mark remains
separate. Polling can lag a readiness mark, so these snapshots do not
pretend to delimit frames at that exact timestamp.



### Physical-device A/B preview

Build the exact original v249 reference with its original Pages allowlist,
and build the candidate with the current `python tools/build_site.py`.
Then run:

```sh
python tools/make_device_comparison.py \
  --baseline /path/to/v249-stage \
  --candidate dist \
  --output PersonalRealm-AB-preview.zip
```

The ZIP contains a one-click Windows launcher, local comparison menu, and
both static stages. It preserves the supplied candidate bytes, and only adds
a preview-only measurement script to the old reference shell. It adapts the
v249 readiness gate to its existing room/kitchen/furniture signals rather
than pretending the old stage exposes the new mark. Separate loopback
origins isolate cache/preference state; close other preview tabs and test
each view in the same Chrome window. The diagnostic pose and 15-second idle
and movement samples use the same measurement code, with no remote
analytics. The reference adapter is intentionally specific to v249. A
different baseline with distinct startup signals requires reviewing that
adapter, not silently reusing the old readiness rule.

`tests/test_device_comparison_package.py` checks deterministic packaging and
exact candidate/reference renderer bytes. The comparison wrapper is a
development tool and is never included in the Pages allowlist.
