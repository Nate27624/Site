# Native static device gate

The existing DEVICE_GATE.md requires an active WebGL2 world and is not a valid
gate for the intentional native static route. This independent harness leaves
that historical GPU gate intact. It uses the candidate's exact normal route, no
debug overlay, no forced GL and no freeze. It verifies 52 source owners, 35
prepared kitchen PNGs, five installed regions and 39 atlas views at desktop
width, original surfaces below 900px, and no duplicate GPU graph.

Use either exact immutable runtime 54121962511c (dual-platform lead) or
66848c480d9c (recovery candidate). The runner rejects a mismatched revision
or JavaScript/CSS hash before opening a browser, and checks consistent
browser and adapter signatures across independent sessions.
Build locally with the normal build entry point. When a suitable authorized
physical device is available, an engineering operator runs the following
automated comparison-free qualification (not a demand that Nate re-profile):

    python tools/native_device_gate.py --root candidate-site --expected-revision 66848c480d9c --out native-win.json --require-pass
    python tools/native_device_gate.py --root candidate-site --expected-revision 66848c480d9c --out native-mac.json --narrow --require-pass

Replace the expected revision if testing the original lead. A failing technical
check is nonzero with --require-pass; a successful technical gate still does not
certify the physical device.

Four fresh browser profiles, each cold/warm, 15 seconds parked then 15 seconds
trusted motion. Actual foreground stable Chrome is used without forced GPU or
software flags; the viewport is controlled, not a replacement for panel scanout.
Report exact artifact hashes, adapter/features, browser, native state, input
dispatch timing, startup and browser presentation metrics separately. The
technical gate requires owner continuity, no hidden/lost pointer, no errors,
startup readiness <=3s, worst startup interval <=100ms, pointer response <=150ms,
at least 58 browser presentations/s in every phase, p95 <=20ms, no gap >50ms,
and moving dispatch-to-next-presentation proxy p95 <=34ms. This proxy is not
input-to-photon latency. Trace overhead can affect pacing: inspect raw results,
and compare uninstrumented ordinary use before promotion.

A hosted run is a smoke/measurement only. It can never establish physical
qualification; the runner deliberately reports physicalDeviceVerified=false
even if technical pacing passes. Physical provenance and ordinary-use assessment
must be verified independently by the operator. The user has already supplied
Windows diagnostics; do not require that they repeat profiling. Ask only for
ordinary use feedback on an approved isolated URL. A bad visual experience or
noticeable lag overrides a green automated sample. Passing callback rate alone
is not proof of displayed 60 FPS.

The smoke workflow checks that the high and narrow branches collect actual
presentation events against the exact artifact. Its deliberately short sample
must fail the full technical protocol.
