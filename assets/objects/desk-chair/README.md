# Desk-chair v3

Independent generated 16-frame atlas, aligned to a common caster anchor. The stationary backing is enlarged to remove the former baked chair rather than fitting its silhouette. Click in the independent-world preview to hop, swivel once, face the monitors, and remain seated until moving away. Reduced motion bypasses the swivel. The actor uses the chair's seat support rather than sofa support. The source-art furniture animator cannot repaint the authored chair.

Visual acceptance remains required: inspect chair-free backing with world objects hidden, the first and last poses, and rider visibility through all directions. The backing is an approximate reconstruction; no real-scene browser verification was performed in this session.

## Deployment regression correction
The Pages allowlist omitted `swivel.png`, so the live independent-object renderer could not load the new chair despite a successful deployment. The runtime now falls back to the standalone static chair if the atlas is missing, and the workflow stages and checks the atlas. Browser acceptance checks actual screenshot pixel differences and the click-to-spin sequence; real-scene aesthetic acceptance remains separate.

## Main homepage integration (December 12)
The default homepage now uses the same authored chair and stationary chair-free patch as the world-object experiment, while leaving the other furniture and rails on their existing render paths. Use `?view=full` for normal inspection, `?view=full&chair=legacy` for a baseline comparison, and `?view=full&stairs=independent&objects=world&worldDebug=1` for the full independent-world experiment. Explicit sprite extraction review modes retain their original baseline. Moving away during rotation completes the spin and then releases the robot, even without a second pointer move. Reduced motion and missing-atlas fallback do not spin.
The preceding world-mode build passed its actual-art sprite review with 3,174 visible chair pixels and a completed click-to-spin sequence. New default-homepage, missing-atlas and pointer-release browser checks were added; check Actions for their results. Visual acceptance of backing seams and the rider in all poses is still required; no art was regenerated in this pass.

## Workstation backing V5
Refined the central desk fascia with consistent perspective-following panel joins, subtle plum shading and a cleaner kickboard. Softened reconstructed floor texture locally while retaining the native perimeter, original desk lip, monitor artwork and sprite registration. Exactly 7,222 interior pixels changed versus V4; all 440 perimeter pixels remain identical. The 16-frame chair atlas and seating behavior are unchanged. The desk fascia remains part of the stationary backing, not an independently depth-sorted desk. Review `?view=full&chair=hidden` and the normal scene; browser/deployment acceptance remains separate.
