# PersonalRealm: eight-hour refactor and performance review

**Sprint:** December 21–22, 2026, 11:29 PM to 7:29 AM Eastern.
**Release baseline:** v249 / `b294d75c`.
**Status:** Refactor candidate packaged for review. The existing live branch is unchanged.

## 1. Repository and engine structure

The renderer is now separated into 86 modern modules with 129 checked local
import edges. Room ownership, shared engine geometry, player input and depth,
interaction controllers, animation scheduling, UI, assets, and the build
pipeline have explicit boundaries. The old diagnostic renderer remains
separate under `legacy/`.

| Source | v249 | Candidate |
|---|---:|---:|
| HTML shell | 57,868 bytes | 10,038 bytes |
| Main room compositor source | 812,627 bytes | 36,426 bytes |
| Player composition source | 103,812 bytes | 30,731 bytes |

This is a maintainability measure, not a claim that the total application is
95% smaller. Art and logic were moved into appropriate modules, including the
original 450,722-byte accent atlas. The deterministic production stage
contains 289 allowed runtime files with a revision-tagged JS/CSS bundle.
It excludes repository-only tests and tooling.

## 2. Performance work

- Generated exact kitchen owner/rig and furniture caches, with source
  provenance and native fallback. Compared all 128 native sprite canvases,
  657,000 ownership/hit coordinates and all five furniture assets.
- Compressed seven generated PNG assets losslessly from 3,425,776 to 2,611,643
  bytes. Decoded RGBA is unchanged.
- Packed 35 exact kitchen presentation PNGs for low-priority loading after
  scene readiness. All 36 visible kitchen pieces finish presentation, including
  the remaining one edited ivy piece on its native encoding path.
- Retained fourteen reviewed static/finite-animation room surfaces once they
  settle, rather than repeatedly repainting identical pixels.
- Changed pointer depth invalidation to track paints and cache exact alpha
  masks; a one-second stationary books fixture reduced mask rebuilds from 63
  to 15. Kept moving tree and rail occlusion.
- Separated animated pond pixels from static banks and the flying food surface,
  reducing continuously dirty backing area by 67.9%. Cropped transparent area
  out of the waterfall body; exact source pixels and projection verified at
  three aspect ratios.
- Rejected default live surface batching because actual screenshot comparison
  showed softened artwork. Kept detail rendering on its previous policies.
  The compact candidate provides `perf=native` and per-option overrides.

These are measured mechanisms and validations, not translated directly into
whole-site FPS promises.

## 3. Visual and interaction quality

Matched screenshot fixture: compact 1366×768, detail 1440×900, compact portrait
390×844, detail ultrawide 1920×800. All control geometry matched. The only
intentional visual geometry change is the trimmed transparent waterfall body;
the compact pond has two added auxiliary surfaces. The house, fences, desk,
chair, kitchen cabinetry, basement, and composition remain registered to their
original positions. Slight pixel differences are concentrated in portal,
vines, lights, water and subpixel waterfall sampling; no art was replaced.
The included contact sheet, close-ups and original-sized before/after PNGs
make these comparisons inspectable.

## 4. Benchmark interpretation

All benchmark figures are diagnostic measurements on the same software-rendered
Linux Chromium environment with a Windows-like viewport/profile. A synthetic
Win32 browser string is **not** testing the user's Windows computer. The actual
Windows computer was not available and Mac was offline. The software baseline
itself was far from 60 FPS. No physical-device 60 FPS result is claimed.

### Early-input startup, constrained network

24 final-build comparison samples: six cold/warm pairs per build, in two
separate three-round alternating comparisons (first order v249/candidate,
second reversed). Same Chromium profile, 25 ms simulated latency and
20 Mbps download, with one early pointer move. Combined median; ranges
reported for full readiness. All runs error-free.

