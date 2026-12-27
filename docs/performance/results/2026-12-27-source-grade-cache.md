# Per-source matrix grading diagnostic

Exact staged candidate `d291c9443444` compared with integration
`ff01d6c0c9ad`, two alternating cold/warm pairs, 8/8 completed. Linux
software Chromium 156, actual presentation events, 1536×791 CSS/DPR2.5.

| Build / cache | Ready ms | Move FPS | Idle FPS | Idle p95 ms | Idle worst observed ms | Overlap FPS |
|---|---:|---:|---:|---:|---:|---:|
| baseline cold | 1365.95 | 56.90 | 54.66 | 29.51 | 125.06 | 54.48 |
| baseline warm | 1270.00 | 55.40 | 40.06 | 55.66 | 137.63 | 56.78 |
| candidate cold | 858.80 | 55.77 | 57.30 | 27.68 | 163.50 | 57.62 |
| candidate warm | 710.70 | 56.40 | 56.55 | 26.38 | 155.65 | 53.56 |

Cold and warm readiness improved; especially promising warm idle 40.06→56.55
FPS and p95 55.66→26.38ms. All eight completed visits passed six interactions.
Worst gaps and overlap remain inconsistent; no strict gate pass.

Chromium's real 112-frame Canvas2D comparison against direct filter passed:
max mean .20138/255, max alpha-weighted difference 4.43, six grade cache
builds, 68 hits, zero refused, all cache pixels released. Hosted Chromium
also passed the corrected pixel fixture and all 14 staged device visits.
However the [corrected hosted WebKit run](https://github.com/Nate27624/Site/actions/runs/52036064399)
failed all 112 pixel comparisons (mean up to 2.273/255, max 34.45) and the
same progressive startup timeout. This matrix approach is **not a
cross-browser release**. The expensive WebKit draws are largely unfiltered
canvas copies; the separate explicit CPU context experiment addresses that
problem. A follow-up native-filter per-source cache preserves each browser's
own grade behavior and must pass the cross-engine pixel test before any
integration. No live promotion.
