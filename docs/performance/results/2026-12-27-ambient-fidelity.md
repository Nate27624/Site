# Ambient animation continuity is a release requirement

On recovered Chromium 156, the exact current candidate 6fa8f5d50a72 and persistent graph fdb9c06dc7cd both passed idle/resume checks. But in each cold and warm trial, during two four-second intervals of continuous trusted pointer travel, the blossom tree, desk monitor, pond surface, TV and windmill had identical source and corresponding presented-world hashes between the moving samples. The native CSS waterfall continued moving. The room art is intentionally held by the previous performance policy; its high pointer FPS is therefore not evidence that the whole scene is smoothly animated.

This isolated prototype keeps the room, blossom and monitor clocks advancing and imposes staggered ambient deadlines (150–500 ms room minimum spacing during held input, 180/200 ms blossom/monitor minimum spacing) instead of an indefinite mouse-motion freeze. Actual active interactions retain priority. It does not yet change the kitchen's two ambient handlers; those remain a separate unresolved continuity issue because their source changes also require verified artwork provenance. The test inspects both authored and presented art, and the native cascade clocks, without conflating readback overhead with measured frame timing.

Require the diagnostic to pass on actual staged output before comparing frame-time impact. A minimum deadline is a floor for progress, not a claim of 60 Hz ambient drawing or final visual acceptance; no release without adequate measured smoothness, visual fidelity, and physical device validation.

## Staged prototype result
Exact runtime `0f1f0afc007a` passed the separate required-moving diagnostic on Chromium 156 cold and warm. All five tracked source hashes and all five corresponding presented-world crops changed between the sustained-input samples; both native cascade clocks advanced, no page errors or scene fallback. The same observations on prior baseline and persistent graph were all unchanged while moving. This establishes observed ambient progress, not smoothness, cadence certification, or an FPS gain. The separate paired presentation study is still required.

## Two matched presentation pairs (same recovered Chromium 156 environment)

Both exact /try/ artifacts, baseline `6fa8f5d50a72` and prototype `0f1f0afc007a`, completed all eight runs with all six trusted interaction checks passing. Separate diagnostic confirms five ambient source and presentation crops progressed during movement rather than freezing.

| Build | Cache | Ready ms | Moving FPS | Moving p95 ms | Idle FPS | Worst idle ms |
|---|---|---:|---:|---:|---:|---:|
| baseline | cold | 1073.10 | 58.43 | 18.75 | 54.27 | 87.26 |
| baseline | warm | 797.65 | 58.45 | 18.89 | 34.99 | 116.76 |
| candidate | cold | 1030.80 | 57.06 | 23.36 | 54.39 | 149.96 |
| candidate | warm | 888.85 | 58.55 | 22.73 | 41.27 | 140.69 |

The prototype restores visible ambient progress with nearly the same median moving FPS (warm 58.45→58.55, cold 58.43→57.06), but moving p95 grows from ~19 to ~23 ms and worst tails remain too high. Warm idle median improves 34.99→41.28 FPS, still fails the 55 FPS minimum. Both variants fail strict acceptance; the fidelity restoration is worth retaining for the combined candidate, not a release or hardware speed guarantee. Kitchen continuity remains pending.
