# PersonalRealm: performance acceptance and renderer simplification

## The problem

The Windows Chrome laptop report measured 29 FPS idle, 22 FPS moving, at
1536 × 791 CSS pixels and device scale factor 2.5 (approximately 3840 × 1978
physical pixels), with integrated Intel graphics. The Mac is smooth. The
last Windows test remained laggy, including startup. Neither a green unit
test nor a synthetic 60 FPS callback counter establishes a fix.

**Goal:** one site and one codebase, near 60 FPS on the reported Windows
laptop, with a responsive startup and continuous, visually correct
interactions. Resolution is a budget, not a requirement: a bounded
internal image may scale to the viewport. No separate Mac/Windows build.
A few visible pixels of difference are acceptable, not broken depth,
abrupt animation swaps, missing objects or frozen interactions.

## How a candidate earns acceptance

1. Build the old release and candidate into separate, immutable staging
   directories. Record their build revisions and SHA-256s of the actual
   main JS and CSS. Serve the files, not the source checkout.
2. Match the reported CSS viewport and DPR. Use the same browser and
   machine, alternating baseline/candidate ordering. Fresh context for
   each cold run; re-navigate that context for warm cache. No competing
   heavy benchmark processes. Repeat **five cold and five warm** per build.
3. Start Chrome tracing before navigation, mark the final document at
   document-start, move the pointer immediately when the scene is
   reachable, and record readiness. Execute trusted input across the
   scene, a first quiet second, idle, fish feeding overlapping Daily Dive
   opening and closing, and the mug depth/lift interaction. Record
   browser presentation events, not just application render counts.
4. Record every run, distributions, worst gaps, input dispatch to next
   presentation (a scheduling proxy, **not** physical input-to-photon),
   main-thread tasks, and inclusive layout/paint/layerization/raster/decode
   traces. Overlapping inclusive timing categories must not be added.
   Also measure trace-free runs to detect tracing overhead.
5. Gate on the entire sample. Inspect failed traces, change **one measured
   bottleneck** at a time, rerun the same comparison, preserve the old
   release for rollback. Don't ship a promising isolated microbenchmark.

### Local lab thresholds (each run, not best-case averages)

| Measure | Required |
|---|---|
| Full shared scene ready | ≤2 s cold, ≤1.5 s warm on local network |
| First observed visible pointer after first trusted move | ≤150 ms |
| Startup presentation gaps | At most one >100 ms, worst ≤150 ms |
| Moving presentation | ≥58 FPS, p95 ≤20 ms, p99 ≤33.4 ms, worst ≤100 ms |
| First quiet second | p95 ≤33.4 ms, p99 ≤50 ms, worst ≤100 ms |
| Idle and pond/menu overlap | ≥55 FPS, p95 ≤33.4 ms, p99 ≤50 ms, worst ≤100 ms |
| Input dispatch-to-next-presentation proxy | p95 ≤50 ms |
| Correctness | No page/asset errors; no native fallback after initial readiness; all checked interactions pass |

The thresholds are targets, not claimed achieved results. The trace
harness must fail closed on absent presentation events, missing phases,
incomplete runs or failed assertions. Count actual presented events
separately from compositor DrawFrame and dropped events. Tail timing
matters more than showing an average FPS overlay.

### Run it

From the repository root, using the existing Python + Playwright test
stack and Chromium (or installed Chrome with `--chrome-channel chrome`):

```sh
python tools/renderer_acceptance.py \
  --baseline /path/to/staged-live \
  --candidate /path/to/staged-candidate \
  --output /path/to/evidence
```

Defaults use the previous light native URL and the candidate's actual
`/try/` redirect. Record the actual routes tested. Use
`--runs 1 --duration 6` for harness debugging only; it cannot pass the
five-pair gate. The output contains machine/browser/GPU metadata,
artifact hashes, raw per-run results, failed comparison traces
(compressed), and an explicit lab-gate status. A lab pass is not device
certification. Network-throttled runs are a separate startup study, not
compared against the local-network readiness limit.

### Remaining release verification

- Repeat exact-artifact browser checks for pointer depth/rail occlusion,
  mug recovery, cat petting and seat transitions, desk swivel, console
  playback, TV persistence, kitchen interaction, frog/turtle/fish,
  waterfall, Daily Dive enter/interrupt/exit/link reset, startup and
  portrait/landscape/ultrawide resize. Use the same artifact hashes, not
  tests against an unbuilt checkout.
