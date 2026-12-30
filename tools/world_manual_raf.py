"""Readiness handshake for deterministic, manually stepped world renderers.

The integrated world publishes data-ready only after a successful actual
render. A test that holds RAF must let its own first queued callback run
before waiting on that attribute. The frozen baseline still publishes it
before drawing; both versions must render exactly one frame here.
"""

QUEUED = """() => {
    const canvas = document.querySelector('canvas');
    return !!canvas && !!window.world &&
      (canvas.dataset.boot === 'rendering' || canvas.hasAttribute('data-ready')) &&
      typeof window.worldReplayQueued === 'function' && window.worldReplayQueued();
}"""


def wait_manual_queue(page):
    # Poll in real time instead of using the RAF intercepted by the test.
    page.wait_for_function(QUEUED, polling=50)


def first_manual_frame(page, script="advanceFrames(1)", arg=None):
    wait_manual_queue(page)
    before = page.evaluate("world.frames")
    assert before == 0, ("unexpected pre-rendered frame", before)
    if arg is None:
        page.evaluate(script)
    else:
        page.evaluate(script, arg)
    page.wait_for_selector("canvas[data-ready]")
    after = page.evaluate("world.frames")
    assert after == before + 1, ("first scheduled render did not complete exactly once", before, after)
