# Private renderer qualification: fail-closed validation

Parent: cumulative comparison `7fb72d7c41cfe9fc3e17027d91f90d0bce106abd` (exact sparse runtime `c533824e2455efe73b22a85bc66a395d092281fa`).
The qualification-evidence commit `ddd43951a31882eee41c4e62aaaabca7d713c754` is a separate documentation branch and is **not** the runtime parent. Runtime files are unchanged. The Mac and viewport workflow files were imported from their exact sibling heads `b600f62bb571768d68b2c0db5f0fe3b8d1bf9632` and `d2e50a6656fc8b967db43f2cb77447425c647187`.

## What changed

* A paired experimental baseline is allowed to miss absolute pacing thresholds, but must have complete and comparable evidence. Each candidate in each cohort must pass all strict presentation gates. Unchanged median FPS cannot rescue a failed individual p95/p99 or worst-gap/input gate. Workflows collect all trials and fail via an unconditional gate command; `if: always()` retains raw diagnostic files even on failure. Candidate-only viewport reports use the same gate.
* A fixed 300-slot 60 Hz mouse workload is scheduled over five seconds. At most one CDP request is in flight, elapsed slots are skipped rather than queued or burst-sent. Every result records scheduled, sent, skipped and trusted received counts; fewer than 240 received invalidates the trial; compared workloads may not differ by over ten percentage points. This is not a hardware-input latency test.
* The trace parser preserves internal and phase-edge gaps separately, rejects ambiguous duplicate or foreign-thread phase marks, and uses explicit matching layer identities if present. Same-process presentation events without layer identities remain process-scoped proxies. The dispatch-to-next-presentation proxy explicitly does not establish actual input-to-visible-paint or physical screen FPS.
* Public-route comparison checks that both readiness and final mode match the requested renderer (test active, static native-static, world direct-world/no old stage/one visible canvas). Unexpected native-fallback is still recorded diagnostically, but cannot count as an equivalent healthy comparison. Prior Windows route run `52547126315` observed `native-fallback` for /test, so do not reuse it as proof of the intended active mode. If the owner intentionally wants a fallback-mode baseline, define it as a separate explicit cohort.
* Startup diagnostics alternate five paired fresh-process runs and five reused-context runs per renderer, report per-policy medians and sample counts separately, save partial observations if interrupted, and name the pointer measurement "firstInputStateResponseMs". A reused context does not prove that responses hit HTTP cache. Startup is headless diagnostic script readiness, not visually presented pointer response.

## Validation locally

Run:
```
python tools/run_tests.py --group unit --match test_world_release_gate.py --match world-motion-schedule.mjs --match test_renderer_acceptance_metrics.py --match test_renderer_touch_gate.py
```

Synthetic tests exercise the actual CLI and candidate cohort gate: good FPS but a freeze, false strict candidate, missing evidence, insufficient/mismatched received input, foreign layer, duplicate/foreign renderer marks, phase-edge freezes, fallback and old stage retention. All world workflow YAML parsed and workflow persistence guards checked. The Chrome executable is absent in this attached cloud environment; no hosted/browser live qualification or physical Windows performance is asserted for this revision.

## Remaining release prerequisites

Repeat exact-stage Mac/Windows/Linux browser qualification with the new harness; existing raw artifacts lack the fixed-slot workload field and do not retroactively satisfy it. Add and calibrate a per-target surface identity or visual acknowledgment to connect the precise active surface and pointer pixels to actual presented frames; do not infer it from callback counts or the process-level scheduling proxy. Add a confirmed HTTP cache-hit check and visible pointer paint startup test. Validate physical Windows with ordinary use, not another mandatory external profiling session. The existing live and stable bookmark must remain untouched until separately approved.
