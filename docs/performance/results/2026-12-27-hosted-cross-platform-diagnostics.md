# Hosted cross-platform diagnostics

These runs use hosted Windows/Linux/macOS environments, not the user's
physical Intel laptop. Do not describe correctness or synthetic/hosted
frame timings as physical-device certification.

## Windows build and Chrome

The first staged browser matrix exposed a Windows checkout byte-integrity
failure. Preserving committed LF and explicit binary formats fixed it
without weakening provenance; the same `ff01d6c0c9ad` runtime passed all
14 Windows Chromium, 14 Linux Chromium and 14 Linux Firefox viewport/cache
checks in [run 52035031705](https://github.com/Nate27624/Site/actions/runs/52035031705).

In the first [hosted Windows Chrome five-pair attempt](https://github.com/Nate27624/Site/actions/runs/52035318716),
all five baseline trials aborted before navigation because Git Bash
converted the explicit `/try/` route argument to a filesystem path.
All ten candidate visits ran and passed six interaction checks.
Moving presentation ranged 59.23–60.03 FPS, cold readiness 1.376–1.504s,
warm readiness 1.028–1.454s. Startup frame tails failed and two warm
idle visits were 23.12 and 25.13 FPS. These are absolute candidate
observations only: the baseline was missing, so no comparison is valid.
The route default and shell argument handling were corrected, and
[run 52036367473](https://github.com/Nate27624/Site/actions/runs/52036367473)
repeats the full pinned baseline/candidate test with actual CPU/GPU
metadata and per-phase trace metrics logged.

## WebKit startup diagnosis

The same initial shared-world route failed WebKit startup after seven
draws (max synchronous render 3,489ms, no request/page errors).
[Diagnostic 52035473523](https://github.com/Nate27624/Site/actions/runs/52035473523)
wrapped only world-target drawImage calls; instrumentation changes
timing and is not a frame benchmark. Largest unfiltered canvas copies:
kitchen foundation 1,534ms, pond surface 1,160ms, desk chair 1,048ms,
monitor 546ms. Filtered walnut-island was 188ms, so color filters alone
cannot explain the stalls.

[Backing-policy experiment 52035923039](https://github.com/Nate27624/Site/actions/runs/52035923039):
explicit CPU backing of all authoring and destination contexts passed cold
and warm laptop startup/interaction checks; scene-only context hint still
timed out (max synchronous render 2,239ms).
[Expanded CPU policy run 52036469966](https://github.com/Nate27624/Site/actions/runs/52036469966)
passed six cold/warm laptop/ultrawide visits. The real WebKit copy microprobe
measured 375×223 unhinted first copy 628ms vs CPU 1ms, later 4ms vs 0–1ms.
At portrait tablet, actual renderer was active, max render 20ms, feeding
worked, but orientation resize exposed stale CSS world bounds: landscape
viewport 1024×768 while target still retained 768×1024 dimensions. This
is a geometry bug, not a rendering fallback or permission issue.

The shared presentation now tracks actual viewport dimensions on its
scene clock and observes stage/visual viewport changes rather than
depending on one platform resize event. The new test intentionally
suppresses window resize delivery; it waits at most three seconds for
the exact full viewport bounds, then verifies the same interaction and
fallback checks. The revised runtime is being tested in
[WebKit CPU matrix 52036896413](https://github.com/Nate27624/Site/actions/runs/52036896413)
and [standard browser matrix 52036896400](https://github.com/Nate27624/Site/actions/runs/52036896400).

CPU backing is still an explicit diagnostic option, not an OS-specific
site or a global default. [Same-build Windows Chrome A/B 52036470050](https://github.com/Nate27624/Site/actions/runs/52036470050)
tests whether the option improves or regresses the primary device class.
Use measured startup/copy and presentation behavior before choosing a
general policy; simply forcing CPU for all browsers without evidence
would be premature. No deployment.

## Follow-up: responsive fix and Windows policy A/B

The orientation correction produced exact staged revision `a1c61af55c33`.
All 14 explicit-CPU WebKit viewport/cache visits passed despite deliberately
suppressing window resize event delivery (including portrait/landscape
round trips). The revised default Chromium route separately passed all 14
Linux and 14 Windows visits. A repeated WebKit copy probe confirmed first
375×223 unhinted copy 540ms vs CPU 1ms. Native WebKit default remains
unresolved unless backing is selected; macOS hosted jobs still queued.

The [same-build Windows Chrome policy A/B](https://github.com/Nate27624/Site/actions/runs/52036470050)
completed all eight visits on Windows Server 2025 / Chrome 159.0.8154.113,
Microsoft Basic Render Driver, software compositing and Canvas2D (not Intel
hardware). Both artifacts had the same `ff01d6c0c9ad` JS/CSS hashes.
All six checked interactions passed on every visit.

| Backing / cache | Median ready ms | Moving FPS | Idle FPS | Idle p95 ms |
|---|---:|---:|---:|---:|
| native cold | 1074.05 | 59.84 | 59.09 | 21.40 |
| native warm | 891.65 | 60.04 | 46.84 | 48.64 |
| CPU cold | 1090.45 | 60.00 | 47.06 | 47.13 |
| CPU warm | 901.30 | 60.02 | 47.14 | 47.26 |

The CPU option did not improve Windows warm idle and materially regressed
cold idle. The 375×223 unhinted copy diagnostic on this same Chrome was
0.6–0.8ms versus CPU 0.6–0.9ms; no WebKit-like transfer stall. Do not
force CPU globally. A separate adaptive preview experiment selects the
already tested CPU policy only for the observed incomplete context
attribute signature; all other browsers retain native backing. One
preview URL and one renderer, no separate OS products. This is an
experimental capability policy pending cross-browser and physical
performance verification, not a live change.
