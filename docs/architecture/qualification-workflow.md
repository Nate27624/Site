# Realm qualification and publication workflow

The evidence catalog is [g6-qualification-evidence.json](g6-qualification-evidence.json). It distinguishes source equivalence, hosted browser interaction/visual correctness, and physical-device performance. Those are separate results.

## Select one exact test build
- Build the committed normal entry with the pinned normal stager. Record commit, tree, asset manifest, stage SHA-256 and bundle SHA-256.
- Run the matching normal hardware-admission test. Unsupported software contexts must fail before art or render work begins.
- Use a separate loopback-only diagnostic for hosted browser correctness. The normal public entry must not expose diagnostic clocks, software admission, or readback modes.
- Keep the qualified package immutable while physical feedback is pending. Do not publish a new package merely because a component experiment improved a proxy.

## Verify actual behavior
Use an accepted frame receipt (current trusted input, player position and pose, viewport, current owner generation). A stale frame, absent host capability, or unachieved input threshold is not a pass. Preserve partial actual evidence when a later test fails. Exact prepared-scene replay is a raw GPU comparison; compositor comparisons must match actual accepted state, and a distinct monotonic timestamp should be treated explicitly instead of assuming it means a visible difference.

The isolated reusable browser harness is commit `5c33b9041342e1c24d7cebc5653a6417f1c1a8da`, qualified in [run 53166942442](https://github.com/Nate27624/Site/actions/runs/53166942442). It verifies current input rather than merely a new frame number, and recovers genuine WebGL loss.

## Verify the physical goal
The normal test is one renderer across devices. Record the exact build and ordinary movement/interaction behavior, frame interval distribution and actual input/return behavior. The optional built-in profile census uses same-build native tabs, responsive peers and actual visibility/park/resume receipts; missing peers remain unknown. One foreground tab plus nine actually parked tabs is the target, not ten continuously rendering worlds. Hosted software browser timings and nominal allocation bytes are not physical FPS or resident GPU memory.

## Preserve existing deployments
The current root-only legacy build reproduces 335 of the previously published 2,142 paths. It would omit 1,807 separately published paths as a full deployment. The independent [read-only preservation guard](https://github.com/Nate27624/Site/actions/runs/53206085330) proves exact frozen snapshot preservation, rejects unreviewed root changes and non-root collisions, and requires a distinct authorized removal workflow for deletion. It has not changed the live workflows. A future authorized additive test must start from the verified current published snapshot and preserve every old byte, and only add the explicitly selected new test files. Recheck refs, stage hashes, public target absence and old paths after the actual publication.

No user authorization, promotion or live deployment is implied by an evidence document.
