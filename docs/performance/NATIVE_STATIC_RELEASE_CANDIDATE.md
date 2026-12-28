# Native static release candidate

## Status (2026-12-28)

Candidate commit `a71405fc32a3dfddbe61738b8936ee8ad04e0b75` stages runtime `54121962511c`. JavaScript SHA-256: `3608f0af3ffa3a1b87fdaca95140b44260c654cddde11cd0b450c6d2e22258d1`. CSS SHA-256: `b61b47d066da850aec4980037f155f28c3331781a24f90beed7647223b529969`. The staged release contains 185 modern modules, 425 local imports and 431 approved runtime files. This is a candidate, not a deployed change.

One scene, one device-neutral route. Keep the approved live build and earlier previews unchanged. Test the following query against the exact staged release, without debug flags:

```
view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native-atlas-view
```

## Owner boundaries

- The scene's existing frame dispatcher and native hit/interaction registry remain authoritative. Neither duplicate clock nor GPU graph is initialized on this intentional native route.
- Five immutable room regions own 52 original source surfaces. Fixed artwork is built once into registered plates, and existing moving details retain their authored clocks and foreground correction. Native source restoration is synchronous on layout editing or context failure.
- Thirty-five prepared kitchen PNGs bypass live construction. The remaining native kitchen surface retains its original interaction.
- Thirty-nine logical source rectangles share five decoded atlas images; do not allocate one cropped bitmap per body. This avoids a startup crop burst and preserves native-size hit alpha.
- Small viewports below 900px and reduced-motion fresh loads deliberately do not install room plates. They retain original surfaces. The release fixture tests that branch explicitly instead of waiting for an impossible 39 active atlas views.

## Evidence

All results below are hosted Chrome/browser automation. They are not physical Windows laptop proof.

| Gate | Result |
|---|---|
| Unit suite | 91/91 |
| [Exact staged release interactions](https://github.com/Nate27624/Site/actions/runs/52271356517) | Windows 11/11, macOS 11/11 |
| [Native atlas-view paired startup and fidelity](https://github.com/Nate27624/Site/actions/runs/52262333551) | Windows 8/8 visits, 16 starts, native crop RGB and alpha exact, strict same-pose visual/room restore gates, trusted interactions, resize, context-loss and editor restoration. Mac initial job canceled; [dedicated Mac fidelity gate](https://github.com/Nate27624/Site/actions/runs/52276092744) passed all 8 visits and 16 starts with the same strict fidelity and restoration checks. Native-size RGB and alpha exact across all 39 bodies. |
| [Paired source-mapped startup trace](https://github.com/Nate27624/Site/actions/runs/52266688227) | Windows all 8 trace samples valid; 78–83ms self-time on cropped bitmap construction removed. |
| High-density Windows startup | Uninstrumented paired mean cold readiness 1175→1047ms; warm 843→734ms; average maximum cold frame gap 208→142ms. |
| Compact Windows startup | Cold readiness 1143→979ms; warm 787→675ms; average maximum cold gap 225→150ms. |
| Moving FPS | Native atlas view versus previous native static path essentially unchanged in the paired sample, not a steady-state fix. |

The previous native static architecture reduced visible canvases from 178 to 138. Compared with the pinned GPU build under hosted Windows fallback, high-density idle 44.25→51.05 and movement 42.65→44.45 FPS; lighter hosted samples were near 60. Actual user hardware is still the release criterion.

## Don't regress fidelity to win a benchmark

The native compositor trace attributed ~5.4s of a six-second moving window to software compositor draw quads in hosted Windows, dwarfing any single authored animation. A diagnostic that flattened the *entire* screen reached ~59.7 FPS, but froze the world and is not shippable. Other experiments combining independent live room effects into large scratch canvases increased backing area and regressed FPS; a 2x offline canonical room image did not meet same-pose visual fidelity. Do not ship these. Do not reduce animation clocks, rescale the world to grainy detail, or claim physical success from a host benchmark.

Next acceptance: test ordinary real Windows Chrome usage on an isolated preview once approved. Preserve Mac-approved live route throughout. Require stable 60 FPS feel both at rest and moving, responsive startup, retained menus, interactions and animation, plus no meaningful visual regressions. Further optimization should be driven by actual composition cost, not the number of canvases alone. The CDP layer-tree probe returned no layer events in either hosted headless browser, so it cannot establish the promotion reason. The DOM inventory nevertheless identified 110 visible leaf surfaces with redundant identity transforms; a reversible CSS-only test is underway. The windmill source-crop experiment matched all native tile and pose pixels on Windows and Mac, but gains were small and inconsistent; leave the verified route unchanged.
