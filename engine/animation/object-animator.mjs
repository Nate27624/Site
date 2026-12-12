export const AnimationPolicy = Object.freeze({
  AMBIENT_AND_REACTION: "ambient-and-reaction",
  REACTION_ONLY: "reaction-only",
  STATIC_WHEN_REDUCED: "static-when-reduced",
});

export class ObjectAnimator {
  #objects = new Map();

  constructor({ reducedMotion, onTrigger }) {
    this.reducedMotion = reducedMotion;
    this.onTrigger = onTrigger;
  }

  register(definition) {
    if (!definition?.id || !definition.animation?.idle || !definition.animation?.reaction) {
      throw new TypeError("Every world object needs idle and reaction animation capabilities");
    }
    this.#objects.set(definition.id, Object.freeze({ ...definition, animation: Object.freeze({ ...definition.animation }) }));
  }

  registerAll(definitions) {
    definitions.forEach((definition) => this.register(definition));
  }

  trigger(id, context) {
    const definition = this.#objects.get(id);
    if (!definition) return false;
    if (this.reducedMotion.matches && definition.animation.reducedMotion === AnimationPolicy.STATIC_WHEN_REDUCED) return false;
    this.onTrigger(definition, context);
    return true;
  }

  get(id) {
    return this.#objects.get(id) || null;
  }

  list() {
    return [...this.#objects.values()];
  }
}
