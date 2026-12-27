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

Pending: cold/warm actual presentation tests on phone/tablet, the cross-browser smoke matrix and desktop warm-idle budget. The persistent parent regressed warm-idle performance; no live deployment or cross-device performance certification is warranted by these correctness passes.

A separate cross-device Chromium smoke attempt passed ten cold/warm visits: low-DPR laptop, high-DPR laptop, ultrawide, portrait tablet and portrait phone, including orientation changes for touch profiles. The phone reduced-motion test initially waited for the animated feeding chase, but reduced motion deliberately delivers five bites immediately without a chase. The fixture now verifies the same five bites and accepted tap in reduced-motion mode; rerunning the two reduced-motion profiles is pending. Firefox and WebKit remain untested.
