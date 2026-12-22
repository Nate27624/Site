export class SceneRenderer {
  constructor({ sceneElement, mapWidth, mapHeight, planeRenderer, depth, actorLayers = new WeakMap() }) {
    this.sceneElement = sceneElement;
    this.mapWidth = mapWidth;
    this.mapHeight = mapHeight;
    this.planeRenderer = planeRenderer;
    this.depth = depth;
    this.actorLayers = actorLayers;
  }

  actorLayer(element) {
    let layer = this.actorLayers.get(element);
    if (!layer) {
      layer = document.createElement("div");
      layer.className = "actor-layer";
      layer.dataset.actor = element.id;
      element.before(layer);
      layer.append(element);
      this.actorLayers.set(element, layer);
    }
    return layer;
  }

  actorMetrics(element, layer, percentX, percentY, groundY = null) {
    const x = (percentX * this.mapWidth) / 100;
    const y = (percentY * this.mapHeight) / 100;
    const contactY = groundY ?? y;
    const width = (element.offsetWidth * this.mapWidth) / (layer.clientWidth || this.mapWidth);
    const height = (element.offsetHeight * this.mapHeight) / (layer.clientHeight || this.mapHeight);
    return Object.freeze({ x, y, contactY, width, height });
  }

  applyDepth(element, layer, renderDepth) {
    const zIndex = String(this.depth(renderDepth));
    element.style.zIndex = zIndex;
    layer.style.zIndex = zIndex;
    return zIndex;
  }
}
