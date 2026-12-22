export class ActorRenderer {
  constructor({ sceneRenderer, resolveWorldDepth, selectOccluders, filterClipOccluders, applyCursorClip,
    applyActorMask, drawRailings, drawStairs, drawLegacyStairs, stairsEnabled }) {
    Object.assign(this, { sceneRenderer, resolveWorldDepth, selectOccluders, filterClipOccluders,
      applyCursorClip, applyActorMask, drawRailings, drawStairs, drawLegacyStairs, stairsEnabled });
  }

  render({ element, percentX, percentY, groundY = null, phaseOverride = false, support = null }) {
    const layer = this.sceneRenderer.actorLayer(element);
    const metrics = this.sceneRenderer.actorMetrics(element, layer, percentX, percentY, groundY);
    const { x, y, contactY, width, height } = metrics;
    const player = element.id === "cursor-bot";
    const pad = element.id === "visitor" || player ? Math.max(width, height) * 1.6 : 4;
    const world = this.resolveWorldDepth({ element, x, y, contactY, width, height, support });
    this.sceneRenderer.applyDepth(element, layer, world.renderDepth);

    const rect = { left: x - width / 2 - pad, right: x + width / 2 + pad,
      top: y - height - pad, bottom: y + height * 0.25 + pad };
    const active = this.selectOccluders({ element, x, y, contactY, rect, phaseOverride, support });
    const clipped = this.filterClipOccluders(active);
    if (player) this.applyCursorClip(layer, clipped, {
      left: x - width * 1.4, right: x + width * 1.4,
      top: y - height * 1.4, bottom: y + height * 0.5,
    });
    else this.applyActorMask(layer, clipped);

    const foregroundRect = { left: x - width * 0.75, right: x + width * 0.75,
      top: y - height * 1.4, bottom: y + height * 0.35 };
    this.drawRailings(layer, active, foregroundRect);
    if (this.stairsEnabled()) {
      const stairY = player ? y : contactY;
      const footY = player && element.dataset.drive === "roll" ? stairY + height * 0.175 : stairY;
      this.drawStairs(layer, x, stairY, foregroundRect, player ? world.stairDirection : null, footY);
      element.style.removeProperty("clip-path");
    } else {
      this.drawLegacyStairs(layer, active, {
        left: x - width * 0.55, right: x + width * 0.55,
        top: y - height, bottom: y + height * 0.22,
      });
    }
    layer.dataset.anchorX = x.toFixed(2);
    layer.dataset.anchorY = contactY.toFixed(2);
    layer.dataset.visualY = y.toFixed(2);
    return Object.freeze({ layer, active, ...metrics, renderDepth: world.renderDepth });
  }
}
