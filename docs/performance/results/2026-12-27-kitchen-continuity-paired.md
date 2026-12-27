# Kitchen animation continuity and actual presentation

Exact staged `c1afcccead43` compared with integration `ff01d6c0c9ad`,
two alternating cold/warm pairs, 8 visits completed, Linux software
Chromium 156 at 1536×791 CSS/DPR2.5.

Both cold and warm sustained-motion tests verified source and presented
changes for seven essential visuals: tree, monitor, pond, TV, windmill,
kitchen ivy and simmer. The timing-only art provenance check preserves
the same original binary artwork. Kitchen now progresses at a bounded
cadence during sustained movement, rather than stopping and releasing
all pending paint work when movement ends.

| Build / cache | Ready ms | Move FPS | Idle FPS | Idle p95 ms | Idle worst observed ms | Overlap FPS |
|---|---:|---:|---:|---:|---:|---:|
| baseline cold | 1216.05 | 56.17 | 54.84 | 35.83 | 152.26 | 53.86 |
| baseline warm | 1147.20 | 57.67 | 38.57 | 63.39 | 105.78 | 53.75 |
| candidate cold | 1152.60 | 56.77 | 56.58 | 31.13 | 157.68 | 49.41 |
| candidate warm | 1135.75 | 56.58 | 56.38 | 26.95 | 149.19 | 55.03 |

All eight visits passed trusted interactions. Warm idle improved 38.57→56.38
presented FPS and p95 63.39→26.95ms, while preserving more animation
continuity. Startup/readiness approximately matched. Cold overlap and
some worst frame gaps remain outside the strict gate; don't release.
The change is a strong candidate for combined cross-device verification,
not a physical Windows performance claim.
