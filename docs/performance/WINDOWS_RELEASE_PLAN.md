# Windows Chrome release plan — target Friday January 1, 2027

One shared site: smooth Windows Chrome, preserving the approved Mac appearance.
Target 60 FPS, responsive interaction and startup. No physical FPS claim from
software rendering, no repeat profiling requested from Nate, no separate OS product.

## Current position (December 28)

The original physical Windows report measured 1536×791 CSS at DPR 2.5
(3840×1978 physical), Intel UHD accelerated ANGLE D3D11, 29 FPS idle and
22 moving, 300 ms startup hitch and kitchen presentation around 5.8 s.
The user reported that the existing `/Site/test/` preview (runtime
`e48ddd3732e8`) works great on their Mac, with minor zoom behavior.

The simpler native-static lead is runtime `54121962511c` (source
`1fa61042f7e633e966686c232573ce2995820d7d`). It passed 91 unit tests,
11/11 Mac and Windows interactions each, and direct paired fidelity checks.
Its fixed artwork uses five cached regions, 39 immutable shared atlas views
and 35 prepared kitchen images; moving artwork remains live.

The newer recovery candidate, runtime `66848c480d9c` (tested source
`465a3e0416a4e32a55339a77a1b290f27d6ffcc1`), adds bounded image transfer
and decode recovery while retaining the native artwork when assets fail.
[Exact evidence and limitations](NATIVE_STATIC_RECOVERY_CANDIDATE.md):
91 units, Windows full release 11/11, Mac/Windows direct fidelity 8/8 each,
4/4 combined network fault scenarios and 12/12 responsive browser scenarios.
The newest full Mac interaction job and its retry were canceled before
execution; the prior lead has complete dual-platform interaction results.

In 32 matched hosted Windows Chrome sessions, movement stayed near 45–48
FPS, not 60; high-density worst cold-start hitch improved by a paired
median 66 ms, while readiness was mixed. The hosted Microsoft Basic Render
Driver is not the physical Intel UHD laptop. The remaining measured
bottleneck is software compositing, not one waterfall animation. Reduction
in layer count alone is not sufficient evidence of improvement.

## Release and ordinary-use gates

The homepage and prior pinned routes stay unchanged. An isolated static
preview dry-run preserved all 1,409 previously assembled files byte for
byte and added 439 files only under `static/`; 20 existing public key
hashes matched. Publish only after Nate authorizes the isolated preview.
Verify exact staged runtime and old public hashes after Pages deployment;
do not infer approval from the sprint deadline.

Do not ask Nate to repeat the trace. A short normal-use test on the Windows
laptop is enough for directional feedback:

- Open the preview in Chrome at usual display settings and note whether
  startup freezes or artwork fills in slowly.
- Move the avatar quickly across the whole scene, then leave it idle.
  Is the world consistently smooth, or are there obvious skips?
- Try the Daily Dive menu and one ordinary interaction (chair, pond or cat).
  Compare input responsiveness, animation continuity and artwork sharpness
  with the current site. Report any visible issue in plain language.

No additional instrumentation is required from the user. If an authorized
physical operator environment becomes available, use [the native static device
gate](https://github.com/Nate27624/Site/blob/performance/native-device-readiness/docs/performance/NATIVE_DEVICE_GATE.md) for actual presentation and input measurements.
Ordinary feedback is not quantified hardware certification. Preserve
original art, animation timing, depth, fullscreen, pointer response and
native fallback. Zoom is a secondary regression check.

## Decision path

| Ordinary-use or measured finding | Next action |
| --- | --- |
| Smooth on Windows, sharp on Mac | Keep isolated candidate pinned; complete final regression and requested acceptance before promotion. |
| Windows startup alone stalls | Use existing cold/warm readiness evidence to isolate transfer, decode or first paint; retain lazy recovery and native fallback. |
| Windows movement still stutters | Compare presentation/input latency and compositor costs on an authorized physical operator device if available. Prioritize reducing composited pixel work, not merely reducing the number of canvases or animations. |
| Graininess, low animation cadence, clipping or interaction failure | Hold the candidate and preserve the Mac-approved route; correct specific visual/interaction regression before another test. |
| No physical feedback or permission yet | Keep the documented candidate and rollback-ready staging patch; avoid repeatedly running the same speculative optimization or assuming 60 FPS. |

| Date | Gate |
| --- | --- |
| Dec 27–28 | Completed: static lead, paired hosted tests, recovery, cross-engine coverage, isolated staging dry-run. Physical feedback pending. |
| Dec 29 | Earliest available authorized ordinary-use Windows test; target observed bottleneck with paired workloads. |
| Dec 30 | Freeze candidate where credible; run build/unit/interaction, cold/warm, viewport/touch, context loss and matched closeups for any material change. |
| Dec 31 | Final ordinary-use Windows and Mac acceptance when available; targeted fixes and rollback readiness. |
| Jan 1 | Deliver verified candidate or identify exact remaining blockers. Promote only if authorized and evidence supports readiness. |

Continue recurring eight-hour engineering sprints until Nate tells us to stop.
Do not interpret a deadline as permission to overwrite production. Performance
takes precedence over new features; hold timing or fidelity regressions even
when a patch reduces logical GPU work. Prior Codex release engineering provided
paired trusted inputs and presentation tracing; portal/ivy work was held after
worse whole-scene timing. Integrate only reviewed independent tooling or
experimentally verified improvements.
