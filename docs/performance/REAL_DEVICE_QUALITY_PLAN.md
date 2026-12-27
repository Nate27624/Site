# Real-device quality first: native rendering baseline

## Decision (2026-12-27 UTC)

The 800px bounded shared-world experiment had attractive controlled Windows
results, but failed the user's actual Mac experience: grainy image and
animations perceived at about one frame per second. This overrides
synthetic performance claims. It is not ready for release. The live
production homepage remains unchanged.

On the actual MacBook Air's ChatGPT in-app browser, the beta selected the
forced light shared renderer at CSS viewport 709×775, DPR2, with just
573×626 internal world pixels. A separate actual-device view using the
same staged source but native detail renderer rendered visibly sharper;
the FPS overlay reported 60 callbacks/s once settled and after pointer
movement. The user explicitly confirmed the sharper view looks much
better. Startup still had a 166ms observed callback gap. Do not claim
actual display presentation or physical Windows performance from this
callback overlay.

Keep the existing native render profile and full-detail artwork as a
hard visual baseline. This preview route no longer overrides the
browser's established native render profile, forces a low-resolution
world, or chooses CPU backing from partial context attributes. One
codebase and URL; experimental shared renderer stays available in
separate branches and explicit diagnostic routes, not the default.

## Next engineering priorities

1. Compare exact previous live and current native detail route on the
   user's actual Mac (normal window and narrow in-app orientation).
   Match visual quality, initial load, idle and ordinary movement.
   Use actual-device observations to reject regressions before a preview.
2. Audit native canvas/layer population and real paint writers. Eliminate
   redundant surfaces and full-area clears; retain static art at authored
   or display-appropriate quality. Do not trade all artwork fidelity for
   a smaller world canvas.
3. Separate genuinely static art from dynamic/reaction pixels. Experiment
   with a small number of depth-ordered retained art groups at native
   resolution, retaining exact interaction/occlusion controls, rather
   than repainting and scaling one full scene. Build-time static baking
   and source-specific dirty regions are preferable to per-frame copies.
4. Keep continuous ambient clocks and actual interaction motion; schedule
   decorative animation without post-input bursts. Only apply per-source
   cadence budgets where they do not visually degrade the scene.
5. Test native route in Windows Chrome, touch and Mac/other browser engines
   alongside actual art comparisons. If a path is faster only on a
   software-hosted lab but degrades either actual device, do not use it as
   the ordinary route. The existing physical Windows report remains the
   reference; do not require the user to rerun profiling.

The modular project structure, tests, exact asset provenance and
cross-browser diagnostics remain useful. Do not equate a green test or a
hosted 60 FPS sample with a satisfactory real experience.
