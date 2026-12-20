"""Real-art check for the pre-rendered startup art and its local fallback."""
from base64 import b64decode
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from io import BytesIO
import os
from pathlib import Path
from threading import Thread

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright


class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


root = Path(__file__).resolve().parents[1]
with ThreadingHTTPServer(("127.0.0.1", 0), partial(QuietHandler, directory=root)) as server:
    thread = Thread(target=server.serve_forever, daemon=True)
    thread.start()
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(executable_path=os.getenv("SITE_CHROMIUM") or None)
            outputs = []
            for fallback in (False, True):
                page = browser.new_page(viewport={"width": 1280, "height": 720})
                errors = []
                page.on("pageerror", lambda error: errors.append(str(error)))
                if fallback:
                    page.route("**/assets/layered/ready-v1/*.webp", lambda route: route.abort())
                page.goto(f"http://127.0.0.1:{server.server_port}/?view=full")
                page.wait_for_function("""() => {
                    const stage = document.querySelector('#layered-stage');
                    return stage.dataset.foundation === 'raw' &&
                        ['sofa','workstation','desk-chair'].every(id => {
                            const im = document.getElementById('layered-' + id);
                            return im.complete && im.naturalWidth > 0 && !im.hidden;
                        }) && !!document.querySelector('#arched-kitchen canvas[data-kitchen-part="gateway-stonework"]');
                }""")
                output = page.evaluate("""() => {
                    const art = ['sofa','workstation','desk-chair'].map(id => {
                        const im = document.getElementById('layered-' + id);
                        const canvas = document.createElement('canvas');
                        canvas.width = im.naturalWidth; canvas.height = im.naturalHeight;
                        canvas.getContext('2d').drawImage(im,0,0);
                        return {src: im.getAttribute('src'), pixels: canvas.toDataURL()};
                    });
                    return {art,parts:window.kitchenRig.parts.length};
                }""")
                assert output["parts"] > 100, output["parts"]
                if fallback:
                    assert all(item["src"].startswith("blob:") for item in output["art"])
                else:
                    assert all("/ready-v1/" in item["src"] for item in output["art"])
                outputs.append([item["pixels"] for item in output["art"]])
                assert not errors, errors
                page.close()
            for name, prepared, original in zip(("sofa", "workstation", "desk-chair"), *outputs):
                a, b = [Image.open(BytesIO(b64decode(src.split(",")[1]))).convert("RGBA")
                        for src in (prepared, original)]
                assert a.size == b.size and a.getchannel("A").tobytes() == b.getchannel("A").tobytes(), name
                # Browsers round premultiplied edge RGB when decoding WebP and
                # PNG. Preserve exact alpha and allow one display color step.
                for gray in (0, 255):
                    back = Image.new("RGBA", a.size, (gray, gray, gray, 255))
                    diff = ImageChops.difference(Image.alpha_composite(back, a), Image.alpha_composite(back, b))
                    assert all(high <= 1 for _, high in diff.getextrema()), name
            browser.close()
    finally:
        server.shutdown()
        thread.join()
print("Baked startup artwork preserves exact alpha and composited color within one step.")
