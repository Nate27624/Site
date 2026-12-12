# Nature sprite workbench

Scope: independent environmental object assets only. No edits to shared renderer, source plate, master art, deployment, or existing comparison lab.

Run a local HTTP server from repository root and visit /assets/nature/review.html. The comparison shows the exact production source crop, an independent candidate on a matte, and a deliberately ghosted diagnostic overlay (not a replacement). The candidate is not approved for production. The fixed-size transparent atlas is row-major. The source crop is comparison only; no scene pixels are used in candidate PNGs.

Tree v1: generated as a single independent object. Mirrored and resampled to target size; alpha thresholded to remove faint fringe. The canopy sways by a maximum of four pixels while the root rows remain byte-identical. Overlay reveals crown and palette differences; revise the silhouette and split canopy/trunk when appropriate. Root anchor and depth are provisional. Background removal/repair and rail occlusion must be coordinated before integration. Do not duplicate the baked tree.

Next: refine tree silhouette, add blossom release interaction, then greenhouse plants and individual water assets. For each object, record exact origin, stable anchor, atlas geometry, timing, alpha and continuity checks, comparison and background replacement dependencies. 

Revision 2: open /assets/nature/tree-v2.html from a local HTTP server. Both reference images inspected. Generated 148×124 indexed PNG displayed at 296×248; v1 retained. Comparison includes both candidates, original crop and overlay. Runtime cels sway upper tree while keeping bottom 64 rows fixed. Click tree or Release blossoms. No production integration or backdrop repair yet; crown, root and pixel density require visual acceptance.

Portal-side plant: independently generated and registered against the lab's 58×71 bounding box at (494,335). Open /assets/nature/plant-review.html for the original crop, animated sprite and ghosted overlay. 24 frames with fixed pot, leaf sway and click-triggered faster sway. Python alpha/bounds/continuity checks passed; browser and scene fidelity not verified. Greenhouse species and other individual plants remain queued. No shared files modified.
