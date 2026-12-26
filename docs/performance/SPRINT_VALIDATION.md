# Refactor and performance candidate: validation record

**Historical working log.** See [final sprint results](SPRINT_RESULTS.md) for
the complete current evidence, decisions and remaining release gates.

The reference release is v249. The architecture candidate is not an art
replacement, and the live branch is not updated by these experiments.
Intermediate passes are useful evidence, but a pass on an intermediate revision
is not a claim that every test passes on the final candidate.

## Architecture evidence so far

- Scene ownership: all 105 registered visual IDs, labels, source boxes, hosts
  and ordering matched the original foundation; 18 accessible stage control
  registrations matched. Fixed-time reduced-motion baseline comparison
  showed only very small average RGB differences concentrated in animated
  portal, vines and lighting. Preserve the visual comparison as a release gate.
- Active room compositor is roughly 33 KiB of source rather than the original
  ~794 KiB with the embedded accent image. The actual room drawing code and
  artwork were moved, not removed; the 450,722-byte WebP is byte-identical to
  the original embedded atlas.
- Player composition now uses independent contact/depth, seat geometry,
  chair model, movement/trail, media, cat, mugs, Wii and fabric controllers.
  The current contact query matches original projection/blocking over a
  deterministic grid, including visibility toggles and edge points.
- Kitchen source is divided into authored data, extraction, legacy motion,
  bistro and the small public composition root. The native lab still works.
  Daily Dive and mailbox retain their shadow-scoped visual presentation but
  separate markup/styles from controller state.
- Current lint validates 85 modern modules and 127 local import edges, no
  unresolved identifiers or module-graph errors. There are 31 unit suites
  covering original and extracted logic, geometry, depth, cache identity,
  retention and rendering signals. Exact stage AA10.8 passed all 31/31 current unit checks.
- Compiled production smoke has passed real layered artwork, legacy route,
  kitchen lab and optional owner cache. Per-content versioning removes the
  duplicate concept/portal URLs introduced by mismatched cache suffixes.

## Individually tested experiments (headless Chromium diagnostics)

These are mechanisms, not whole-page FPS measurements.

| Experiment | Observed result | Current decision |
| --- | --- | --- |
| Kitchen owner raster | 59 KiB exact ownership PNG. All 128 sprite serializations, base/room images, and 657,000 hit coordinates matched; missing cache fell back. Isolated native extraction 1,436 and 2,810 ms vs 752 and 1,066 ms cached under contended CPU. | Opt-in pending full startup trials. |
| Pond surface split | Continuously dirty backing goes from 560 × 340 to 470 × 130 (67.9% fewer backing pixels). Composed RGB mean absolute error 0.0046/255, max 2/255. Original shoreline, crop/scale alignment, feeding on desktop/touch and fish behavior verified. | Opt-in pending steady-motion trial. |
| Paint-driven depth | Same stationary books mask paths, 63 vs 15 mask redraws in one virtual second; moving tree and foreground rail assertions passed. Does not represent display FPS. | Opt-in pending interaction trial. |
| Retained-idle room art | Fourteen reviewed finite/static visuals stop repainting at rest; actual portal, mailbox and gear intermediate motion and final pose matched; continuous water/printer/cat/vines still painted. | Opt-in pending steady-motion trial. |
| Static surface grouping | In one reduced/light diagnostic, 167 to 159 visible canvases; backing pixels increased from 3.77 to 3.80 MP. Minor edge resampling; no verified speedup. | Disabled by default; reconsider only if evidence supports it. |
| Parser-time art preload | Same per-content URLs, low-priority atlas requests ahead of module execution, raw first paint prioritized. | Opt-in; test cold/cached scenarios separately. |

The original Windows-profile headless baseline was slow and sparsely sampled.
Headless Chromium on this Linux software-rendered machine is not the user's
Windows laptop and is not evidence of its FPS. Repeated elapsed-time windows and
same-machine comparisons are in progress. The Windows machine is not connected
for real hardware validation at present.

## Final acceptance checklist

- [ ] Exact final commit lint/graph, all current unit suites, deterministic build.
- [ ] All modern real-art interaction suites on exact final candidate, normal
  and reduced motion; no hidden animation, pointer, clipping or hit regressions.
- [ ] Legacy stubbed AND real-art diagnostics, public art-lab routes.
- [ ] Same-scale fixed-clock visual captures at desktop, square, and portrait.
- [ ] Alternating repeated cold/warm startup and idle/moving frame samples.
- [ ] Evaluate each performance flag; reject changes that degrade appearance,
  responsiveness, or benchmark consistency. Leave unproven experiments opt-in
  or remove them from the proposed release.
- [ ] Review actual Windows hardware with the owner when available. No
  unqualified 60 FPS claim without it.
- [ ] Push/merge only the verified candidate; verify the published artifact.

### Full-suite and focused retest status

The immutable AA6 source suite completed 75 of 82 suites successfully.
The exact next build (AA10.8, production revision `27818b33c9e0`) passed
31/31 unit suites and the actual production smoke, including complete-scene
readiness and the independently versioned critical atlas option. Four
initial failures (basement, citadel, Daily Dive, and density-scaled frog)
passed targeted retests without dropping geometry/interaction assertions.
The authored legacy sofa depth and standalone lounge mesh test were reproduced
against the exact v249 source: both baseline and candidate produced identical
results. Corrected standalone lounge and stubbed legacy (265 assertions)
passed; remaining real-art rail sample and sprite-review navigation are being
retested. Idle alpha-plane and lazy-context tests passed after executing their
actual instrumentation. All three live compositor source tests passed, but
the actual screen-space texture comparison rejected batch presentation as a
normal route. See the optimization plan and final acceptance checklist.

The compact candidate now includes the 35-image post-ready PNG pack with
verified native decoded parity, guarded missing-file fallback, and actual
36/36 presentation completion including the edited right ivy. The compact
Windows/phone interaction and device-report tests also passed on the packed
artifact. Final exact release candidate validation is still required.
