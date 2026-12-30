// Installed before navigation scripts. Observe a real RAF callback whose world
// frame counter advances. This is synchronous renderer completion, not actual
// compositor presentation or physical scanout.
(() => {
  const nativeRAF = window.requestAnimationFrame;
  const timing = window.startup = {
    frames: [], ready: null, firstRenderCompletedMs: null,
    firstRenderCallbackStartedMs: null, firstRenderRafTimestampMs: null,
    firstRenderCallbackDurationMs: null, framesBefore: null, framesAfter: null
  };
  function watchReady() {
    if (timing.ready === null && document.querySelector('canvas[data-ready]'))
      timing.ready = performance.now();
  }
  const observer = new MutationObserver(watchReady);
  observer.observe(document, {
    subtree: true, attributes: true, childList: true, attributeFilter: ['data-ready']
  });
  function sample(t) {
    if (timing.frames.at(-1) !== t) timing.frames.push(t);
  }
  // Heartbeat measures gaps across asset preparation and up to renderer
  // completion in both arms, regardless of how early data-ready appears.
  function heartbeat(timestamp) {
    if (timing.firstRenderCompletedMs !== null) return;
    sample(timestamp);
    nativeRAF.call(window, heartbeat);
  }
  function measuredRAF(callback) {
    // Preserve native validation of invalid callback arguments.
    if (typeof callback !== 'function' || timing.firstRenderCompletedMs !== null)
      return nativeRAF.call(window, callback);
    return nativeRAF.call(window, function(timestamp) {
      if (timing.firstRenderCompletedMs !== null)
        return Reflect.apply(callback, this, [timestamp]);
      const before = Number(window.world?.frames ?? 0);
      const begun = performance.now();
      // Do not claim completion if callback throws. Native scheduling and
      // cancellation semantics, callback receiver and timestamp are retained.
      const result = Reflect.apply(callback, this, [timestamp]);
      const completed = performance.now();
      const after = Number(window.world?.frames ?? 0);
      if (before === 0 && after >= 1) {
        sample(timestamp);
        timing.firstRenderCallbackStartedMs = begun;
        timing.firstRenderRafTimestampMs = timestamp;
        timing.firstRenderCompletedMs = completed;
        timing.firstRenderCallbackDurationMs = completed - begun;
        timing.framesBefore = before;
        timing.framesAfter = after;
        watchReady();
        // Leave any unrelated later wrappers alone; stop instrumenting RAF
        // once the one startup observation has been captured.
        if (window.requestAnimationFrame === measuredRAF)
          window.requestAnimationFrame = nativeRAF;
      }
      return result;
    });
  }
  window.requestAnimationFrame = measuredRAF;
  nativeRAF.call(window, heartbeat);
})();
