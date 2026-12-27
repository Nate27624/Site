# Immutable static-run snapshots: diagnostic, not a release

Compared exact staged shared-renderer baseline `6fa8f5d50a72` to
`9afdb06432d8` (immutable retained runs) on headless Chromium 156 on
Linux, 1536×791 CSS pixels, DPR 2.5. This is not physical Windows.
The environment stopped before the last baseline warm visit; 7 of 8
planned visits returned. One full alternating pair and a second partial
pair are available. No missing result has been imputed.

| Visit | Ready ms (base → candidate) | Moving FPS | Idle FPS |
|---|---:|---:|---:|
| 0 cold | 1045 → 1666 | 58.05 → 55.48 | 50.09 → 50.65 |
| 0 warm | 822 → 987 | 57.43 → 56.66 | 31.87 → 30.21 |
| 1 cold | 802 → 1325 | 56.53 → 55.10 | 52.04 → 52.13 |
| 1 warm | missing → 887 | missing → 58.43 | missing → 35.53 |

All seven completed visits passed motion, pond feed, menu open/close, and
mug lift/return. The 112-frame actual Canvas2D replay fixture passed;
76 localized frames, max mean pixel difference 0.01175/255, no missed draws.

The immutable snapshot experiment adds substantial cold startup cost in
both comparable visits without a clear sustained gain. Warm idle remains
far below target. Reject as a release optimization; retain on this
experiment branch as a negative result. Do not infer a physical-device pass.
