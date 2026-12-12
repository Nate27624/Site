# Desk-chair v3

Independent generated 16-frame atlas, aligned to a common caster anchor. The stationary backing is enlarged to remove the former baked chair rather than fitting its silhouette. Click in the independent-world preview to hop, swivel once, face the monitors, and remain seated until moving away. Reduced motion bypasses the swivel. The actor uses the chair's seat support rather than sofa support. The source-art furniture animator cannot repaint the authored chair.

Visual acceptance remains required: inspect chair-free backing with world objects hidden, the first and last poses, and rider visibility through all directions. The backing is an approximate reconstruction; no real-scene browser verification was performed in this session.

## Deployment regression correction
The Pages allowlist omitted `swivel.png`, so the live independent-object renderer could not load the new chair despite a successful deployment. The runtime now falls back to the standalone static chair if the atlas is missing, and the workflow stages and checks the atlas. Browser acceptance checks actual screenshot pixel differences and the click-to-spin sequence; real-scene aesthetic acceptance remains separate.
