# Unified continuity candidate: exact staged correctness

Runtime revision `5d946845d449`, combines continuous bounded kitchen
motion, native per-source grade cache (not the rejected approximate
matrix) and robust viewport geometry. No change to main/Pages.

[Hosted validation run 52037177471](https://github.com/Nate27624/Site/actions/runs/52037177471)
has verified the following against this same staged revision:

- Local dependency-light unit suite: **58/58**, module graph: 135
  modules and 294 local imports, no graph errors.
- Windows Chromium, Linux Chromium and Linux WebKit with explicit
  CPU backing: **14/14 viewport/cache visits each**, including tablet
  and phone aspect changes with window resize events suppressed.
- Actual 112-frame source-grade replay compared to same-engine direct
  filter: no missed draws, all cache release assertions passed.
  Chromium max mean .22065/255, WebKit .03092/255.
- Hosted Linux Chromium **11/11 exact staged interaction tests** pass.
- Actual cold and warm source/presented frame inspection verifies seven
  ambient animations continue during pointer motion (tree, monitor, pond,
  TV, windmill, kitchen ivy and simmer), all seven also change in idle
  and resume intervals; no page errors.

Native grade caching avoids repeating a browser color filter for every
world draw while preserving each engine's own filter semantics. Kitchen
timing avoids a stop/resume burst. Earlier independent paired studies
show warm idle improvement; the two-pair Windows Chrome diagnostic on
the combined candidate is in progress. These are correctness checks
and hosted measurements, not proof of the original physical Windows
laptop's frame rate or a strict performance-gate pass.

Firefox result pending; explicit CPU WebKit mode passed. A separate
feature-probed [adaptive preview branch](https://github.com/Nate27624/Site/tree/performance/adaptive-preview-backing)
tests a single preview link choosing CPU only for the measured partial
context attributes, leaving native backing on Chrome. Do not declare
cross-device release until verified on the same exact artifact.

## Actual hosted Windows presentation breakthrough

[Hosted Windows Chrome diagnostic run](https://github.com/Nate27624/Site/actions/runs/52037177471)
completed two matched cold/warm pairs (8/8), exact baseline `ff01d6c0c9ad`
and unified `5d946845d449` JS SHA-256
`6374ec23fc2dde1d0dd1198c216d3d6ee694dec74c197bee069c92780b055b72`.
Windows Server 2025, actual Chrome 159.0.8154.113, Microsoft Basic Render
Driver, software compositor, 1536×791 CSS/DPR2.5. All interactions
passed; no page or asset errors, no native fallbacks.

| Build/cache | Ready ms | Moving FPS | Idle FPS | Idle p95 ms | Idle worst ms | Moving worst ms | Overlap FPS |
|---|---:|---:|---:|---:|---:|---:|---:|
| baseline cold | 1196.00 | 60.02 | 47.05 | 42.30 | 85.84 | 25.14 | 56.85 |
| baseline warm | 981.35 | 59.97 | 37.69 | 57.94 | 86.38 | 24.28 | 59.22 |
| unified cold | 934.15 | 60.01 | 60.11 | 21.16 | 25.35 | 23.68 | 59.36 |
| unified warm | 778.55 | 60.04 | 59.94 | 21.68 | 24.96 | 24.21 | 59.69 |

Warm idle improved from ~38 to ~60 actual presented FPS, with idle
tail latencies dropping sharply. Movement remains ~60; startup and
overlap improved. Each candidate visit met all individual gate criteria
except moving p95 21.49–22.27ms (limit 20ms); there were only two pairs,
not the five required. The earlier pinned five-pair Windows study of
`6fa8f5d50a72`→`ff01d6c0c9ad` had warm idle 22.53→26.78 FPS,
so the latest combined candidate is a concrete measured improvement,
not merely a different OS or browser. See
[prior formal run](https://github.com/Nate27624/Site/actions/runs/52036367473).
Do not relax the gate to turn this into a passing result. Run the
new five-pair workflow against the exact unified bytes, and compare
trace-free callback behavior separately to understand measurement
overhead. No physical laptop verification or Pages deployment yet.

## Formal hosted confirmation and real-device disposition

[Five-pair Windows Chrome confirmation](https://github.com/Nate27624/Site/actions/runs/52038405817)
completed 20/20 visits, no abort, error, fallback or interaction failure.
Same software-hosted Windows/Chrome environment, exact baseline
`ff01d6c0c9ad` and unified `5d946845d449`.

| Build/cache | Ready ms | Move FPS | Move p95 ms | Idle FPS | Idle p95 ms | Idle worst ms | Overlap FPS |
|---|---:|---:|---:|---:|---:|---:|---:|
| baseline cold | 1222.8 | 59.64 | 23.20 | 57.54 | 29.61 | 104.31 | 57.51 |
| baseline warm | 1024.1 | 60.02 | 21.81 | 33.05 | 66.73 | 105.39 | 58.72 |
| unified cold | 935.0 | 60.04 | 21.52 | 59.96 | 21.18 | 28.02 | 58.40 |
| unified warm | 823.9 | 60.02 | 21.71 | 59.96 | 21.86 | 32.32 | 59.13 |

This reproduces the hosted improvement but the strict gate still fails.
Most importantly, the user's actual Mac in-app browser contradicted
the hosted result. The one-time public beta `b05b8949e14a` had grainy
art and animations perceived at ~1 FPS; its full shared target in the
actual 709×775 CSS/DPR2 view was only 573×626 pixels. Directly testing
the native detail route of the same code on that Mac produced visibly
sharper artwork and a settled 60 FPS callback overlay. The user confirmed
it looked much better. Actual quality overrides these controlled
measurements. The shared low-resolution default is rejected, not
released; the isolated beta was repaired to native quality.

See [actual-device quality plan](https://github.com/Nate27624/Site/blob/performance/sharp-native-preview/docs/performance/REAL_DEVICE_QUALITY_PLAN.md).
The regular homepage stayed on the existing runtime. Continue with
native-quality startup and rendering work; do not make another global
resolution downgrade or assume hosted 60 FPS certifies the physical PC.
