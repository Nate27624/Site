# Bounded persistent graph: staged device checks

The exact staged JS/CSS revision was `9265ce879253`. Chromium 156 software headless local test, actual browser navigation and user-like touch/mouse events. No physical-device or other browser-engine performance claim.

Source membership, late zero-sized canvas, atomic z-range crossing, four resizes (tablet, phone, ultrawide and desktop), one graph preparation, no native fallback: passed. The six repeated cold/warm tablet touch visits (768×1024 DPR2), feed and menu, passed. The viewport-bounded raster uses at most 360,000 pixels; it retains 800×412 backing at the reported laptop dimensions and 390×844 at the emulated portrait phone dimensions. Larger CSS viewport remains fully covered.

The exact release interaction group passed eleven distinct tests. An executor reconnect interrupted the original report after four passes; the other seven passed against the same unchanged staged artifact and Chromium version in a separate invocation. This is eleven verified staged interaction outcomes, not one uninterrupted test invocation.

| Exact-release test | Result | Seconds |
|---|---|---:|
| test_cat_right_depth.py | pass | 6.56 |
| test_daily_dive.py | pass | 21.83 |
| test_daily_dive_recede.py | pass | 4.4 |
| test_greenhouse_exit.py | pass | 5.74 |
| test_kitchen_stools.py | pass | 8.64 |
| test_lounge_cups_cat.py | pass | 16.63 |
| test_pond_feeding.py | pass | 10.25 |
| test_pond_frog.py | pass | 8.15 |
| test_pond_turtle.py | pass | 8.01 |
| test_printer_lifecycle.py | pass | 9.56 |
| test_waterfall_flow.py | pass | 4.84 |

Desktop warm-idle budget and browser-engine diversity remain pending; see the completed Chromium touch study below. The persistent parent regressed warm-idle performance; no live deployment or cross-device performance certification is warranted by these correctness passes.

A separate cross-device Chromium smoke attempt passed ten cold/warm visits: low-DPR laptop, high-DPR laptop, ultrawide, portrait tablet and portrait phone, including orientation changes for touch profiles. The phone reduced-motion test initially waited for the animated feeding chase, but reduced motion deliberately delivers five bites immediately without a chase. The fixture now verifies the same five bites and accepted tap in reduced-motion mode; both reduced-motion profiles then passed cold and warm (four additional visits). All fourteen Chromium profile/cache visits therefore passed with the corrected fixture, not one uninterrupted run. Firefox and WebKit remain untested.

## Real-touch presentation study (Chromium 156 software lab)

Two alternating cold/warm pairs per artifact and per viewport; total 16 completed runs, no aborted. Exact baseline 6fa8f5d50a72 vs bounded persistent candidate 9265ce879253. Device viewport and DPR emulated, actual trusted taps. Presentation timestamps are Chromium output events; this is not physical iPhone/tablet certification or the required five-pair release gate.

| Build | Viewport | Cache | Ready ms (median) | Idle FPS | Idle worst ms | Feed FPS | Menu overlap FPS | Fallback visits |
|---|---|---|---:|---:|---:|---:|---:|---:|
| baseline | phone | cold | 894.15 | 41.23 | 166.15 | 55.40 | 59.51 | 0 |
| baseline | phone | warm | 948.60 | 40.82 | 166.34 | 57.48 | 60.64 | 0 |
| baseline | tablet | cold | 805.05 | 56.11 | 123.35 | 57.62 | 55.78 | 2 |
| baseline | tablet | warm | 1018.85 | 58.12 | 138.21 | 59.48 | 52.91 | 2 |
| candidate | phone | cold | 1018.00 | 57.14 | 133.51 | 58.59 | 59.24 | 0 |
| candidate | phone | warm | 698.45 | 59.02 | 81.93 | 60.20 | 59.23 | 0 |
| candidate | tablet | cold | 1149.45 | 56.02 | 201.43 | 57.70 | 57.42 | 0 |
| candidate | tablet | warm | 798.90 | 59.05 | 99.33 | 56.81 | 57.83 | 0 |

Phone median actual idle presentation improved **41.23→57.14 cold and 40.82→59.02 warm**; warm feeding 57.48→60.21. Phone cold readiness slowed; warm readiness improved. Tablet baseline returned to native fallback in all four visits and was not active at end, so tablet performance is not a like-for-like renderer comparison. Candidate remained active in all eight phone/tablet visits and passed touch interaction checks, but some frame tails and cold startup budgets fail. Keep the bounded raster/lifecycle correction for integration while continuing to improve frame tails; no physical-device performance claim.
