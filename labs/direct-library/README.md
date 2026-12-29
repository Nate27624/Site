# Library lantern vertical slice

From recovery 465a3e0416a4e32a55339a77a1b290f27d6ffcc1. Serve the repo
root with `python -m http.server 8000 --bind 127.0.0.1` and open
[the lab](http://127.0.0.1:8000/labs/direct-library/). Click the amber
lantern or press Enter to brighten it. Add `?native` for the matched
Canvas2D reference. No runtime manifest or homepage changes.

## Boundary

Load library.webp and library.json directly. Subtract (503,80) from the
authored boxes. Draw the arch, recess and lamp back to front by authored z.
Each body uses an integer atlas rectangle. registerLibrary supplies the
actual split effect callbacks from src/rooms/library/library.js. Feed
the same seconds and elapsed time since activation into both backends.
Map each gradient into its original nook coordinates and clip to the
owner. The WebGL shader evaluates falloff in those coordinates and blends
premultiplied RGBA. The native path uses paintRadialHalo. These are
alternative backends in separate navigations. No completed canvas enters
the GPU path. No room scheduler, second world graph or duplicated animation
state. The lab clocks the effects each callback instead of reproducing
the full site's scheduling policy.

For hits, decode the same immutable WebP once via ImageDecoder, retain
only the three source alpha rectangles (48,956 bytes), and pick front to
back with the compact native three-pixel tolerance and alpha >20.
The lamp wins over the recess where its body is opaque. Transparent
glow does not take hits. No rendering readback on input. The test uses
a miss then a trusted lamp click. This handles art ordering and hit
occlusion only. Player depth, shadows, shelf interaction, surrounding
art, editor, responsive scale, in-app browser and accessible site controls
are outside this isolated study. WebGL2 and ImageDecoder are prerequisites
for the GPU study. Native comparison also requires ImageDecoder.
Context loss stops the frame loop and restoration rebuilds the resources.

## Hosted Chromium check

Run `python tools/check_direct_library.py /usr/bin/chromium` from the
root with the repo Python requirements. [Raw measurements](results.json)
are from Linux Chromium 156 with SwiftShader requested, 640×700 DPR 1.
This tests the local lab entry point. No physical Windows or Mac evidence.

* Both backends use one 150×244 canvas (36,600 backing pixels, displayed
  at 300×488) and three page-wide drawable Chrome layers including UI.
  One 1024×224 RGBA8 GPU atlas (917,504 bytes), one texture upload at
  initialization and one per restoration. Zero texture uploads during
  motion. Each frame uses one instanced draw for six quads and one
  384-byte instance update. Canvas2D issues three body draws and three
  gradient fills. Driver-internal Canvas2D work was not measured.
* Eight equal poses include ambient changes and identical clock time with
  the lantern resting and just activated. The worst per-pose mean of the
  maximum premultiplied RGBA channel difference was 0.082/255. Peak 3/255.
  No pixel exceeded 10. This checks the isolated original atlas and
  authored light painters, not a full native homepage capture.
* Three-second callback windows in native, GPU, GPU, native order ran
  at 60.00, 60.00, 59.01, 60.00 Hz. p95 gaps were 16.7, 16.8, 16.8,
  16.7 ms. Worst GPU gap was 50 ms. Both GPU runs restored after forced
  loss and accepted another click. No page errors.
* This establishes direct consumption and close visual matching only.
  There was no demonstrated pacing win. Before expanding, measure many
  independently moving sprites at actual target resolution, with input,
  player occlusion and GPU presentation timing on physical devices.