- Compare screenshots at matched state and resolution; verify retained
  render order/alpha and continuous pose transitions. Track essential
  animation progression (waterfall, clock, tree, TV, printer and active
  interactions) during sustained pointer motion and open menus. A
  fluid cursor with a frozen realm does not meet the full experience.
  Measure ambient cadence and disclose any deliberate quality tradeoff,
  including simplified receiver shadows and depth geometry.
- Test regular and reduced motion and responsive scaling.
- Integrate the exact-build gate into CI: deploy the same staged artifact
  which passed, don't rebuild untested bytes on another workflow.
- Finally, give Nate one short ordinary test link. No extra profiler
  exercise required. Only physical Windows testing, with user's feedback
  on initial load and movement, can confirm the original device issue.
  A controlled Linux software-rendering run is useful but not equivalent.

## Architecture direction

Three independent code reviews converged on the following. Keep the
existing lightweight JS/Canvas2D/CSS and build tools. The problem is
duplicated scene work, lifecycle and policy, not the lack of a framework.

### 1. One frame scheduler, one bounded presentation (in progress)

There is already a shared RAF dispatcher. Make the scheduling **explicit**
rather than stacking more self-scheduling callbacks. Input/pose first;
then due active interactions; then due ambient work with deadlines;
finally publish once. Skip invisible/dormant work. Real-time animation
time must continue even if a decorative draw is deferred.

One bounded Canvas2D world canvas, using retained static art and invalidated
small regions only where exact overlap and source order are proven. Keep
the full-rate composited cursor, accessible HTML menu/hit targets and
continuous waterfall as intentionally small native overlays. Do not
force high-rate cursor/UI into slow world redraws. Track source/atlas
pixels, layerization cost and presented gaps, not draw count alone.

### 2. Remove duplicated scene geometry and startup rebuilds

The authored visual registry and the compositor source registry currently
both represent the scene; the latter re-reads DOM styles and bounds,
scans CSS animations, and conservatively marks unregistered canvases
dirty. Use one authoritative stable source record: id, source pixels,
authored rect/transform, z key, opacity, visible flag and pixel revision.
Use existing visual paint signals as migration bridge. Migrate static
sources and kitchen first; then dynamic owner by owner. Compare actual
stack order and pixels, not simply count nodes.

Maintain that graph through startup and resize. Add late assets
incrementally; never expose the full native stack just because geometry
changes or a source arrives. Keep a previous frame while coalescing
resize and atomically replace when ready. Native editor and explicit
failure fallback remain supported. Track rebuild counts, fallback
reason/duration, style/bounds reads, and memory. Guard against same-frame
content revisions arriving before deferred MutationObserver geometry.

### 3. Separate runtime art from authoring data

Use one shared decode for each art image. Avoid cropping/decompressing
unused kitchen room/ownership maps for the viewer; fetch authoring data
only for editor/lab or fallback after proving native behavior. Stage
independent assets and meaningful room painting rather than waiting on
unrelated image dependencies; preserve final readiness and visual
integrity. Optimize the post-asset-ready browser style/layerization
cost as well as asset transfer. Record cold/warm actual presentation
from navigation, including module evaluation and earliest layer commits.

### 4. One resolved runtime policy, isolate experiments

The candidate currently routes through multiple query flags and many
historical profiles. After physical acceptance, define one production
policy with adaptive bounded resolution and a controlled editor/failure
fallback. Make normal URLs and unrelated query parameters select the
modern scene, keep explicit legacy/lab aliases separate; retire
unused WebGL/upper-scene/ceiling comparison paths from the production
bundle once preserved for diagnostics. No new framework, no duplicate
OS-specific versions, and no loss of editor or working links.

### 5. Enforce evidence and ownership in the repo

Keep room logic and assets separate from renderer implementation.
Centralize browser fixtures so a release test must consume the exact
built files, assert the artifact revision and active backend. Separate
unit, interaction, visual, compatibility and performance contracts.
Publish evidence with each candidate and track failed gates. Do not
promote to live based on synthetic results alone.

## Tracking

Each architectural change needs a testable hypothesis (which cost goes
down, where, and what functionality could regress), paired evidence,
and a decision: keep, revise, or revert. Prioritize real startup and
sustained smoothness over new cosmetic features while this problem is
unresolved.

### Exact-build interaction group

The first eleven existing interaction tests now have an explicit staged
release mode (no module rewriting). For a candidate that uses the
current /try/ policy, run:

```sh
REALM_BUILD_DIR=/path/to/staged-candidate python tools/run_tests.py --group release
```

