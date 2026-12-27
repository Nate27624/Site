# Selected retained renderer candidate

**Scope:** the clean, opt-in candidate; not a live deployment and not
a certification of 60 FPS on the physical Windows laptop.

The one scene renderer uses its ordered retained graph, one atlas and
one normal WebGL presentation draw. Native pointer, accessible controls,
waterfall flow and context-loss fallback remain as before. The same
code and workload budget apply regardless of operating system.

## Keep

- Original native artwork; content-fingerprinted immutable alpha bounds
  and direct cropped texture uploads, rather than destructive resampling.
- Canonical source placement where independently verified, style caching,
  staged atlas preparation, and native source restoration.
- Retained original-texture animation meshes (12 sources, 80 child nodes)
  and bounded multi-region uploads for only the changed painted source
  pixels; retain the original authored motion clocks and interactions.
- The sharper 2.5M world-pixel budget. The lower 1.8M/1.6M experiments
  visibly softened rug detail, monitor edges and fine woodwork in the
  same-pose close-ups and did not demonstrate a sufficiently reliable
  moving-workload win.
- Accelerated candidate profile `scene-v2-sharp-gpu-composite`;
  equivalent software-correctness profile `scene-v2-sharp-gpu-composite-lab`
  (the old `crop-lab` name is an alias). No separate Mac/Windows products.

## Archive, don't ship

One-command GPU pacing, external worker patch transport, scissor/stencil
dirty framebuffer replay, and preserved-default-buffer experiments are
removed from this candidate's normal renderer and its test entry points.
They were useful to measure, but software-GL full-world tests did not
show a reliable responsiveness and animation-throughput improvement.
The complete source, exact tests and reproduction tools remain in
[the research branch at a474152](https://github.com/Nate27624/Site/tree/a474152a7bb6140bcac42ee8e1f60d76683d1f75);
raw evidence is preserved under `docs/performance/results/`.

## Acceptance gate

Build the exact allowlisted artifact. Run units, original-art pixel
proofs, genuine 17-interaction check, and cross-viewport fullscreen
coverage/fallback tests. Compare actual same-pose native artwork; the
strict pixel-difference gate is still open, so do not silently deploy.
The hosted software-GL runs measure workload and correctness, **not**
physical Intel-GPU FPS. The next device checkpoint is a simple Windows
Chrome user test of a verified preview, without asking for another
manual profiling report. The production homepage and already shared
Windows trial remain pinned.

Next engineering focus: first-time pond/height-dependent waterfall
preparation (water had a large startup paint spike), and the largest
remaining animated source transfers, using original cached art and
retained geometry rather than more display paths.