| Metric | v249 cold | Candidate cold | v249 warm | Candidate warm |
|---|---:|---:|---:|---:|
| Complete scene ready | 18.84 s | 11.08 s | 9.99 s | 10.25 s |
| Full-ready range | 12.17–22.82 s | 9.47–16.11 s | 6.63–13.40 s | 4.20–19.51 s |
| Early pointer dispatch to response | 191 ms | 133 ms | 237 ms | 89 ms |
| Maximum startup frame gap, median of runs | 1375 ms | 1342 ms | 1083 ms | 1342 ms |
| Longest startup task, median of runs | 1081 ms | 928 ms | 606 ms | 817 ms |
| Cold/warm transferred resource bytes | 4.08 MB | 6.36 MB | 0 | 0 |

Cold complete readiness improved around 41%. Warm median was roughly unchanged
(2.6% slower) but its tail and worst-frame median deteriorated. The first set
alone had a sizeable warm regression (9.0 s to 15.6 s), whereas the reversed
repeat was favorable (11.0 s to 6.5 s). Both sets are included; the warm result
is not a stable win. The candidate carries additional prepared lossless assets
rather than reconstructing as much source art at the user's computer.

### Sustained rendering, unthrottled local server

Twelve valid, error-free samples, three cold/warm pairs for each build.
Fixed 30-second idle plus 30-second movement windows after readiness and
a 2-second settling period. This test does not dispatch the early startup
probe and does not use the constrained network, so its startup columns are
a different experiment.

| Metric | v249 cold | Candidate cold | v249 warm | Candidate warm |
|---|---:|---:|---:|---:|
| Complete scene ready (passive) | 12.49 s | 17.39 s | 10.90 s | 8.63 s |
| Idle FPS | 7.1 | 9.9 | 11.5 | 10.5 |
| Moving FPS | 8.8 | 8.2 | 8.4 | 9.5 |
| Moving p95 frame gap | 267 ms | 300 ms | 283 ms | 283 ms |
| Visible backing pixels | 3,955,278 | 3,859,023 | 3,955,278 | 3,859,023 |

The candidate's steady performance remains mixed. Warm moving improved, cold
moving regressed, and all final candidate kitchen presentation trials settled.
These data do not support deploying on the assumption of universally smoother
Windows performance.

### Same-artifact option isolation

18 further valid samples, three cold/warm pairs of each option, 20-second idle
and movement windows. Identical runtime artifact, only query parameters differ.

| Mode | Cold / warm idle FPS | Cold / warm moving FPS | Cold / warm moving p95 (ms) |
|---|---:|---:|---:|
| Compact candidate default | 11.4 / 10.6 | 7.8 / 8.2 | 333 / 333 |
| `depth=watch` (no idle prewarming) | 10.7 / 10.9 | 7.3 / 8.7 | 300 / 300 |
| `perf=native` (original preparation policy) | 11.0 / 9.1 | 8.9 / 9.6 | 267 / 217 |

The simpler variants showed better measured moving frame gaps in this shorter
fixture; the native variant had not settled its kitchen presentation in any
of the six trials. This is a useful option comparison, not a basis for
changing all defaults or claiming the original preparation is universally
better. Leave the candidate's reversible options available and test the real
Windows machine.

### Final first-paint policy trial

18 further startup samples, three cold/warm pairs of the same artifact per
query option, using 25 ms latency/20 Mbps and early pointer input.

| Mode | Cold / warm ready (ms) | Cold / warm pointer response (ms) | Cold / warm maximum gap (ms) |
|---|---:|---:|---:|
| Candidate default | 13350 / 7202 | 166 / 12 | 1500 / 633 |
| `prime=visible` | 17743 / 8094 | 685 / 206 | 1250 / 900 |
| `prime=lazyvisible` | 12388 / 7140 | 100 / 74 | 1416 / 1050 |

The visible-only policy did not improve completion or early input; lazy
visibility had mixed results, including worse warm input and maximum gap.
Neither is promoted as a default. Disabling animations or changing their
artistically intended timing is not a performance shortcut.

### Final static-presentation trial

18 additional valid 30-second idle/movement samples, three alternating
cold/warm pairs per mode, with ten seconds after scene readiness. The
same compact stage, no source or animation changes.

