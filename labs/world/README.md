# Personal Realm · isolated world renderer

Development milestone only. No changes to production or public /test/.
The archive includes a ready-to-serve site folder. Run
`python -m http.server 8000 --bind 127.0.0.1 --directory site` and open
[the local bookmark](http://127.0.0.1:8000/test/). Move the pointer or
use arrow keys. Click the blossom canopy or press Space to scatter
petals. Click the library lamp to brighten it.

## Source and boundaries

The bundle starts at recovery 465a3e0416a4e32a55339a77a1b290f27d6ffcc1
(runtime 66848c480d9c) and includes the previous slice
2382a5e4bf88567a648241707b0d5941e72eaad7. In a clean checkout containing
the recovery commit, fetch the bundle and create a local branch:

    git fetch /absolute/path/world.bundle HEAD
    git switch -c world-review FETCH_HEAD
    npm ci
    python tools/stage_world.py /tmp/realm-new

The stage tool requires a new directory. The allowlisted stage contains
the new /test/ entry and assets only. The homepage is absent. No legacy
document, live capture, hidden renderer or per-frame readback. One visible
Canvas2D surface has a 2.1-million-pixel budget and uses one animation
clock. The stage uses 1344×756 coordinates plus a gutter, fit against
the original 862-unit vertical extent. Offline source registration is
1400×862 CSS at 1.5×. Full redraw occurs on startup, resize and return.
Later draws clip to the tree/water, lamp and both old and current player
bounds. The ?full control submits the identical scene without clipping.

The authoring tool runs the exact native build separately, waits for
the source owners to initialize, pauses motion and separates painter
intervals into cropped lossless WebP images. The static art in these
intervals includes a single pose of every effect that has not yet migrated.
Only the art between those intervals is live. Reference images are kept
outside the staged game. Repeat baking chooses a new ambient pose and
requires fresh evidence. To reproduce the tests with the committed art,
build the recovery checkout separately using npm ci and npm run build.
Install requirements-dev.txt and Chromium at /usr/bin/chromium.

    python tools/world_gate.py /path/to/recovery/dist /tmp/realm-new
    python tools/world_visual.py /path/to/recovery/dist /tmp/realm-new
    python tools/world_replay.py /tmp/realm-new

Optional asset regeneration overwrites the committed plates:

    python tools/world_bake.py /path/to/recovery/dist

## Migration status

* Live original 12-branch tree atlas with its 108-step motion data,
  both original petal pose functions, click burst, pond rings, moving
  waterfall ribbons and original lamp light callback. Ribbons use an
  approximate polygon clip without the native gradient feather.
* The player sprite is captured independently from the actual authored
  pointer view. It follows pointer/touch and keyboard movement. Contact
  curves from scene geometry select placement behind the tree, sofa and
  coffee table. The stair rail path test selects the foreground band.
  This is a coarse painter-order prototype with a single flight pose.
  No per-fragment native mask fade, corner-specific railing windows,
  heading, walking physics, seating, shadows or full navigation.
* Other rooms and props remain in their bake pose. That includes fish,
  crest, animals, printer and clock. No menu, daily dive, editor, search,
  complete accessibility controls or general interaction migration.
  The fixed crop can truncate detail beyond the canonical scene extents.
  Do not promote this to a public build.

## Resource model

The stage is approximately 4.1 MB. The decoded images have 8,115,276
pixels, approximately 31 MiB at four bytes each. One nominal maximum
backing adds about 8 MiB. This is not measured resident memory. Browser
caches, compositing, extra buffers and possible GPU copies are excluded.
Hidden pages cancel the clock and retain assets and interaction state.
Resumption resets the last timestamp. No claim about ten-tab memory.

## Hosted Linux Chromium results

Two visits per condition per viewport, mirrored order, local /test/,
three seconds each idle and trusted pointer movement. Callback rates
do not establish displayed FPS. See pacing.json for individual runs.

| CSS size and DPR | variant | idle Hz | moving Hz | ready ms |
|---|---|---|---|---|
|1536×791 @2.5|native|25.7 / 19.9|18.5 / 17.1|5037 / 7634|
| |full redraw|22.3 / 20.6|23.0 / 21.4|1155 / 1421|
| |bounded|59.8 / 55.8|59.8 / 57.7|722 / 896|
|709×775 @2|native|49.3 / 50.5|25.7 / 33.8|4785 / 4115|
| |full redraw|37.7 / 31.0|38.5 / 30.0|821 / 1050|
| |bounded|59.7 / 58.2|58.5 / 57.9|704 / 711|

Only full and bounded share identical content. Native includes more
motion and uses its READY signal versus first submission here. The prior
WebGL slice showed no clear speed gain. The whole-world test compares
two Canvas2D strategies only. Bounded moving p95 was 16.8 ms across
runs, worst 33.4 and 49.9 ms respectively. Idle reached 116.7 ms.

Replay across five poses per size found peak RGB channel deltas of
4 and 3 against full redraw and no extra created canvases. See replay.json.
Tree and lamp clicks, depth rules and sofa pixel occlusion passed.
Projected registered native art differs by mean 2.85 and 3.33 RGB levels,
10.49% and 12.98% of pixels over 10 in any channel. Independent live
native captures differ by 4.09 and 6.39 levels with different phases
and UI. See visual.json. Visual approval and physical Windows and Mac
validation remain open.

The lifecycle command in visual.json was inconclusive. A separate
two-tab Chromium test switched active tabs and verified a stationary
frame counter and clock for 1.2 seconds hidden, then resumed. See
visibility.json, ordered by visibility, frames, suspensions, clock.
Run with Node 24 and a local server as above.

    node tools/world_visibility.mjs http://127.0.0.1:8000/test/

This isolated host required LAB_NO_SANDBOX=1 for Chromium.

## Heading and tab-lifecycle milestone (unreleased)

The next isolated revision replaces the captured single flight pose with 64
authored direction poses and their blink equivalents in one lossless immutable
sprite atlas. It bakes the original SVG arrow, eyes, hat and highlights offline
using Inkscape; the CSS thruster ring is approximated as an SVG. The original
captured single pose remains available with `?static-player` for comparison.
The existing directional filtering and angular interpolation drive source
rectangle selection; the destination anchor does not move when the heading
changes. The atlas is 1344 × 720, 128 poses, checked for clipped alpha bounds,
approximately 3.69 MiB decoded at 4 bytes per pixel.

Initially hidden tabs defer all scene asset loads, context acquisition and
backing allocation until their first actual foreground visibility event. Fully
loaded hidden tabs cancel the frame clock and reduce the sole canvas backing
to 1 × 1 while retaining decoded art, actor/player position and game state.
Visibility restoration reallocates the bounded backing and repaints once,
with a reset clock. At the maximum resolution, nine initialized but hidden
tabs can avoid ~72 MiB in nominal RGBA canvas backing allocations, excluding
GPU/browser copies; decoded assets stay resident subject to browser caching.

Validation: `node tests/world-player-atlas.mjs` and
`node tests/world-entry-lifecycle.mjs` verify sprite bounds, steering,
single-draw pose, real-event startup gating and a mocked browser entry lifecycle.
The latter is structural and does **not** establish real Chrome visibility or
performance. `npm run test:unit`, `npm run lint`, and the actual isolated
stage build verify source and compilation. For real native Chrome stress, run
`node tools/world_ten_tabs.mjs http://127.0.0.1:8000/test/ /tmp/world-ten-tabs.json`
with a suitable Chrome executable in REALM_CHROME_PATH; prefer headed Chrome.
It strictly checks the browser's own visibility and never forges it or forces
a lifecycle state. The previous 708c7b0 pacing/replay/visual JSON remains prior
baseline evidence only; these new changes need actual browser visual and
performance qualification. No published routes are changed.

The offline static registration audit (`python tools/world_static_fidelity.py`)
uses the exact native foreground capture and reassembles the six original
stationary painter plates at original 2100 × 1293 pixel registration. Excluding
only the four intentionally live regions (9.77% of pixels), stationary artwork
mean RGB channel difference is 0.100 and 0.169% of pixels exceed 10 levels.
Thus the large prior browser mismatch is not primarily misregistered baked
art at its original size. The residual must be investigated in resolution
resampling, pixel alignment, live region rendering and true same-motion
comparisons; the offline audit cannot independently attribute it or validate
the browser path.

## Next animation migration: ordered effect authoring (unreleased)

The first two additional effects are prepared as explicit painter slots:
the original curved waterfall crest and original cat sleep marks. Both
reuse the authored motion functions rather than approximating the art.
The capture tool separates each moving source from the static interval
that previously contained it and splits that interval at its original
z-index / DOM order. Each plate and effect is consumed exactly once.
The game clips each effect to its authored source box, uses the same
presentation canvas, and adds its box to the frame damage list.

No new source images have been captured yet. The committed bake remains
unchanged and defaults to the old static crest/sleep pose. The new path
requires a fresh isolated capture and browser visual/replay validation.

    python tools/world_bake.py /path/to/recovery/dist --effects --out /tmp/world-effects
    python tools/world_static_fidelity.py --plates /tmp/world-effects
    python tools/stage_world.py /tmp/world-effects-stage --plates /tmp/world-effects
    python tools/world_replay.py /tmp/world-effects-stage

Capture rejects missing, duplicated, hidden, rotated or skewed effect
sources. The manifest records exact capture membership and source
registration. Unit tests check capture partitioning and exclusive slots;
the entry mock exercises both the old manifest and a synthetic migration
manifest. These are structural checks, not a browser proof of the new art.

## Pond migration preparation (not yet wired into world)

The native pond's prepared image already contains its fish and lily art.
`tools/bake_world_pond.py` exports these three source rectangles losslessly,
plus the open-water hit mask using the native bank's exact threshold. This
removes the need for any live canvas preparation or readback for the pond.
A shared geometry helper retains the original shoreline and rim clip.
The renderer-independent lab simulation preserves the original glide,
turn, stagger, bite and linger constants; tests check slow motion, a
successful feed and no return snap, both with synthetic and actual
source-mask inputs. The lab painter uses the original koi strip painter,
glints, rings, food paths and lily order on the supplied context.

    python tools/bake_world_pond.py /tmp/world-pond-assets
    WORLD_POND_MASK=/tmp/world-pond-assets/water-hit.bin node tests/world-pond-simulation.mjs
    node tests/world-pond-painter.mjs

This is preparation only. The captured static pond surface still contains
its old pose. Do not activate the new painter until a new capture excludes
the whole original pond-surface layer at its correct painter order,
preserves the bank, registers the hidden food-flight plane and matches
world-to-source hit positions. Compare the exported raw RGBA hit map to
the native decoded browser map, including alpha threshold boundaries,
before claiming interaction parity. The player hand/toss and frog/turtle
remain separate subsequent migrations. The old web runtime is untouched
except for the geometry helper refactor on the isolated development branch.

## Living pond integration candidate

The optional `--pond` capture splits the native pond-surface and hidden
food-flight layers from the bank and waterfall body, preserving painter
order. The world loads the browser-authored exact PNG crops and the
verified water mask only on the first visible boot, feeds from actual
pointer coordinates, and paints fish, glints, rings, lilies and food on
the existing presentation context. The previous and current flight
bounds are included in damage; the flight plane is not allocated or
painted at idle. The same simulation state is retained while hidden.
Only activate this mode from an independently captured, checked manifest.

`tools/world_pond_replay.py` checks real Chrome trusted feeding, consumption,
same simulated state and maximum RGB error versus full redraw across
two viewports. CI on performance/world-pond-integrated stages the exact
verified art artifact and immutable legacy reference. The player hand
toss and frog/turtle are not yet restored. This candidate is not public.

## Pond animals preparation

The frog and turtle use a shared game clock rather than individual animation
callbacks. Frog state locks on the first jump and stays underwater through
the visit; the original crouch/arc/splash painter is shared with the native
room. Turtle uses the original reversible velocity-carry interpolation and
authored pose function. Unit tests cover one-shot, reduced motion, retarget
continuity and original draw paths. They are not wired into a captured world
yet. Next capture must preserve the frog rock without the perched animal,
remove the original frog/flight/turtle surfaces, keep the original hit
rectangles, and insert the splash below foreground objects at its native
water depth. This requires a fresh isolated visual and trusted-click gate.

## Pond animal integration candidate

`--animals` adds native frog and turtle actor slots to the pond capture.
The original idle and completed poses are captured to lossless sprites
from the native authored canvases; the authoring checks exact decoded
RGBA round-trip, verifies the frog is gone but its stone remains, and
does not allocate those canvases in the game. The frog moves only once
through the original arc; impact switches it below foreground furniture
at the original water depth. Turtle uses the original continuous pose
between its static endpoints. Both retain the original hit rectangles,
one shared room clock, bounded damage and hidden state. The new browser
replay tests both actors using trusted clicks at two screen sizes,
reduced motion, frog one-shot, turtle retarget and full-versus-dirty
pixels. This is an isolated capture and is not deployed.

## Daily Dive overlay candidate

The new world uses the actual Daily Dive water artwork, links, original SVG
guide/arms, original dwell/recede controller and shared cursor heading. It
mounts a lightweight overlay on the same canonical stage coordinates; the
guide requests frames through the game's existing clock, not a second
RAF scheduler. Canvas avatar and menu guide hand off on open/close, with
a synchronous close repaint to prevent a cursor gap. The only DOM avatar
is constructed while the modal is open. No legacy renderer is mounted.
The stage includes the four original icons/font and resolves assets under
a nested repository path (e.g. /Site/test/). A separate CI proof uses the
exact verified pond build, activates only the UI, and tests trusted hover,
links, idle invitation, recede and handoff under that nested path. It also
checks original native UI regression tests. Not deployed.
