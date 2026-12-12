# Batch 2 — lounge and observatory
Six independent, image-generated sprites, not cropped from the flattened master. The selected concept was reduced to one-quarter resolution, thresholded to binary alpha, packed into a 400 × 210 atlas and palette-quantized. All six cell bounds and alpha were verified; there are no opaque pixels outside their rectangles.

Use manifest.json with animation.js. Anchors are provisional local contact points; telescope tube rotates on the brass collar, and the tripod remains fixed. The cushion compresses by up to three native pixels over a 2.4 s loop with its bottom fixed. Telescope sweep is ±12 degrees over 9 s. Couch, table and armchair remain static; animate the separate cushion only where it can replace, rather than duplicate, existing upholstery. These are candidate assets, not a redesigned room. No shadows are baked into the atlas.

Orrery components already exist in art-lab/parallel-assets/orrery-*.png and are not duplicated here. The telescope pivot and furniture proportions need visual registration against a reconstructed clean room; the full master transfer failed this session. Do not overlay new objects on their baked originals.

preview.html is a local isolated test page, not a published deployment. Pause/reduced-motion uses the active-time clock. Main homepage, existing artwork, and shared previews are untouched.
