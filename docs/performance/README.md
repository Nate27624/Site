# Performance baseline and visual parity

[Final eight-hour sprint results](SPRINT_RESULTS.md) and [historical
validation record](SPRINT_VALIDATION.md).

Baseline: deployed v249, commit b294d75c0cb589d8d582451f84668310933d7167.
Comparison uses a staged production artifact, not a repository-wide web server.

## December 22 sprint baseline

Three sequential cold/warm runs, window size 1366 × 768, normal motion, Windows
renderer profile on **headless Linux Chromium**. It is not a measurement of
the user's Windows laptop or Mac GPU.

| Metric | Cold median | Warm median |
| --- | ---: | ---: |
| Room painted | 7.45 s | 8.07 s |
| Idle | 12.4 FPS | 9.6 FPS |
| Pointer movement | 7.4 FPS | 6.8 FPS |

The warm runs were variable, and the movement windows collected fewer than 60
frames in all trials. These are useful as a local reproduction of slow
composition, but not sufficiently stable evidence for a numerical performance
claim on the user's device. The exact samples and frame-gap percentiles are in
`baseline-v249-windows-headless.json`. Repeat on the same machine with no
concurrent browsers before comparing a release candidate.

## Visual parity at the main room migration checkpoint

Compared baseline architecture branch and room-module candidate with identical
1344 × 756 viewport, detail raster, fixed clock time and reduced-motion setting:

- 105 registered visual IDs, labels, authored bounds, hosts and insertion order identical.
- 18 stage control names, bounds, depth and visibility identical.
- 302 canvas/image nodes, 128 kitchen parts in both.
- Mean absolute channel difference about 0.11 on a 0–255 scale.
- About 0.27% of pixels differ by more than 10 luminance units, concentrated in
  rooftop vines, small lantern glows and the portal's animated spiral.

This is a close static-scene comparison, not proof of animation parity or a
release gate by itself. Functional browser interaction and normal-motion checks
are still required for every changed room. Do not publish if those fail.

See [the renderer acceptance plan](ACCEPTANCE.md) for the exact-artifact release gate and architecture simplification roadmap.
