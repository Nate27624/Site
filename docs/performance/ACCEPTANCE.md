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
