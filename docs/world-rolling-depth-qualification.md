# Combined rolling avatar + native resting depth
Do not copy the old runtime from the depth artifact. Run 52766122565's
archive SHA-256 is 723a9608915485fc32de757b05b1ce3250e6b7c2b4783b6282dd5972fc8973dc.
The alpha input is 480,360 bytes (86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25),
25 groups. Its 78 common non-entry/non-map stage assets match d932
byte-for-byte, and its parsed world map matches exactly except the added
depthOcclusion key. Both accepted viewports had 10 target probes, no
recorded errors, 9 frozen controls, and 96 dirty/full samples. Native
source captures are common **resting** silhouettes, not equivalent
animated geometry. Ten animated sources were deliberately omitted,
11 were visibly partial. Native probe selection verified some native
mask/window at one selected coordinate, not target-ID native coverage;
the combined candidate must verify the actual target group and ink again.

Local output can be augmented using:

    python tools/world_attach_qualified_depth.py QUALIFIED.zip NEW_STAGE_ROOT COMBINED_STAGE_ROOT

The stage root includes stage/ and stage.sha256. All qualified bytes,
asset inventory, both map registrations and probe evidence are verified.
The output is a new local stage; existing entry JS and HTML are unchanged.
The CI staging command world_stage_wheel_depth.py additionally stamps the
final runtime and asset-set hashes into HTML after adding the exact alpha.
No Pages/live deployment is performed. The prior artifact's native probe
file is emitted outside stage/ as depth-native-probes.json.

Requirements before use:

    python tools/world_wheel_depth_gate.py QUALIFIED.zip COMBINED_STAGE_ROOT combined-visual.json --baseline-root ORIGINAL_STAGE_ROOT

This untimed real Chrome gate uses previously selected exact trusted
native axle points, no new search that could cherry-pick a passing pose.
It inspects actual backing pixels (untimed test-only readback), checks positive candidate masks, actual localized pixel changes,
positive body ink behind former object-only controls (not merely
mask-on/off difference), multipart scratch coverage and total cap, clear
sky and rear-observatory negative controls, plus **direct sparse/dirty
versus full/no-sparse/no-depth-composite-cache** replay. Land, launch,
normal rolling and hover are stepped on equal trusted input/timestamps.
The full comparison does not transit through an intermediate no-sparse
dirty image. The gate records failures, not a broad image-error waiver.
The local Chromium headless visual test uses REALM_CHROME_PATH if installed;
headed hosted timing remains independent.

The optional depth compositor now caches the finished scratch when
both exact source-mask geometry and exact avatar paint inputs are
unchanged (including atlas heading/blink, wheel frame, continuous heading,
extension/energy; point, projection and skip flags are part of the
existing mask key). A stationary masked rolling character no longer
reuploads the mask / repaints wheels every frame. The tiny final draw
still occurs, and pose changes / tab park / reset invalidate. The
diagnostic no-depth-composite-cache option provides independent visual
control. No extra canvas readback was added.

Actual local software raster test with the captured alpha input and
the exact compact WebP: all 13 rolling overlap examples retained
body/wheel ink, 7,651 attenuated sprite pixels, max alpha discrepancy
1.32 levels vs calculated mask×sprite×whole-alpha, zero mask residue
outside avatar ink. Napi has a transformed source-in drawImage issue
for the pre-existing hover-only path: identity local-coordinate source-in
retains 1,143 sprite pixels while the equivalent transform produced 0.
The prior Chromium path had passed localized probes. Do not interpret
the Napi backend discrepancy as a physical Windows or Chrome result;
the actual combined Chrome body-ink gate above is mandatory.

## Timed native-depth diagnostic
The original standard ten-tab workload stays mandatory and unchanged.
The supplemental diagnostic is explicitly labeled; its report cannot be
accepted by the standard presented gate. For each supported diagnostic
viewport 1536,791,2.5 and 709,775,2, on the **same headed host and same
served exact combined stage**, set the following environment variables
in the platform-appropriate shell:

    REALM_DEPTH_PROBES=COMBINED_STAGE_ROOT/depth-native-probes.json
    REALM_VIEWPORT=1536,791,2.5
    REALM_TEN_TAB_PROFILE=long-warm
    REALM_PRESENTATION_TRACE=1

Use real Chrome path from the existing gate. Serve COMBINED_STAGE_ROOT/stage
on localhost:PORT, and run sequential A/B/B/A, A depth enabled and B
disabled, in the same machine job:

    node tools/world_ten_tabs.mjs 'http://127.0.0.1:PORT/test/?depth-probe-profile' A1.json
    node tools/world_ten_tabs.mjs 'http://127.0.0.1:PORT/test/?depth-probe-profile&no-extra-depth' B1.json
    node tools/world_ten_tabs.mjs 'http://127.0.0.1:PORT/test/?depth-probe-profile&no-extra-depth' B2.json
    node tools/world_ten_tabs.mjs 'http://127.0.0.1:PORT/test/?depth-probe-profile' A2.json

Each uses the same qualified probe file hash, exact served JS/map/alpha
hashes, viewport, browser/host signature, real 60s warm motion/idle,
one active and nine loaded parked worlds, native trusted pointer movement
and normal RAF, no manual frames/screenshots/readbacks during timing.
Idle starts at the known rolling/alpha lab-bench center with a 1s
settle before the marked period; movement visits all 10 native centers
with ±30 world-pixel sweeps including rear-observatory and clear sky.
Only a tiny per-frame diagnostic counter records actual mask use,
rolling multipart mask use, and frames. If a menu or pointer route
prevents enough actual masked frames, the diagnostic fails rather than
claiming the expensive path exercised. The original strict workload and
presentation/latency gates still apply. Run for each JSON pair:

    python tools/world_presented_gate.py A1.json A1-gate.json --profile long-warm --workload native-depth-probe-sweep
    # repeat for B1, B2, A2
    python tools/world_depth_probe_abba.py A1-gate.json B1-gate.json B2-gate.json A2-gate.json abba.json

ABBA requires all absolute gates pass, same exact workload/host/stage,
and both warm idle/move on-average FPS >= 95% of off and p95 frame
time no more than 2ms higher. Treat this as hosted headed presentation
and mask-caching evidence, not physical scanout, exact validated
animated silhouette parity or verified 60 FPS on Nate's laptop.
