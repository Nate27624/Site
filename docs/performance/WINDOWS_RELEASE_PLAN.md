# Windows Chrome release plan — target Friday January 1, 2027

One shared site: smooth Windows Chrome, preserving approved Mac appearance.
Target 60 FPS, responsive interaction and startup. No physical FPS claim from
software GL, no repeat profiling requested from Nate, no separate OS product.

## Evidence and gates

Original physical Windows: 1536×791 CSS at DPR 2.5 (3840×1978 physical),
Intel UHD accelerated ANGLE D3D11 WebGL2, 29 FPS idle and 22 moving,
300 ms startup hitch, kitchen presentation 5.8 s. The clean rotation-corrected candidate is
22667edadc5f7e03e6e6933168d09577210bb047 (runtime f16ed062daf1).
It has 70 passing unit checks. An isolated CPU-backed prepared-cutout
candidate 92d107cd037996d956d6fdfe40810647f97ad737 (runtime 383e47980e0d)
increases that to 71 and eliminates seven targeted compact-scene source
readbacks; exact prepared native tiles and original native fallback survive.
On both candidates, staged production smoke, 17 trusted interactions,
four viewport profiles and actual context-loss/native fallback succeeded.
Clean→CPU cutouts in matched software-GL cold tests reduced the scene
first-paint median from 7.02 s to 4.50 s and retained GPU activation from
10.57 s to 8.65 s. Steady moving pacing versus the clean candidate remained
mixed, and strict global GPU/native visual qualification remains open.
Current homepage and previous pinned trial stay unchanged. Physical
Windows remains unverified. Compared with the exact previously shared GPU trial
(runtime 57afa6454963), the CPU candidate improves moving world draws in all
three counterbalanced hosted visits, median 3.98→5.65/s, input p95
1032→668 ms, startup activation 17.41→9.46 s and source uploads
671,838→238,499 pixels/draw. These are encouraging software-GL deltas,
not physical Windows FPS. A separate fixed-count replay delivered all
120 original coalesced pointer inputs per arm, across three matched
pairs; median original-event input p95 dropped 659 to 464 ms (-30%),
latest dispatch 74 to 46 ms, callback p95 750 to 517 ms, and world
draws 25 to 30. Each pair improved original-event and callback p95.
This independently supports the same candidate. The exact current
branch tip a4e9433d747cce4d0f20317fe9854757708f05e4 retains runtime
383e47980e0d. Windows CI run 52078959958 verified the exact builds and the CPU
candidate on hosted Windows Chrome. Three matching software-GL visits
improved moving throughput 1.53→2.15/s, activation 50.96→26.70 s
and source uploads/draw 1,027,821→409,258. The equal-count source-event p95 was 992→488 ms with all inputs
accounted for, but host producer drift was materially unequal; this is
not isolated renderer latency proof. The CPU nested production/native fallback
and forced WebGL2 route passed. The held table experiment timed
out on its second ordinary run and regressed fixed-count tails,
so overall diagnostic status is failure; CPU comparisons completed.
These are not physical-laptop FPS measurements.
A fixed early-input replay on the hosted Linux proxy improved first
visible player cold 1.83→0.32 s and warm 0.44→0.13 s, but boot
source-event p95 worsened (cold 1.47→2.77 s, warm 0.57→1.41 s).
Do not claim smooth initial loading until these intermittent blocks
are addressed. The new Windows early-input run is separate from the
completed steady-state measurement; prioritize source initialization
and nonblocking shader setup, and retain native-safe fallback.
Windows early-input retry 52082947049 produced three valid matched
pairs (all four CPU arms activated; one prior cold arm had explicit
localhost asset refusals and is excluded). Valid cold pair activation
89.4→36.9 s, first player 2.64→1.30 s; both valid warm pairs improve,
median activation 55.7→31.1 s, first player .576→.252 s, original
input p95 .941→.884 s. Cold still suffers multi-second frame gaps.
Prefer an isolated ordinary-use test of
this candidate rather than publishing an unmeasured default.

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
after worse software whole-scene pacing despite reduced source work. Subsequent
portal-native/GPU/hybrid and shared-sheet Codex diagnostics are likewise held
for tail pacing, memory or pixel correctness; all three Codex tasks completed. Integrate
only reviewed independent tooling or experimentally verified improvements.

### Candidate decision update (December 27, 04:54 ET)

The isolated upload-state alternative 6afdd99e1bee has passed hosted Windows 73/73 unit programs, 17 interactions, four viewport/native restorations and paired Windows/compact visual margins (run 52089782262). The 15% command reduction does not establish an unequivocal throughput improvement. The initial-fence lab ddee8f8b86ee passed startup fallback and restoration but has mixed cold input latency; hold. The physical Windows device is not currently connected. Keep 383e47980e0d as the preferred ordinary-use candidate.

Before any authorized preview publication, compare the exact preview workflow to main's pinned 7b37c0b630e52344640b35e3fa25b9714b33724f. The actual existing publisher is `.github/workflows/publish-beta-preview.yml`, not the ordinary Pages workflow. The proposal at `experiments/ordinary-use-cpu-preview-proposal.patch` is generated against that exact base. It adds `/next/` and the short `/test/` opt-in route, leaving the root, native beta, and current GPU test untouched; validates the pinned main JavaScript and CSS hashes and runs both production-safe fallback and forced GL nested smoke. It is deliberately **not applied**, not a deployment. Recheck the live build fingerprints before sharing an authorized preview link.

Next priority is physical normal-use feedback of this exact candidate, using the existing input report as baseline rather than asking for another profile. A compact ordinary check should cover startup, pointer movement, room motion, Daily Dive, then Mac visual fluidity. If Windows still feels slow, narrow the cause using the existing metrics and selected runtime's native-vs-retained differential; do not expose additional variants merely to meet a date. The software GL results identify useful candidates and reject regressions but cannot authorize a hardware performance claim.

**Packaging proved without publication.** Read-only GitHub Actions [dry run 52092172021](https://github.com/Nate27624/Site/actions/runs/52092172021), job 161073276887, checked exact four pinned builds, executed the original and proposed staging programs separately and compared every file by SHA256. All 1,032 existing files remained identical; 377 additions were confined to the new explicit `test/` and `next/` paths, no removal, no unexpected path. The existing native beta and GPU trial smoke tests passed; the new short route booted with safe native fallback, and the forced actual GL fixture passed. This is isolated packaging correctness on the deployment OS, not hardware speed proof. No Pages upload or deployment action was supplied. The exact publication patch remains unapplied and requires authorization.

### December 27 follow-up: release gates remain strict

The monitor source-copy patch passes exact native source and restoration tests but does not reliably improve throughput. Hold it. The new actual hosted Windows calibrated replay accepts only two of six pairs under the independent producer timing gate; no conclusive isolated input-latency improvement. The exact preferred CPU retained route still fails strict raw frozen native fidelity at both the reported Windows size and compact desktop size (1.378/1.569 mean channel delta; 3.575%/4.367% >10). Localized comparisons show softness in foliage and monitor details, not gross scene relocation. Preserve native fallback, keep production and the existing pinned preview unchanged, and target the measured raster/registration issue without compromising frame pacing. Do not claim the target is achieved based on software GL. The only selected normal-use candidate remains 383e47980e0d; any isolated preview should be explicitly authorized, with the known visual caveat.

A separately scheduled read-only hosted Chrome check (run 52095712854) compares the regular production-safe fallback routes without lab flags in three counterbalanced cold/warm rounds. Its callback and readiness results should be reported separately from forced GL, since the actual laptop may reject accelerated setup. No mixed-backend comparison or hardware FPS inference.