| Mode | Cold / warm idle FPS | Cold / warm moving FPS | Cold / warm moving p95 (ms) | Visible canvases |
|---|---:|---:|---:|---:|
| Candidate default | 9.5 / 9.9 | 7.3 / 6.5 | 300 / 367 | 145 |
| Bitmap snapshots | 12.2 / 8.0 | 8.4 / 5.7 | 250 / 467 | 145 |
| Image snapshots | 6.8 / 11.2 | 5.8 / 6.8 | 367 / 367 | 111 |

Bitmap snapshots helped cold idle/moving but degraded warm pacing; the PNG
image snapshots reduced visible canvas count by 34 without reliably
improving frame time. These options remain diagnostic only. This directly
tests the hypothesis that reducing Canvas2D display surfaces would solve the
software-compositor pressure: the reduction alone was not enough.

### What the trace actually found

Chromium reported **software-only compositing** and unavailable accelerated 2D
canvas. The instrumented candidate startup trace identified substantial
software draw-quad and display composition time. Native v249 had a sampled
`createKitchen` JavaScript cost of 969 ms plus native extraction piece
work; the prepared candidate no longer runs that same reconstruction path.
In a 10-second instrumented candidate movement sample,
`SoftwareRenderer::DoDrawQuad` entries totaled approximately 8.04 seconds
inclusive across events. Inclusive trace durations can overlap and are not
an exclusive time-budget percentage. This identifies software composition as a
major remaining pressure point; it does **not** diagnose the user's Windows
GPU or prove that changing a Chrome setting will fix their lag.

### Recommended real-device test

Extract the offline A/B preview, run Start-Preview.cmd, and open the
comparison menu in Chrome. It offers the exact candidate stage, the original
v249 stage with a preview-only opt-in timing loader, and the candidate with
`perf=native` or `depth=watch`. The two stages use separate loopback origins.
Each has a complete-readiness measurement, the same 15-second idle plus
15-second automatic movement sample, and a GPU capability probe after the
timed windows. Nothing is sent remotely. Run the two tests separately in
the same visible, unchanged-size Chrome window and download the JSON.
The original release's measurement uses its existing room/kitchen/furniture
signals; the candidate uses the new explicit complete-scene mark.

The reproducible `tools/make_device_comparison.py` developer utility packages
the original reference and exact supplied stage without changing the
candidate or either renderer. The current live v249 is still available
independently. Do not publish the candidate until actual Windows frame pacing
and startup are acceptable and the changes are reviewed.

## 5. Quality gates and delivery

- 86 modern modules, 129 import edges, 0 unresolved identifiers or graph errors.
- 31 pure unit programs passed. Independently staged build hashes match,
  with revision `7bf6a890bad6` and 289 files. Staged artifact SHA-256
  content digest: `eeafd26a7dabc752b6f8d1e24589ab8c10c3a68886ebda0443fe19d31c4b8424`.
- Initial full real-art run: 92/95 programs. The three strict fixture failures
  were diagnosed without changing the tested runtime, and focused retests
  passed: legacy real-art browser (329 assertions), waterfall exact crop
  parity at three profiles, and study animation after scene readiness.
  Thus all 95 programs passed across the full run and targeted reruns, not
  one single all-green full-run report. Stubbed legacy also passed 265
  assertions. Raw reports, failure logs and retest logs are supplied.
- Exact original chair, contact/foreground occlusion, rail and furniture
  source geometry, pond/waterfall, kitchen, accessibility, Daily Dive pointer
  and interactions, TV/speakers, basement, printer, and reduced-motion
  regressions were exercised.
- Additional deterministic A/B preview package test passed (one extra
  development-tool program beyond the 95 existing test programs). Candidate
  bytes and the original baseline renderer are preserved. The generated
  launcher and both diagnostic routes were smoke-tested from the extracted
  ZIP: each reached scene readiness and downloaded a valid local idle/move
  report. Those smoke samples are synthetic Linux observations, not physical
  Windows performance measurements.
- Visual artifact and build hash verified independently; actual Windows
  and Mac hardware unavailable for this version.
- The candidate is isolated from the deployed branch. Hardware-specific
  performance validation is still a release gate. No deployment claims.
