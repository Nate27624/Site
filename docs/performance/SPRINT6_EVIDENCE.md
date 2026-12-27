# Sprint 6: December 27, 2026

Target: a smooth shared site on the actual Windows laptop by Friday,
January 1. No production change or claim of physical 60 FPS until verified.
The preferred isolated test artifact remains `383e47980e0d` at
`a4e9433d747cce4d0f20317fe9854757708f05e4`; live and prior test links are
unchanged. No resolution or animation-frequency cuts.

## Severe-stall recovery while Daily Dive is open

[Windows Chrome run 52112389069](https://github.com/Nate27624/Site/actions/runs/52112389069)
passed corrected actual menu continuity fixture on the isolated guard
artifact `62c5c4502202`. The test distinguishes the scene player from
the actual shadow-root menu avatar. It first initializes the trusted scene
pointer, opens the menu, observes active retained presentation with all
300 native sources hidden, injects eight test-only stalls, then observes
native fallback approximately 2.685 s after activation. The guard
accumulated four gaps totaling 1312.4 ms; the menu and actual guide
remained visible. All 300 native sources were restored, the guide never
lost visibility in recorded states, and closing the menu restored the
normal scene player. No JS errors. Guard remains opt-in, not a performance
gain or a selected runtime. Earlier false-negative fixtures sampled the
deliberately suppressed scene cursor instead of the menu avatar.

Raw summary: `results/hosted-windows-stall-menu-continuity-20261227.json`.
CI artifact 17977029680 SHA256
`ab6452e1ce8f575f1c11f4329c5b2294dfb9cf0be39d81c2afeb7eaaa2cf66a9`.

## Instrumented exact native and retained path trace

[Windows Chrome run 52112654543](https://github.com/Nate27624/Site/actions/runs/52112654543)
used the exact preferred runtime in two independent hosted Windows OS
visits, Chrome 159, 1536×791 CSS and DPR 2.5. Native test used ordinary
Chrome with software composition and settled kitchen; retained test used
explicit forced SwiftShader WebGL with the graph active. All 72 trusted
scheduled sources per arm matched exactly. Producer p95 drift differed
(20 vs 145 ms), so do not claim paired input latency superiority or
hardware FPS. Instrumentation itself adds work, and hosts are different.

Native trace: 86,008 software-compositor quad draws across 389 display
draws (about 221 quads per display draw), 5.452 s inclusive quad drawing
in a ~6.47 s interval. Renderer main-thread script duration 0.609 s.
Retained: 4.311 s inclusive WebGL GPU-process events, 4.554 s inclusive
command-buffer flush, 1.828 s inclusive finish-paint, 0.217 s
main-thread script in ~6.98 s. These are nested or overlapping intervals,
not additive. The largest named retained JS self sample is
`texSubImage2D` (85.35 ms), consistent with source-upload overhead.
The retained path produced 15 world draws, 776 changed source uploads,
5,884,051 uploaded pixels, 349 incremental geometry transfers and
375,088 geometry bytes in the window. The native path confirms the
browser compositor remains the main structural cost, not ordinary JS.
Retained command traffic remains a concrete optimization target even
though upload and fill cost still dominate.

Raw summaries: `results/hosted-windows-{native,retained}-trace-20261227.json`.
Native artifact 17977566766 SHA256
`2ab75e57d9bc75d02420a5b8431c9b3c74813480ee93cec77182de0e1e1873ef`;
retained artifact 17977498173 SHA256
`6f3166634542b808887bcfaa722b510c32cdcbb574ee76db0cc00819e4b9cb6d`.
Archives include Chromium traces and JS CPU profiles. No production change.
