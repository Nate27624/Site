# Native per-source color-filter cache

Exact candidate `80e34c7b8d01` versus `ff01d6c0c9ad`, two alternating
cold/warm pairs (8 completed) on Linux software Chromium 156 at report
viewport 1536×791 CSS / DPR 2.5. A short dependency-light unit run in
another checkout overlapped the start of the experiment; treat these
as diagnostics, not a formal isolated performance gate.

| Build / cache | Ready ms | Move FPS | Idle FPS | Idle p95 ms | Idle worst observed ms | Overlap FPS |
|---|---:|---:|---:|---:|---:|---:|
| baseline cold | 1159.45 | 56.92 | 55.67 | 34.66 | 137.46 | 56.09 |
| baseline warm | 1188.40 | 57.80 | 35.62 | 72.06 | 136.45 | 56.73 |
| candidate cold | 1174.45 | 55.33 | 55.03 | 31.10 | 182.61 | 55.86 |
| candidate warm | 802.35 | 56.20 | 57.39 | 26.62 | 133.91 | 54.34 |

Warm idle and readiness improve substantially with the native filter
cache, similar to the earlier matrix approximation, while preserving
browser-specific filter color behavior. All six trusted interaction
checks passed per completed visit. Worst gaps and some movement/overlap
results remain outside the required gate.

Actual 112-frame opaque/alpha replay comparisons passed in Chromium
(local and hosted, max mean .22065/255) and WebKit (.03092/255) in
[run 52036628373](https://github.com/Nate27624/Site/actions/runs/52036628373).
The same hosted Chromium runtime passed all 14 viewport/cache visits.
WebKit CPU route passed six desktop visits; the known orientation issue
remained in this branch, resolved separately in the integrated
candidate. Native grading (rather than matrix) is retained in the
combined candidate for complete staged/hosted verification. No live
release or physical Windows claim.
