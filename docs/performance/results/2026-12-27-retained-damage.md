# Retained damage-region replay

Diagnostic two alternating cold/warm pairs, 8 completed visits, actual
Chromium 156 presented-frame timestamps on Linux software rendering at
1536×791 CSS / DPR 2.5. Baseline `6fa8f5d50a72`, candidate
`b476f2759f6a`. The fixture and results are not physical Windows
certification, nor the required five-pair release gate.

| Visit | Ready ms (base → candidate) | Moving FPS | Idle FPS | Idle p95 ms |
|---|---:|---:|---:|---:|
| 0 cold | 1290 → 849 | 58.95 → 56.02 | 54.53 → 54.92 | 37.24 → 40.66 |
| 0 warm | 1032 → 909 | 57.44 → 58.22 | 35.26 → 39.05 | 59.51 → 67.80 |
| 1 cold | 1405 → 892 | 55.42 → 54.91 | 51.87 → 53.73 | 38.43 → 35.72 |
| 1 warm | 787 → 896 | 57.33 → 55.62 | 31.27 → 37.67 | 72.12 → 72.23 |

All 8 visits passed trusted motion, pond, menu open/close and mug lift/return.
The real Canvas2D replay test passed through source, geometry, z-order and
visibility changes, 85 partial frames and 82 localized replay frames,
max mean pixel difference 0.00699/255, no missed draws.

Cold median readiness improved 1347.5→870.5 ms, and warm idle FPS improved
33.27→38.36. However movement FPS and frame tails remain mixed, and warm idle
p95 did not improve. The experiment does not establish that reduced damage
area solves the presentation bottleneck. Do not promote to live. Retain the
pixel-correct prototype for further investigation against the integrated
cross-device candidate if it can improve overall results without reducing
visual fidelity.
