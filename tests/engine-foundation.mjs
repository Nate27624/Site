import assert from "node:assert/strict";
import { clearSegment, inPolygon, interpolateProfile, pointSegmentDistance, routeGraph } from "../legacy/engine/core/geometry.mjs";
import { createSceneModel, PlaneRole, SurfaceTier } from "../legacy/engine/scene/scene-model.mjs";
import { PlaneRenderer } from "../legacy/engine/render/plane-renderer.mjs";
import { ObjectAnimator, AnimationPolicy } from "../legacy/engine/animation/object-animator.mjs";

assert.equal(inPolygon([5, 5], [[0, 0], [10, 0], [10, 10], [0, 10]]), true);
assert.equal(inPolygon([15, 5], [[0, 0], [10, 0], [10, 10], [0, 10]]), false);
assert.equal(pointSegmentDistance([5, 3], [0, 0], [10, 0]), 3);
assert.equal(interpolateProfile(5, [[0, 10], [10, 20]]), 15);
assert.deepEqual(routeGraph({ a: [0, 0], b: [1, 0], c: [2, 0] }, [["a", "b"], ["b", "c"]], "a", "c"), ["b", "c"]);
assert.equal(clearSegment([0, 0], [2, 0], ([x]) => x < 1.5), false);

const object = { id: "console", animation: { idle: "blink", reaction: "scan", reducedMotion: AnimationPolicy.STATIC_WHEN_REDUCED } };
const model = createSceneModel({
  width: 100,
  height: 50,
  points: { a: [0, 0] },
  edges: [],
  floors: {},
  footprints: [],
  occluders: [{ name: "stair-near-rail", minX: 0, maxX: 10, minY: 0, maxY: 10, front: [[0, 10], [10, 10]] }],
  objects: [object],
});
assert.equal(model.planes[0].tier, SurfaceTier.STAIRS);
assert.equal(model.planes[0].role, PlaneRole.FOREGROUND);
assert.equal(model.objects[0].animation.reaction, "scan");

const planes = new PlaneRenderer({});
planes.registerAll(model.planes);
assert.equal(planes.list({ tier: SurfaceTier.STAIRS }).length, 1);

let triggered = 0;
const animator = new ObjectAnimator({ reducedMotion: { matches: false }, onTrigger: () => { triggered += 1; } });
animator.registerAll(model.objects);
assert.equal(animator.trigger("console", {}), true);
assert.equal(triggered, 1);
assert.throws(() => animator.register({ id: "broken", animation: { idle: "idle" } }), /idle and reaction/);

console.log("engine foundation assertions passed");
