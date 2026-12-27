# Selected retained renderer candidate

**Scope:** the clean, opt-in candidate, not a change to live production and
not a certification of 60 FPS on the physical Windows laptop.

## Current verified runtime

[Integrated source 8e39e39b](https://github.com/Nate27624/Site/commit/8e39e39b5518e2ce8ed6828dbf813fd3d4e86b11)
builds runtime `9e637e1a0b70`, the earlier verified candidate.
The current pure-rotation registration correction builds `f16ed062daf1`. The subsequent
[paired release gate](DEVICE_GATE.md) and
[Friday readiness plan](WINDOWS_RELEASE_PLAN.md) add no runtime changes.
Clean work is on [performance/retained-clean-candidate](https://github.com/Nate27624/Site/tree/performance/retained-clean-candidate).
Production homepage and the previously shared short GPU trial remain pinned.

- One graph, one atlas, one ordered instanced WebGL draw. Preserve native
  pointer, accessible controls, original continuous waterfall flow, context
  loss and unsupported-accelerator fallback.
- Original source textures: immutable alpha bounds/crops tied to content
  fingerprints, canonical source placement where verified, style caching,
  staged atlas preparation, retained actual authored animation meshes.
- Compact 34-float quad descriptors rather than repeated six-vertex data.
  Exact matched integrated host workload reduced moving geometry transfer
  about 73%, but whole-world software-GL FPS and tails remain mixed.
- Exact prepared waterfall ribbons remove first-paint synchronous encoding
  (cold water paint about 565→14ms in a controlled host comparison).
  Prepared deck extension preserves original RGBA with negligible paint.
- Native painting remains the reference. Bounded partial uploads transfer
  only the conservatively changed pixels; localized feeding flight bounds
  preserve original koi and all interactions.
- One sharper 2.5M world-pixel budget regardless of operating system. The
  lower 1.8M/1.6M experiments noticeably softened fine art and did not
  demonstrate a reliable moving-workload improvement.
- Accelerated opt-in profile `scene-v2-sharp-gpu-composite`, exact
  software-correctness equivalent `scene-v2-sharp-gpu-composite-lab`.
  The old crop-lab alias is the same profile.

## Actual correctness and fidelity

The integrated artifact passed 70/70 unit checks (including the device-gate and
rotated-registration tests), staged production smoke, actual GL local pixel fixtures,
17 trusted room interactions, four fullscreen viewport/touch shapes and
actual context-loss/native fallback. Fullscreen and all authored motions
are retained. Build SHA256 of runtime JS:
`60709f8e2967feec11bfa03b01b881ef5b55f5fbe60c61fd7084d7ca5658a2e9`.

Latest same-live-pose actual 3840×1978 screen comparison:
bounded 2.5M world with pure rotation correction, mean 1.4221/255 and 3.748% pixels >10 (previous 1.4416/255 and 3.785%). A lab-only
7.59M world reduces these to .7865 and 1.580%, but triples world raster
work and still fails strict gate. CPU-friendly scene source backing on the earlier integrated bounded raster gave 1.3780/255 and 3.534%; also not a strict pass.
Close-ups attribute much remaining difference to subpixel edges,
wisteria and dome registration, and fine-art resampling. Native fallback
revealed every hidden source with no errors. Do not trade performance
for full 4K raster just to improve a synthetic image score.

## Hold rejected alternatives

No one-command GPU pacing, external worker patch transport, scissor/stencil
dirty framebuffer replay or preserved-default-buffer variants in the
selected runtime. They did not improve moving responsiveness reliably.
Research source remains at [a474152](https://github.com/Nate27624/Site/tree/a474152a7bb6140bcac42ee8e1f60d76683d1f75).
No blanket ambient throttling, disabled animations or separate OS products.
Codex portal optimization reduced source work but worsened callback pacing;
keep isolated. Native CSS waterfall overlay is retained after removal
diagnostic failed to improve actual movement tails.

The contiguous static-run diagnostic measured ~7.2% potential conservative
bounding-area savings on two viewport shapes, at ~2.61M/1.59M extra cached
pixels, before invalidation and memory overhead; no new framebuffer cache is
justified on this evidence alone.

The actual integrated-artifact scene backing trial improved moving world
submissions in all three hosted pairs (median 4.84→5.60/s), plus startup
and input tails. It is explicitly opt-in and merits physical feedback,
not an assumed universal default.

### Preferred isolated Windows ordinary-use candidate

[Prepared native cutouts](https://github.com/Nate27624/Site/tree/performance/prepared-cutouts-candidate)
at commit `a4e9433d747cce4d0f20317fe9854757708f05e4`
(runtime `383e47980e0d`) replaces seven compact-scene synchronous
source readbacks with a lossless verified prepared image set and
CPU-backed scene copy surfaces. Same shared renderer, same authored
motion and 2.5M pixel cap; native fallback remains intact.
Compared with the clean research candidate the moving result was
mixed, but the relevant comparison is the exact previously shared
GPU trial `57afa6454963`. Three matched hosted Linux ordinary
movement visits improved median submissions 3.98→5.65/s and
activation 17.41→9.46 s; fixed original-input p95 659→464 ms.

On a real hosted Windows OS with Chrome 159 forced to SwiftShader,
three ordinary moving pairs all improve throughput (median
1.53→2.15/s), source uploads/draw 1,027,821→409,258, and
activation 50.96→26.70 s. Two fixed-count pairs account for
all 120 original source events each, with source-input p95
992→488 ms; producer drift was materially unequal, so this does not
show isolated renderer latency. A calibrated repeat accepts only two
of six pairs; no conclusive isolated latency claim. [Windows evidence](https://github.com/Nate27624/Site/actions/runs/52078959958).
The actual Windows nested production/native fallback and forced
WebGL2 routes pass. This is not hardware Intel FPS certification.

Exact native tile/channel comparisons, 71 unit checks, 17 trusted
interactions, four device shapes, context loss and staged smoke
pass; full same-pose mean 1.3627/255 and 3.5023% >10, strict visual
gate remains open. First visible player arrived much earlier on
the Linux startup replay, but early-input source tails during load
were worse in both cold/warm comparisons. The Windows-specific
startup replay found valid cold and warm pairs activating earlier with
first player visible sooner, but multi-second callback gaps remain.
The strict actual Windows frozen native/retained gate failed at both
reported and compact DPI shapes; detailed foliage and monitor text soften.

Keep this as the preferred ordinary-use test, not an automatic
default or a physical-device performance claim. The clean branch
continues to hold common architecture plus experimental evidence;
other shader/cache/crop candidates are isolated or held.

## Release gate

No physical Windows claim from hosted software GL. Actual reference device
reported 29 FPS idle / 22 moving, high DPI Intel UHD D3D11, startup hitch.
The user prefers normal-use feedback instead of repeat profiling.
Use the device gate, independent trusted interactions, exact revision,
native visual fidelity and responsive actual hardware before promotion.
The new shared-site preview is deliberately separate from the existing
pinned live routes and requires authorization. Keep a rollback point.

Detailed historical steps and all results: [sprint evidence](SPRINT5_EVIDENCE.md),
[renderer architecture](RETAINED_GPU_ARCHITECTURE.md) and
[release plan](WINDOWS_RELEASE_PLAN.md).
