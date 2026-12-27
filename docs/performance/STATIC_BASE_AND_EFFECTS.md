# Truly static room artwork and transparent effects

The first offline workshop pilot proved matching artwork, 17 to one
presentation surface, and localized dirty updates. It did **not** improve
steady Windows performance. 24 valid paired hosted Chrome visits showed
33.4 ms moving callback p95 in both arms. Windows median event-source p95
increased 29.8→36.3 ms cold and 26.3→37.2 ms warm. Compact also increased
35.5→38.1 / 35.1→38.5 ms. The compositor structural trace reduced quads per
draw 197.90→182.42 (7.8%), but software draw time stayed about 5.7 s across
the ~6.5 s trace and JS drawImage self cost rose 185→253 ms. The extra
redraw work consumed the compositor savings. Do not promote that pilot.

## Different architecture, not another native grouping experiment

1. Author each fixed object body separately from its moving effect while
   preserving the original source-over order. Bake **all** fixed bodies
   and independent fixed art into one image per room. Moving light, sweep,
   gear, foliage and pointer effects stay independent, tightly bounded.
2. Preserve foreground occlusion without repainting the static image:
   for each moving source D, precompute the composite fixed foreground F
   above that source. Correct D with Canvas2D `source-atop` of F before
   adding it to the transparent moving layer. A fully transparent F
   changes nothing; opaque foreground pixels remain visually unchanged.
   The overlay alpha remains D's alpha. The baked room base S already
   contains every fixed body, so **none of the fixed scene is redrawn**.
3. Group only moving effects where their bounds overlap or where presenting
   fewer surfaces wins in measurement. Use a small reusable scratch for
   a corrected effect; source-atop is a single compositing operation.
   No whole-scene readback, no pixel loops during animation, no new RAF.
4. Static art and moving masks must be generated offline. Keep authored
   hit/depth data and keyboard controls separate from presentation pixels.
   Use existing opacity/painter contract; retain original native path for
   editor and any layout geometry that invalidates baked registration.

## Exact premultiplied identity

Let F be all fixed foreground art above an effect D, and B the art below.
Source-over is (D + (1-D_a)B). Bake static pixels
(S=F+(1-F_a)B). The corrected effect
(C=F D_a+D(1-F_a)) is Canvas2D `source-atop` (F source, D destination).
It keeps alpha (D_a). Then (C+(1-D_a)S = F+(1-F_a)(D+(1-D_a)B)).
For multiple moving effects, apply their corrected images in original
painter order; this remains exact for translucent foreground and
transparent room edges. Tested 1,500 randomized interleaved stacks.
Browser rasterization and resampling can still create minor differences;
require actual matched-pose device screenshots at both high-DPI shapes.

## Current proof

Seven authored sources expose separate body/effect captures for the
existing frame and exact transforms without affecting the default draw
order: server rack, shelf, display, scope, workbench, tools and gear.
Together with seven existing immutable sources, fourteen fixed bodies
become eligible for one offline base. Printer housing and its interior
require a careful next split; moving ivy and puppy remain dynamic.
Prove body bytes invariant across poses and viewport shapes, independently
compose body/effect, check untouched seven static fingerprints and actual
trusted clicks. Then use these exact captured body/effect assets for an
offline base plus static-foreground correction feasibility test. Use
documented proof, don't call this an FPS fix until paired evidence and
the user's actual Windows ordinary-use test support that claim.
