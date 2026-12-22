# Site agent instructions — December 12, 2026

Read docs/ARCHITECTURE.md, docs/DESIGN.md and docs/ASSETS.md. HANDOFF.md is historical context. Preserve the approved master art. User priorities: one unified live interactive website, visible progress, and correct clipping at stairs/railings.

## Shared delivery contract

- Canonical interactive URL: https://nate27624.github.io/Site/?view=full
- Shared combined candidate preview: https://nate27624.github.io/Site/art-lab/parallel.html?preset=combined
- Separate labs are useful for diagnostics, not a completed user-facing deliverable. Prefer wiring usable work into the shared combined preview and then the interactive homepage as soon as it is safe.
- If working on a branch, open or update a PR with exact asset paths, anchors, dependencies, and preview integration instructions. Coordinate with the integration engineer; never overwrite unrelated concurrent work, force-push, or merge unreviewed conflicts. Re-fetch main before editing shared files.
- Pages publishes from main only and uses tools/build_site.py and tools/runtime-files.json as the explicit runtime allowlist. Add each new runtime asset to the manifest and exercise the generated build. Do not publish private content, original development files, or secrets.
- Every handoff must state commit/PR, exact live preview URL, Pages run status, tests and remaining visual limitations. A branch commit alone is NOT a live update. Do not claim deployed until the relevant Pages run succeeds; distinguish deployed from visually accepted.
- Prioritize usable integrated work over more isolated sprite batches. Keep homepage functional; incomplete replacements can be opt-in on the shared combined preview.

## P0: stairs and architectural clipping

- Use source-registered independent foreground planes and tier-aware contact depth; don't use whole-robot transparency or arbitrary rectangular masks as the default fix for railing/floor clipping.
- Distinguish upper floor, stair treads, near/far railing, lower floor, and upper fascia. Never let floor-colored pixels punch holes into the character; true foreground occlusion should hide only pixels physically behind it.
- Exercise cursor/visitor movement in both directions across the stair flight, across each railing, at upper/lower landings and beneath the upper floor. Include rolling and flight modes, multiple viewport sizes and reduced-motion.
- Validate with actual house artwork and before/after captures or a live interactive reproduction. Synthetic assertions alone are insufficient for visual acceptance. Keep existing search/navigation and water animation functional.
- Current sprite-first compositor is experimental; migrate progressively instead of replacing the production renderer blindly.
