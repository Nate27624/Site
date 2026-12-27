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
