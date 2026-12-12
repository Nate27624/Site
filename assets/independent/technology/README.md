# Technology and character sprites

Owner-isolated candidate assets; no shared rendering changes. Windmill rotor is generated independently from the scene and normalized to the clean plate. Its source crop shows three slim pink blades and an ivory/lavender mast. The generated blades are slightly broader, so visual approval is pending. The mast and baked blade removal are not supplied yet. The transparent rotor rotates around a fixed native hub, not over a stationary duplicate in production. Review with preview.html via a local static HTTP server at repository root. The shared comparison lab can import this PNG, but native origin and pivot in manifest.json are authoritative. The standalone overlay intentionally retains the baked source for comparison.

Validation: native 96×96 indexed PNG decodes to binary RGBA, 1,301 opaque pixels in one connected component, 72 sampled rotations with no canvas-edge clipping and fixed opaque pivot. Full master file identity checked but its image payload could not be rendered. Actual clean plate crop was decoded and inspected; candidate zoom inspected. Browser preview and complete scene acceptance pending. Full-resolution generation source remains outside this commit.

Next: finish mast and clean backing, then separate gold orrery components and reuse existing robot frames where appropriate. Coordinate before editing the homepage or shared lab.
