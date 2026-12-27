# Integrated cross-device candidate (not released)

Exact staged artifact `ff01d6c0c9ad`, main JS SHA-256
`a14f5af27e1e722c73f62c52638571063651d5ebfd212cb8e6fac2b6eb4039fb`,
CSS SHA-256 `b61b47d066da850aec4980037f155f28c3331781a24f90beed7647223b529969`.
Integrated the bounded persistent source lifecycle and moving ambient
continuity, not the one-publication or immutable retained-run experiments.

## Exact staged correctness

- All 11 release interaction tests passed in a single local invocation.
  Includes cat, Daily Dive, greenhouse, kitchen stools, cups, fish, frog,
  turtle, printer and waterfall.
- One persistent graph preparation; source add/move/remove, four resizes,
  no permanent fallback.
- Cold and warm idle and sustained pointer motion both changed the actual
  tree, monitor, pond, TV and windmill source and presented world pixels.
  This verifies motion continuity, not a guaranteed display cadence.
- Hosted CI [second attempt](https://github.com/Nate27624/Site/actions/runs/52035031705)
  built the same revision on Windows and Linux; 14 viewport/cache visits
  passed separately on Windows Chromium, Linux Chromium and Linux Firefox.
  These are hosted browser correctness results, not physical-device FPS.
- First hosted Windows build failed a byte-exact kitchen provenance check;
  `.gitattributes` now preserves LF text and binary files across OS
  checkout. Windows staged build and all 14 browser checks passed after
  that change. The artwork/provenance gate was not relaxed.
- Linux WebKit is **not ready**: the second run recorded a progressive
  startup timeout with the room and kitchen ready but after only seven
  shared renders, max synchronous render 3,489 ms. No page or request
  errors. This is a substantive renderer issue, not a fixture assertion
  to remove. macOS WebKit queued at time of writing.

## Actual presentation comparison

Two alternating cold/warm pairs (8 runs), local Linux software
Chromium 156 on 1536×791 CSS/DPR 2.5, both through the actual `/try/`
route. Baseline `6fa8f5d50a72`. Median outcomes:

| Build/cache | Ready ms | Move FPS | Idle FPS | Idle p95 ms | Idle worst observed ms | Pond/menu overlap FPS |
|---|---:|---:|---:|---:|---:|---:|
| baseline cold | 790.6 | 58.52 | 53.40 | 38.34 | 100.91 | 58.25 |
| baseline warm | 832.5 | 57.02 | 32.98 | 73.28 | 155.70 | 59.70 |
| integrated cold | 1299.5 | 55.96 | 55.73 | 36.46 | 103.34 | 54.53 |
| integrated warm | 1146.95 | 57.64 | 42.50 | 54.73 | 148.45 | 56.34 |

All eight visits passed six trusted interaction checks with no fallback.
The warm-idle gain is meaningful (+9.52 FPS, shorter p95), but readiness
and overlap regressed. The strict gate still fails; do not promote.
Continue optimizing source churn and filter costs while preserving the
correctness/visual gains. A separate pinned five-pair
[hosted Windows Chrome performance study](https://github.com/Nate27624/Site/actions/runs/52035318716)
is in progress. It cannot substitute for the user's actual Intel laptop.
