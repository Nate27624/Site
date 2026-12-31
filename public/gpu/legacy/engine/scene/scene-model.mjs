export const SurfaceTier = Object.freeze({
  SKY: "sky",
  UPPER: "upper",
  STAIRS: "stairs",
  LOWER: "lower",
  AERIAL: "aerial",
  SCREEN: "screen",
});

export const PlaneRole = Object.freeze({
  ENVIRONMENT: "environment",
  BACKING: "backing",
  SURFACE: "surface",
  OBJECT: "object",
  FOREGROUND: "foreground",
  EFFECT: "effect",
  DEBUG: "debug",
});

function freezeRecord(record) {
  return Object.freeze({ ...record });
}

export function createSceneModel({ width, height, points, edges, floors, footprints, occluders, objects = [] }) {
  if (!(width > 0 && height > 0)) throw new TypeError("Scene dimensions must be positive");
  const planes = occluders.map((occluder) => freezeRecord({
    id: occluder.name,
    tier: /^stair-/.test(occluder.name) ? SurfaceTier.STAIRS
      : /^lab-|^basement-/.test(occluder.name) ? SurfaceTier.LOWER
      : SurfaceTier.UPPER,
    role: /rail|fascia/.test(occluder.name) ? PlaneRole.FOREGROUND : PlaneRole.OBJECT,
    bounds: freezeRecord({
      minX: occluder.minX,
      maxX: occluder.maxX,
      minY: occluder.minY,
      maxY: occluder.maxY,
    }),
    contactProfile: occluder.front,
  }));
  return Object.freeze({
    width,
    height,
    points: freezeRecord(points),
    edges: Object.freeze(edges.map((edge) => Object.freeze([...edge]))),
    floors: freezeRecord(floors),
    footprints: Object.freeze([...footprints]),
    planes: Object.freeze(planes),
    objects: Object.freeze(objects.map((object) => freezeRecord({
      ...object,
      animation: freezeRecord(object.animation),
    }))),
  });
}
