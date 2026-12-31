import { PlaneRole, SurfaceTier } from "../scene/scene-model.mjs";

export class PlaneRenderer {
  #planes = new Map();

  constructor(sceneElement) {
    this.sceneElement = sceneElement;
  }

  register(record, element = null) {
    if (!record?.id || !Object.values(SurfaceTier).includes(record.tier) || !Object.values(PlaneRole).includes(record.role)) {
      throw new TypeError("Invalid scene plane");
    }
    const mounted = Object.freeze({ ...record, element });
    this.#planes.set(record.id, mounted);
    return mounted;
  }

  registerAll(records) {
    return records.map((record) => this.register(record));
  }

  get(id) {
    return this.#planes.get(id) || null;
  }

  list({ tier, role } = {}) {
    return [...this.#planes.values()].filter((plane) => (!tier || plane.tier === tier) && (!role || plane.role === role));
  }
}
