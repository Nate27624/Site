# Batch 1: alternate independent sprites
Generated art, not a source crop: flowering tree, separate rotor and mast, three greenhouse pots. 313 × 200 indexed transparent PNG, six nonoverlapping cells, nearest-neighbor sampling, no cast shadow. The underlying high-resolution generation was visually reviewed before downsampling and alpha thresholding.

Use manifest.json for cell rectangles, anchor coordinates, placement hints and timings. animation.js exports anchor-preserving sprite drawing and mast/rotor composition. Feed the shared active-time clock (freeze when paused/hidden), and pass reducedMotion=true to freeze at the initial pose. Sway shifts horizontal rows above a fixed cutoff so pots and roots remain stationary; rotor pivots around its hub. No image interpolation required.

These are alternatives to the existing independent art lab candidates, not replacements for the current homepage. The original scene uses a narrower mast and larger tree region; choose scale and placement against a repaired backing before publication. Greenhouse plant positions remain unassigned. Do not draw over baked original objects.

Visual inspection: generated sheet on slate backing and downsampled atlas checked; alpha and cell bounds validated locally. Exact approved master retrieval failed in this session, so scene-fit and live browser acceptance are pending.
