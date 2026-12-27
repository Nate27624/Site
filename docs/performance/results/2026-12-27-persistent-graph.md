# Persistent scene graph: experimental checkpoint

This is a reconstruction of the staged runtime `fdb9c06dc7cd` after a cloud workspace restart. The rebuilt revision matches the previous tested JS/CSS revision. The candidate remains isolated from the live homepage and the previous performance branch.

The earlier staged browser evidence established:
- Source add/move/remove rendered actual pixels; one graph preparation across four viewport resizes (768×1024, 390×844, 1600×750, 1536×791); zero native fallbacks.
- Three cold/warm pairs (six visits) on a 768×1024 touch viewport DPR 2: one graph preparation, no fallback, pond feeding and Daily Dive interactions passed.
- The old exact build failed waterfall resize because it returned to native fallback. The persistent graph passed that test.
- Corrected exact-build greenhouse, pond feeding, and waterfall tests all passed. The initial suite passed nine of eleven; the remaining two were test-only clock/debug assumptions corrected separately.

The in-flight two-pair presentation comparison was interrupted by the workstation restart; its raw results are unavailable, so no performance gain is claimed for the persistent graph. The earlier 20-run acceptance failed and remains the authoritative performance baseline. Do not publish until a fresh comparison and the full exact release suite pass.
