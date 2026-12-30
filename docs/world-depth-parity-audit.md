# Private world depth parity experiment

Base: `c533824e2455efe73b22a85bc66a395d092281fa`. Exact sparse stage:
GitHub Actions run 52570066317, artifact 18166530340, ZIP SHA-256
`17eebda6c8a242b7e221887f37dfbf4c439cd3f676079e52858550c067b0d82f`.
Reference: source commit `465a3e0416a4e32a55339a77a1b290f27d6ffcc1`,
built reference ID `66848c480d9c`.

## Native semantics correction

The old `src/player/depth/foreground-rail.js` explicitly excludes the
observatory rear sill and suppresses foreground rail windows across that
region. Adding the observatory rail as a foreground mask would be a
regression, not a parity fix. The candidate retains this exclusion. The
missing garden vines and pond/study terrace rails instead use the projected
original contact paths, width, height, and source alpha.

The old depth code samples the actual authored hit surface with gap-based
opacity, three alpha thresholds and a slight whole-avatar fade only for
substantial overlap. The candidate's new support uses bounded alpha-only
source data captured offline from that same registered hit-surface provider.
The authoring-only browser uses the source ESM entry so the imported
`visualHitSurface` accesses the actual scene's module registry; the separate
native replay uses the unmodified bundled reference. No legacy source graph
or runtime readback is added to the candidate.

Capture two native quiet frames; the common alpha plane is packed per
source, with exact source placement, dimensions, hash, raw changed pixel
counts, and explicit omitted/partial records. The result is **resting/
common silhouettes**, not proof of arbitrary dynamic-pose equivalence.
Desk chair and beanbag use original resting hit surfaces only; those masks
are explicitly disabled during their independent swivel/compression. Other
live silhouettes (moving frog/turtle, focus telescope, journal pages,
cabinet drawers, mailbox letter/flag/door and puppy) are omitted until
their current pose can be represented. Existing tree/sofa/table/stairs
and seated/prop painter slots remain untouched. The primary old comparator
uses the old avatar CSS geometry, while the new atlas uses a different
anchor; the browser gate computes the real legacy axle, rather than
assuming identical raw mouse coordinates.

## Runtime and validation

One scene canvas/frame loop is retained. The added scratch is lazy,
unmounted, bounded to 65,536 pixels (actual ordinary high-density support
considerably smaller), and released on suspension. Alpha planes are
bounded to 2,000,000 bytes; no getImageData or other GPU readback occurs
during play. A stationary pose reuses the CPU-computed alpha data; each
moving overlap samples only intersecting source rectangles. The alpha
fetch starts concurrently with scene image decoding. Exact backing-space
coordinates prevent an extra scaling/rounding offset. The current
original full artwork is already flattened; no modified/duplicate
foreground RGB is painted, only the avatar's opacity is masked.

This is a private candidate experiment, **not qualified for release**.
No production allowlist, main branch, Pages deployment, or stable preview
is changed. The private workflow verifies the frozen stage manifest,
captures the added alpha planes, verifies every original asset byte,
checks independent frozen same-pose visuals, then performs trusted
legacy/candidate depth probes for workstation, desk chair, beanbag,
potted plant, media console, reading chair, lab bench, garden vines,
pond-balustrade, study-balustrade and the negative observatory/open
controls. The actual pixel effect must remain within the avatar bounds;
dirty/full replay uses the existing narrow authored petal-AA parity
classifier. The artifact uploads even on a failure for diagnosis.
The legacy-vs-candidate whole-frame `independentNative` diagnostic is not
turned into an arbitrary tolerance: unresolved intentional dynamic/
resampling differences mean its whole-scene score is not a release proof.
The new gate instead verifies specific depth semantics against independent
native input and unchanged surroundings against a frozen runtime.

Local evidence: all existing/new unit and lint checks passed (118/118 at
the pre-documentation checkpoint); the alpha pack test rejects missing
required groups, moved source geometry, and empty silhouettes. An
independent fractional coordinate sampler matches every tested alpha
pixel. A locally available native software Canvas implementation also
confirmed a compact source-in avatar produces no mask residue outside
the painted sprite (white remains exactly white; red is appropriately
dimmed). A synthetic 9,292-pixel, four-plane CPU-only mask sample on the
cloud computer took ~0.45ms median/~1.19ms p95 after warmup; this is neither
browser paint cost nor a physical-device benchmark.

Browser qualification remains pending: local `/usr/lib/chromium` points
to missing `/opt/codex/browsers/chromium`; Playwright's Chrome channel is
not installed. Run the isolated hosted workflow; investigate, not waive,
any failing native capture, probe, or replay. Then re-run the exact
cross-platform presentation/latency, startup and real ten-tab gates.
No claim of exact full-world parity or 60 FPS on Nate's physical Windows
device is made here.

Production-root build check on the exact private source base failed an
already-stale library static-body provenance check: unmodified
`src/rooms/library/library.js` at c533824e has SHA-256
`f3811035e5ee507237f9d417ef68b0330137a8a8e0b0a1804b08224b6b53ae61`,
while the committed atlas manifest declares
`27b150a56e232c3daacd38a4bcd104ec44754490b9a4481737973ab25ee663c7`.
The isolated world entry esbuild bundle succeeds. This is a separate
release blocker inherited from the private source and must be resolved
by genuine requalification of the legacy atlas, not a hash-only edit.
