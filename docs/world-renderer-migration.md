# Unified world renderer: design and validation

The current production world remains separate from the isolated candidate. The
candidate is one implementation for all browsers and does not require a
platform-specific build. The display is intentionally bounded to about 2.1
million backing pixels, independent of device pixel ratio. Preserve art
registration rather than continually rasterizing a large collection of DOM
surfaces.

## Runtime contract

* One Canvas2D presentation surface and one visible-world animation clock;
  no per-room frame loops or canvas readbacks.
* Lossless static artwork captured in the original painter order. The offline
  consolidation pass may reorder an immutable plate around an effect only
  when its alpha is zero over that effect's conservatively padded support.
* Native moving sprites reuse the original authored geometry and texture.
  Original interaction state and accessible keyboard targets remain separate
  from painter order, not separate renderer processes.
* A background document defers initialization until first visible activation,
  and parks its backing at one pixel while hidden. No animation-frame or game
  clock progression while parked. Restore state on activation.
* The same staged artifact is used by every hosted browser and viewport test.

## Candidate scope and remaining parity

| Original behavior | Candidate status |
| --- | --- |
| Avatar direction/depth, rail/sofa occlusion, pointer handoff, Daily Dive | Verified in candidate replays |
| Pond water, fish feeding/lingering, frog one-shot, turtle pose, blossom | Verified in candidate replays |
| TV power persistence, speaker interaction, disc loading and Wii bowling, beanbag, cat petting/sleep, both mugs | Verified in candidate replays |
| Mailbox, slow persistent 3D printer, original journal curl and book cascades | Verified in candidate replays |
| Desk chair original 360-degree texture and momentum, greenhouse chair exit | Verified in candidate replays |
| Kitchen stool pressure and exit, real local-time clock, celestial orrery | Verified individually; combined candidate under test |
| Exterior windmill/citadel ripples, telescope | Native asset proof in progress |
| Kitchen fridge/pans/drinks and lighting, other workshop/study/greenhouse and exterior moving details | Still to migrate or explicitly validate; do not claim full native feature parity |

A few pixels of resampling difference may be acceptable, but missing objects,
incorrect painter order, blurry assets and broken interactions are not. The
final route must pass the full regression and actual physical-device test
before promotion.

## Evidence and performance gates

Browser interaction tests use trusted input at 1536×791 DPR 2.5 and 709×775 DPR
2; mobile Daily Dive uses 390×844. Verify source bytes, exact native pose
registration, same-clock visual parity, and full versus dirty-frame
restoration. Capture/replay/hosted validation are separate jobs so a long
suite cannot cause an otherwise valid capture to be discarded.

Native headed Chrome ten-document tests open nine background tabs before
activation, then activate all ten and return to the first. Require visible
foreground rendering, one canvas, nine cold deferred or nine warm parked
background documents, and actual presented-frame traces. Report both
callback counts and browser-compositor presentation separately; neither
establishes physical display scanout. The 60 FPS target is a near-60 steady
rate (at least 58 movement FPS; p95 interval at most 20 ms, p99 at most
33.4 ms, worst at most 100 ms). Preserve individual failures rather than
averaging away tail stalls. For CPU headroom, take the union of renderer
main-thread task intervals, not the sum of overlapping inclusive trace
events. Use matched same-host comparisons and a minimal Canvas control to
identify noisy hosted environments. Hosted data never substitutes for the
user's Windows laptop or Mac.
