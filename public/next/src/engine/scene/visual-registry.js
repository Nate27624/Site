// Ordered visual entities. Mutable paint state is kept separate from registration.
// Coordinates remain the authored room-local box until layout transforms are applied.
export function createVisualRegistry() {
  const ordered = [];
  const byId = new Map();
  const byRoom = new Map();
  return {
    ordered,
    register(definition, runtime) {
      const {id, label, bounds, host, room = "unassigned"} = definition;
      if (typeof id !== "string" || !id || byId.has(id)) {
        throw new Error("Duplicate or invalid scene visual: " + id);
      }
      if (!Array.isArray(bounds) || bounds.length !== 4 ||
          !bounds.every(Number.isFinite) || bounds[2] <= 0 || bounds[3] <= 0) {
        throw new Error("Invalid visual bounds: " + id);
      }
      const record = Object.assign(runtime, {
        id,
        definition: Object.freeze({id, label, bounds: Object.freeze([...bounds]), host, room})
      });
      ordered.push(record);
      byId.set(id, record);
      if(!byRoom.has(room))byRoom.set(room,[]);
      byRoom.get(room).push(record);
      return record;
    },
    forRoom(room) {
      return [...(byRoom.get(room)||[])];
    },
    get(id) {
      return byId.get(id);
    }
  };
}
