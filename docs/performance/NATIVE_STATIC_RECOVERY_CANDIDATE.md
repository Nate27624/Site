# Native static recovery candidate — December 28, 2026

**Not deployed.** This is a reliability and cross-browser eligibility update, not a new steady-state 60 FPS claim. Prior runtime `54121962511c` remains a known-good dual-platform reference.

## Exact candidate

- Runtime `66848c480d9c`; tested source commit `465a3e0416a4e32a55339a77a1b290f27d6ffcc1`.
- JavaScript SHA-256 `0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d`.
- CSS SHA-256 `b61b47d066da850aec4980037f155f28c3331781a24f90beed7647223b529969` (unchanged from reference).
- 185 modern modules, 426 local imports, 431 approved runtime files. One shared route, no duplicate GPU graph; 52 source owners across five room regions, 39 shared atlas views, 35 prepared kitchen images.

The existing authoring and interaction owners remain authoritative. A browser with positively identified Chromium sampling may install the static plates; otherwise native source owners remain visible. This is not an OS-specific build. On a failed fixed-sheet decode, retry the same fingerprinted asset once, then leave only the affected room on its original art. Kitchen pack transfer uses a similarly bounded retry and defers large fallback conversion until the scene is ready and quiet.

## Verified test evidence

| Check | Result |
| --- | --- |
| Unit tests | 91/91 |
| [Static room recovery](https://github.com/Nate27624/Site/actions/runs/52332551692) | 4/4; first request recovered, terminal room retained native artwork and trusted journal actions |
| [Windows release and fidelity](https://github.com/Nate27624/Site/actions/runs/52337565843) | 11/11 interactions and 8/8 actual Chrome fidelity visits (16 starts); 39/39 native alpha and RGB exact |
| [Matched pacing and macOS fidelity](https://github.com/Nate27624/Site/actions/runs/52343019123) | 32/32 valid paired Windows Chrome sessions; 8/8 macOS Chrome fidelity visits, 39/39 native alpha and RGB exact at both shapes |
| [Combined failures and engine coverage](https://github.com/Nate27624/Site/actions/runs/52348376072) | 4/4 Windows joint fault scenarios, 12/12 Chromium/Firefox/WebKit responsive and pointer/menu/pond tests. Latest macOS full interaction job and one retry cancelled before execution; previous exact lead passed 11/11 and recovery passed the direct Mac fidelity gate. |

In the joint test, two atlas sheets, kitchen metadata and kitchen pack all lose their first request. Every affected asset requests exactly twice; terminal library loss leaves nine original owners visible and the other four room plates active. All four scenarios retain the 35-image kitchen, trusted journal/stool actions and same-pose restore. These are deliberate local-network faults, not evidence that the public CDN is unreliable.

## Healthy pacing comparison

Four alternating pairs per shape, fresh Chrome browser per arm, cold and warm visits, six seconds each of idle and trusted motion. Actual Chrome presentation events, not only JavaScript callbacks. Hosted Windows used Microsoft Basic Render Driver, **not** the real Intel UHD laptop. Median per-arm values below are rounded; paired median deltas can differ from subtraction between medians.

| Shape / cache | Idle FPS old → recovery | Moving FPS old → recovery | Paired readiness delta |
| --- | ---: | ---: | ---: |
| 3840×1978 cold | 53.14 → 53.52 | 45.23 → 45.41 | -60 ms |
| 3840×1978 warm | 53.45 → 54.16 | 44.73 → 45.49 | +52 ms |
| 2560×1440 cold | 54.96 → 53.90 | 48.61 → 47.89 | +55 ms |
| 2560×1440 warm | 55.70 → 55.56 | 47.98 → 47.72 | +9 ms |

High-density cold worst startup hitch paired median fell 66 ms (three of four improved). Compact fell 15 ms. High-density warm first-pointer response increased approximately 16 ms in paired median, still below the 150 ms technical budget in every visit. Steady pacing is essentially unchanged; one compact warm recovery arm was 40.27 FPS. All samples retained expected owners with no unrelated request/page errors.

Software compositing, rather than one authored animation, remains the measured bottleneck. Held experiments (whole-scene freeze, large moving scratch planes, altered sharpness/cadence, fractional registration heuristics, speculative preload) must not be promoted based on fewer surface counts alone.

## Release gate

[Isolated static preview dry run](https://github.com/Nate27624/Site/actions/runs/52353110876) passed: 1,409 existing assembled files retain byte-exact SHA-256, 439 additions only under static/, and 20 selected current public root/preview hashes matched. Both nested redirect browser smoke checks loaded the exact recovery runtime with no errors; no public files changed.

Before any deployment, compare all existing hashes and require the user's approval. Keep the homepage and `/Site/test/` intact. A single device-neutral isolated route is sufficient for ordinary Windows usage, with no repeated profiling session. Actual performance, animation fidelity, interaction continuity, startup hitch and ordinary use override hosted results. Physical Windows 60 FPS is not verified. The user noticed minor zoom oddity; previous actual zoom interaction and fit tests passed, but fractional sampling variants were held for inconsistent same-pose fidelity.
