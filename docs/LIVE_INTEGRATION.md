# Live scene integration

Primary review: https://nate27624.github.io/Site/art-lab/parallel.html?rough=1&focus=1

The default preview preserves the baked tree until a repaired backing is supplied. The opt-in rough mode uses traced canopy/trunk pixels and directional interpolation to estimate hidden scenery. It is a diagnostic, not artist-approved reconstruction. Tree v2 is selected by default, with v1 selectable; the generated windmill rotor uses the existing mast until a complete patch arrives. The homepage is unchanged.

## Reconstruction handoff

Commit only registered PNGs into these reserved paths on main (or coordinate integration of the relevant branch):
- `art-lab/parallel-assets/repairs/tree.png`: 320 x 270, native top-left (0,380); remove baked trunk and canopy, reconstruct terrace/sky and retain any foreground that does not need separate depth.
- `art-lab/parallel-assets/repairs/windmill.png`: 155 x 130, native top-left (115,0); remove old blades and mast, retain roof/sky.

Pages explicitly stages those two optional files when present. The preview auto-loads valid dimensions and prioritizes supplied patches over experimental repair. A local PNG import works before committing. Use Repaired background only, Original, Replacement, and Diagnostic overlay for acceptance. Original/background/animation views must be inspected before migration to homepage.

Tree anchor (7,394), display 296 x 248; windmill rotor hub (180,50), 96 x 96; mast origin (174,45), 12 x 77. All use native scene coordinates. Foreground railing separation and final depth are still outstanding; do not claim production acceptance.

Next: integrate scene-agent artist reconstruction; test browser screenshots and layering, then extend to lounge and orrery.