This mode verifies the actual versioned JS/CSS and shared renderer on
each visit, observes native fallback after readiness, and fails if the
renderer is no longer active at the end of each scenario. The original
source/hook tests remain separate; they cannot count as this release
check. More interactions will migrate to this mode as their actual
production-facing assertions are established.

## Cross-device matrix and evidence ledger (December 27)

One codebase, one geometry model, one bounded world renderer. Device
adaptation is based on the actual viewport and cost budget, not OS name.
Do not silently switch to a different scene on Windows or mobile.

| Axis | Required representative checks |
|---|---|
| Desktop | 1280×720 DPR 1; 1536×791 DPR 2.5 (reported laptop); ultrawide 2560×1080 |
| Touch | 768×1024 DPR 2 tablet; 390×844 DPR 3 phone; portrait and landscape changes |
| Motion/accessibility | Normal and reduced motion; keyboard, mouse and touch; no lost pointer or inputs |
| Browser engine | Chromium first, then Firefox and WebKit semantic correctness; actual device feedback remains necessary |
| Render budget | Full viewport coverage, bounded internal pixel area across aspect ratios; no hidden native fallback; preserve original artwork and source order |
| Time | Cold and warm startup through actual presentation, sustained mouse movement, idle, real touch feed/menu, post-motion/menu interruption, and worst frame gaps |
| Fidelity | Essential ambient art must actually progress during continuous pointer input; native waterfall clocks continue; active interactions retain their original intent |

The cross-device experiment uses a 360,000-pixel world-raster budget and
retains the current 800×412 backing at the reported laptop dimensions.
A portrait phone uses 390×844 rather than allowing a tall viewport to
inflate the backing beyond a million pixels. The CSS presentation still
covers the full viewport. This is a candidate constraint to validate
against art quality and observed performance, not a fixed final design.

Keep these tests separate:

- Browser correctness: exact staged JS/CSS and shared renderer, real
  interactions, source membership, no fallback, resizing and reduced motion.
- Desktop performance: repeated actual Chromium presentation events, not
  RAF callback frequency or isolated microbenchmark.
- Touch performance: actual trusted taps on the pond/menu and idle/startup,
  not synthetic mouse FPS on a phone. Full release needs comparable repeated
  measurements and tails, not an exploratory two-pair sample.
- Ambient fidelity: compare the authored dynamic source and actual world
  crop at separate times during continuous input; readback is isolated from
  the timing benchmark.
- Physical devices: observe ordinary use on the affected Windows laptop
  and confirm Mac/phone behavior before claiming cross-device success.
  A lab correctness pass does not certify hardware FPS.

The full 20-run [baseline/candidate comparison](results/2026-12-27-formal.md)
failed the release gate: movement improved substantially while warm idle and
long presentation gaps remained poor. Keep the current live site unchanged.
The separately preserved experiments are documented as measured outcomes,
not deployed improvements:

- [Persistent graph lifecycle and warm-idle A/B](https://github.com/Nate27624/Site/blob/performance/persistent-graph-recovery/docs/performance/results/2026-12-27-persistent-graph.md):
  fixes repeated rebuild/fallback and touch resize; warm idle regressed,
  so isolated pending the actual rendering improvements.
- [Bounded cross-device renderer checks](https://github.com/Nate27624/Site/blob/performance/persistent-device-budget-experiment/docs/performance/results/2026-12-27-device-budget.md):
  staged interaction and geometry evidence; touch presentation matrix pending.
- [Ambient progress observed during movement](https://github.com/Nate27624/Site/blob/performance/ambient-continuity-experiment/docs/performance/results/2026-12-27-ambient-fidelity.md):
  previous responsive builds froze five ambient visuals; prototype restores
  observed progress, but separate measured smoothness is required.
- [Viewer-only kitchen archive](https://github.com/Nate27624/Site/blob/performance/viewer-kitchen-recovery/docs/performance/results/2026-12-27-kitchen-viewer-archive.md):
  separates visitor and authoring data; cold startup faster, warm overall
  readiness slower, so not promoted as a general startup win.
- [One visible publication diagnostic](https://github.com/Nate27624/Site/blob/performance/one-publication-experiment/docs/performance/results/2026-12-27-one-publication.md):
  preserved pixels but shifted expensive deferred canvas work into
  synchronous drawing. Rejected as a speed fix.

Next evidence targets immutable retained art, source-damage-only redraws,
and the combined cross-device lifecycle plus ambient progression. Reconcile
performance with visual fidelity before promoting. Publish the same tested
artifact only after the full verification, not a rebuild or a best-case run.
