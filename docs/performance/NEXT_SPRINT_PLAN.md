# Eight-hour PersonalRealm performance sprint

Current evidence and progress: [SPRINT5_EVIDENCE.md](SPRINT5_EVIDENCE.md). This plan records the starting baseline and gates; completed experiments supersede its initial hypotheses.

## Starting point and release gate

Continue from the clean retained candidate, exact staged revision
`33479cd5074f`, with the original native-quality public homepage and
the previously shared Windows test left unchanged. The current physical
Windows report is 1536×791 CSS, DPR 2.5 (3840×1978 physical), accelerated
Intel WebGL2, ~29 FPS idle / ~22 FPS moving and a ~300 ms startup hitch.
No new physical-device frame-rate result exists. The user does not want
another manual profiling exercise; use the existing report and ask only
for a simple review of a genuinely ready preview.

Goal: sustained smooth 60 FPS operation on Windows Chrome without
regressing the approved Mac look, startup, pointer, source depth or
continuous ambient motion. One shared scene and renderer, not separate
platform-specific builds. Keep the validated 2.5M backing pixel budget
unless a different setting is proved worthwhile and visually acceptable.

## Timeboxes and deliverables

| Elapsed | Work and measurable exit criterion |
| --- | --- |
| 0:00–0:45 | Reproduce exact clean baseline against the already shared sharp GPU trial, record cold/warm startup and paired workload metrics. Distinguish actual world submissions, main callbacks, command completion, and actual physical-device presentation. |
| 0:45–2:30 | Break down first-time pond, height-dependent waterfall sheet, image decode and GPU priming costs. Target the identified synchronous waterfall-ribbon PNG readback/encoding (571 ms in one source lab trace; async submit still 281 ms) and user-reported startup hitch. Precompute the original deterministic tiles; do not merely shift the same encoding work. Test bounded preparation or exact cached artwork, not artificial animation suppression; compare cold/warm longest frame gap and time to first usable input. |
| 2:30–4:30 | Prioritize remaining large transferred surfaces from the actual source inventory: pond, sky citadel, floor dial, portal, monitor/table light. Migrate original static art to retained textures/geometry and publish only genuine moving portions. Each migration needs close-up same-pose pixels, unchanged motion law, and a measured source-transfer reduction. Compare actual full, merged and multi-region texture commands to see whether fewer bytes also mean less driver/compositor latency. |
| 4:30–6:00 | Consolidate startup and frame ownership where evidence shows a bottleneck. Favor one ordered atlas draw, explicit dirty events and direct scene geometry over extra presentation targets or repeated DOM geometry. Keep rejected GPU fence, worker-transfer, scissor/stencil and preserved-buffer experiments archived unless new controlled evidence changes the decision. |
| 6:00–7:15 | Exact staged release smoke, units, all 17 trusted interaction checks, portrait/desktop/ultrawide/Windows-shaped coverage and native context-loss restoration. Compare original native and selected GPU on same scene pose, inspect sensitive art details up close. Repeat matched workload windows rather than trusting one short average. |
| 7:15–8:00 | Document accepted and rejected changes; update the clean candidate only with verified gains. Report evidence and explicit remaining device uncertainty. Do not publish the homepage or replace the pinned user trial without authorization. |

## Performance and visual criteria

- The physical-device goal is a consistent 16.7 ms frame interval,
  including motion and interactions, and a responsive first launch.
  Hosted software GL is a diagnostic, not a substitute for certification.
- A claimed throughput win should be repeatable across alternating
  matching trials, not a single result. Report frame-gap tails, input
  delay and texture/fill work as separate measurements.
- The current clean candidate retains original textures and animation
  timing, but the conservative full-image native fidelity gate remains
  open. Do not hide this or substitute a blurrier/low-cadence renderer.
- Verify native fallback restores all sources and interaction state.
  Keep the public Windows link and native homepage stable until a new
  preview is actually appropriate to review.

Detailed previous evidence:
[Selected renderer](SELECTED_RENDERER.md) and
[research history](RETAINED_GPU_ARCHITECTURE.md).
