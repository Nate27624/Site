# Windows Chrome release plan — target Friday January 1, 2027

One shared site: smooth Windows Chrome, preserving approved Mac appearance.
Target 60 FPS, responsive interaction and startup. No physical FPS claim from
software GL, no repeat profiling requested from Nate, no separate OS product.

## Evidence and gates

Original physical Windows: 1536×791 CSS at DPR 2.5 (3840×1978 physical),
Intel UHD accelerated ANGLE D3D11 WebGL2, 29 FPS idle and 22 moving,
300 ms startup hitch, kitchen presentation 5.8 s. The exact current verified
candidate is 8e39e39b5518e2ce8ed6828dbf813fd3d4e86b11 (runtime
9e637e1a0b70). Current homepage and previous pinned trial stay unchanged.
Its 68 unit checks, production smoke, 17 trusted interactions, four viewport
profiles, and native fallback succeeded; strict global GPU/native visual
gate is still open. Actual Windows remains unverified.

Use [the paired device gate](DEVICE_GATE.md) from an authorized physical
operator environment. Do not ask Nate to repeat the trace; normal-use
feedback of a genuinely ready preview is sufficient to drive iteration,
but is not a measured hardware certification. Agree visual and interaction
acceptance before promotion. Preserve existing art, animation timing,
depth, fullscreen, pointer response and native fallback.

| Date | Gate |
| --- | --- |
| Dec 27 | Finish and save exact combined candidate, correctness and startup evidence; plan short same-site test link. |
| Dec 28 | Earliest ordinary-use Windows feedback when available; review parallel Codex findings and use independently validated changes. |
| Dec 29 | Target observed bottleneck with paired workloads; hold regressions, no blanket animation throttling. |
| Dec 30 | Freeze candidate; run builds, unit and interaction tests, warm/cold matrix, viewport/touch, context loss, matched closeups. |
| Dec 31 | Final ordinary-use Windows and Mac acceptance, targeted fixes, rollback ready. |
| Jan 1 | Deliver verified candidate or identify exact remaining blockers. Promote only if authorized and evidence supports readiness. |

Continue recurring eight-hour engineering sprints until Nate tells us to stop.
Do not interpret a deadline as blanket authorization to overwrite production.
Performance takes precedence over new features; timing regressions are held
even when a patch reduces logical GPU work.

Codex workstreams: release engineering produced draft PR #27, paired trusted
inputs, present trace and renderer metrics. Portal/ivy optimization was held
after worse software whole-scene pacing despite reduced source work. Integrate
only reviewed independent tooling or experimentally verified improvements.
