# Legacy engine boundaries (historical)

**Current architecture:** see [ARCHITECTURE.md](ARCHITECTURE.md). This document describes the older modular diagnostic renderer now under `legacy/engine/`.

The live homepage keeps its dependency-free static deployment, but rendering is now divided into browser ES modules under `engine/`.

## Runtime layers

1. `scene-model.mjs` describes canonical coordinates, navigation, surface tiers, render planes and interactive-object capabilities.
2. `geometry.mjs` contains pure polygon, profile, segment and route operations.
3. `PlaneRenderer` registers architecture and object planes without coupling them to an actor.
4. `SceneRenderer` owns actor containers, reference-space measurements and shared depth application.
5. `ActorRenderer` resolves one actor presentation against world objects, clipping geometry, independent rails and independent stairs.
6. `ObjectAnimator` owns the animation capability registry and routes object reactions independently of geometry and depth.

The current inline homepage remains the composition root while simulation, input, effects and asset extraction are migrated incrementally. New engine modules must not reach into those systems through globals; dependencies are passed to their constructors.

## Scene contracts

- A scene plane has an ID, surface tier, role, reference-space bounds and contact profile.
- Actor presentation contains visual position, ground contact, support object and movement mode. The actor renderer may change DOM presentation but not simulation state.
- Every interactive object must declare an idle capability, a reaction capability and reduced-motion behavior. A planned animation may begin as a calm or static placeholder, but the record must exist before the object is added to the live scene.
- Architecture is separated into upper surfaces, stairs, lower surfaces and foreground structures. Rail and stair pixels remain source-registered independent planes; floor-colored pixels must never be used as actor cutouts.

## Adding an object

Add its scene/object record first, including animation capabilities. Keep visible sprite ownership, hidden backing, footprint/contact depth and interaction behavior separate. Add actual-art browser coverage for its idle and reaction frames, then add the runtime asset to the Pages allowlist if it introduces a file.

The art labs remain diagnostic consumers for now. They should adopt these contracts only after the homepage interfaces have stabilized.
