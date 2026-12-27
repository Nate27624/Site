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

## Candidate evidence at this handoff

The exact staged runtime is 33479cd5074f. It passed 65/65 unit programs,
the actual GL clipping/mask/shadow and partial texture pixel proof, the
immutable alpha/source crop proof and all 17 trusted scene interactions.
The real scene contained 12 direct art providers and 80 child nodes,
with 8.05M atlas pixels and two cropped static sources. The physical-size
same-pose check (3840×1978) measured mean difference 1.421/255 and 3.715%
of pixels over 10 against the exact native pose. This is comparable to
the prior sharper GPU preview, not a strict fidelity pass; after GL
context loss there were zero hidden native sources and no page errors.

The previously shared short `/try/` route had been deliberately restored
to native quality after the low-resolution preview, but the staged
production acceptance still required the old 800-pixel 2D batch. The
candidate corrects that outdated test to explicitly protect the native
route, fullscreen behavior and menu/pointer, instead of altering the
user-approved route. GPU fallback is tested separately on the selected
lab renderer.

Cleanup removes 518 lines of unselected experimental runtime and tools
from this branch; the GPU backend is 301 lines versus 414 in the full
research tree. The research branch retains the exact rejected algorithms
and their measurements. Neither branch changes the published user trial.

The clean staged build subsequently passed all four full-screen viewport
checks: 1366×768 DPR 1, 1536×791 DPR 2.5 (the Windows report's shape),
1920×720 DPR 1, and 390×844 DPR 3 touch. The canvas covered the entire
CSS viewport without scrollbars, turtle input worked, and GL context
loss restored native art. The corrected complete production build smoke
also passed its allowlist checks, native quality short route, layered
scene, preserved legacy route and kitchen lab. No physical-device FPS
is inferred from these hosted browser results.
