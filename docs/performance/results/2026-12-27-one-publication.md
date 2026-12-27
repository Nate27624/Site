# One visible publication: measured rejection and diagnosis

Exact baseline `6fa8f5d50a72` versus candidate `68877a76aa19`; Chromium 156, local Linux software-rendered viewport 1536×791 DPR2.5; two alternating cold/warm pairs. All eight trials completed with all six interaction checks passing. The real replay fixture passed: 112 composed frames, mean maximum channel difference 0.01175/255, 76 localized frames; retained pixels within budget.

| Build | Cache | Ready ms | Moving FPS | Idle FPS | Worst idle ms | Idle inclusive Commit ms | Idle inclusive FunctionCall ms |
|---|---|---:|---:|---:|---:|---:|---:|
| baseline | cold | 792.40 | 59.27 | 55.09 | 121.36 | 1261.88 | 433.29 |
| baseline | warm | 857.80 | 58.64 | 38.98 | 164.44 | 2691.89 | 486.02 |
| candidate | cold | 1145.35 | 58.36 | 52.73 | 104.37 | 149.78 | 1767.37 |
| candidate | warm | 917.40 | 58.32 | 31.48 | 123.02 | 105.83 | 3426.36 |

**Reject as a speed optimization.** The detached world surface and one visible copy preserved pixels, but moved the underlying expensive deferred canvas work into synchronous FunctionCall time. Warm idle remained worse (38.99 → 31.48 FPS), even though inclusive browser Commit time fell from 2691.89 to 105.83 ms per five-second period. Inclusive FunctionCall grew from 486.02 to 3426.36 ms. These inclusive categories may overlap; do not sum them. Cold readiness also regressed.

This is valuable diagnosis: minimizing the number of visible-world publish commands alone does not eliminate the underlying canvas raster/source processing. Next tests target immutable retained pixels and actual content damage, not moving the same work to another trace category. No live deployment or physical-device claim.
