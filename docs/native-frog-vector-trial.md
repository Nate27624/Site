# Private native frog trial

Base 150b7f1cb3d68cb29a4930c6e39d352bfb4b5d34. No public route changes.
Opt in by building and opening the separate /test/frog.html. The default
normal entry still requests 53 slots. The isolated trial requests 56.
Hardware admission remains mandatory for the trial unless the explicit
software correctness build is made. Neither build is release-qualified.

## Build and test

Run at the repository root with esbuild 0.28.2 and dependencies installed.
Art staging needs libwebp and zlib 1.3.1 or 1.4. The pinned source checks
fail on a changed entry or changed manifest. Use fresh output directories.

    /usr/bin/python3 tools/frog_trial_art.py ../hardware
    python tools/frog_trial.py ../hardware
    python -m http.server 8000 --bind 127.0.0.1 --directory ../hardware

Use http://127.0.0.1:8000/test/frog.html and click the green frog on the
rock just right of the pond. The rock remains. Reload for another jump.

    /usr/bin/python3 tools/frog_trial_art.py ../software
    python tools/frog_trial.py ../software --software-test
    python tools/frog_trial_pixels.py ../software
    python tests/native-frog-vector.py ../software ../results
    node tests/native-frog-source.mjs

The browser test needs Chromium at /usr/bin/chromium, Playwright and Pillow.
Use --exact for a strict zero-delta assertion, expected to fail. For native
visibility tests serve ../software on loopback and run on a headed display

    node tests/frog-lifecycle.mjs http://127.0.0.1:8000/test/frog.html

## Rendering and evidence

This trial adapts the held source recorder and atlas inventory from 9b78b9a.
The original frog painter accepts an injectable Path constructor, defaulting
to Path2D. The shared pond update and hit priority still own the one-shot
state. Reduced motion skips directly to water. A repeated hit remains consumed
by the c75 pond controller and cannot restart the frog or feed the fish.
The existing scheduler advances simulated time at 60 Hz with 50 ms catch-up
cap. The 0.7 and 1.28 second boundaries use this clock. Wall time stretches
under heavy stalls and hidden time does not advance the actor.

Two original 40x36 images fit in vacant space on the two existing atlas
pages. Original vector operations run on the native WebGL2 backend in a
single 220x170 GPU-local target with stencil. That is 37,400 pixels and
187,000 nominal bytes at RGBA8 plus stencil8, before driver padding.
It renders only during flight/splash and is released when absent. No
animation frames are baked. The flight and splash remain in separate
authored painter slots. Turtle and three other held slots remain excluded.

The visual test uses trusted input and controls the existing frame callbacks
to match times. It subtracts the otherwise identical no-flight background.
The reference uses the original drawPondFrogFlight on its original 220x170
CSS plane over that same background. This isolates the frog, not all legacy
DOM layer interactions. Only the reference uses that second canvas.
At 1000x700 DPR 1 the direct vector trial (2754528) had an airborne peak
RGB delta of 165. The original-size GPU plane (51ee205) reduced it to 150.
Aligning projected edges (9784d10) reduced it to 40. The first splash
sample fell from 63 to 17. All five sampled moving poses still differ.
The GPU path evaluates polygon inclusion in the stencil fragment shader,
where the original Path2D rasterizer uses fractional coverage. A discarded
4x multisampling trial did not improve these pixels. Exact coverage and
sampling equivalence remain open. Do not infer physical FPS or parity.
