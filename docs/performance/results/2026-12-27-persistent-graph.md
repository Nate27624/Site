# Persistent scene graph: experimental checkpoint

This is a reconstruction of the staged runtime `fdb9c06dc7cd` after a cloud workspace restart. The rebuilt revision matches the previous tested JS/CSS revision. The candidate remains isolated from the live homepage and the previous performance branch.

The earlier staged browser evidence established:
- Source add/move/remove rendered actual pixels; one graph preparation across four viewport resizes (768×1024, 390×844, 1600×750, 1536×791); zero native fallbacks.
- Three cold/warm pairs (six visits) on a 768×1024 touch viewport DPR 2: one graph preparation, no fallback, pond feeding and Daily Dive interactions passed.
- The old exact build failed waterfall resize because it returned to native fallback. The persistent graph passed that test.
- Corrected exact-build greenhouse, pond feeding, and waterfall tests all passed. The initial suite passed nine of eleven; the remaining two were test-only clock/debug assumptions corrected separately.

The in-flight two-pair presentation comparison was interrupted by the workstation restart; its raw results are unavailable, so no performance gain is claimed for the persistent graph. The earlier 20-run acceptance failed and remains the authoritative performance baseline. Do not publish until a fresh comparison and the full exact release suite pass.

## Recovered contemporaneous two-pair comparison

December 27, 00:25 UTC: fresh Chromium 156.0.8078.159 on the recovered Linux cloud computer; both exact artifacts tested using the shared /try/ route. Two cold/warm pairs per build, no aborts; this is an exploratory comparison (not the required five-pair gate or a physical Windows test). All six interaction checks passed in all eight runs, active compositor, no fallback.

| Build | Cache | Ready ms (median) | Move FPS (median) | Idle FPS (median) | Idle worst ms (max) |
|---|---|---:|---:|---:|---:|
| baseline | cold | 910.80 | 58.05 | 52.89 | 106.27 |
| baseline | warm | 824.90 | 59.05 | 36.48 | 110.44 |
| candidate | cold | 1112.15 | 57.93 | 55.41 | 118.44 |
| candidate | warm | 1042.55 | 58.32 | 23.58 | 218.83 |

Warm idle regressed: baseline trials 33.91/39.06 FPS vs persistent 28.05/19.10; warm idle median inclusive Commit time increased from 2835.81 to 3125.76 ms per five-second phase. Cold idle improved slightly but startup readiness regressed and long-tail acceptance still fails. Movement remained close. **Do not promote this runtime as a speed improvement.** Preserve the verified lifecycle fix on the isolated branch and investigate atomic/deadline publication and viewport-bounded backing independently.

Raw test revisions: baseline `6fa8f5d50a72` and persistent `fdb9c06dc7cd`. Both have the same CSS hash; JS hashes respectively `00058222f7552e2ca99c7a8b1ca38f5c778459827f7a597957b533c21fc12772` and `cb0fb828108813b7a01da71ad14c16e9d1f45c5bfadca24babd6e522b32f7f35`. This newer browser environment is not numerically comparable to the older Chromium 152 run.
