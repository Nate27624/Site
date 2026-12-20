"""Bake the existing authored furniture, without changing the source artwork.

Run the site via HTTP, then run with Pillow and Playwright installed.
SITE_URL can select a different local preview; SITE_CHROMIUM can override Chrome.
"""
from base64 import b64decode
from io import BytesIO
import os
from pathlib import Path

from PIL import Image
from playwright.sync_api import sync_playwright

dest = Path(__file__).resolve().parents[1] / "assets/layered/ready-v1"
dest.mkdir(exist_ok=True)
with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("SITE_CHROMIUM") or None)
    page = browser.new_page(viewport={"width": 1280, "height": 720})
    # Exercise the original runtime generator even when baked assets exist.
    page.route("**/assets/layered/ready-v1/*.webp", lambda route: route.abort())
    page.goto(os.getenv("SITE_URL", "http://127.0.0.1:8000/?scene=layered"))
    for name in ("sofa", "workstation", "desk-chair"):
        element = page.locator("#layered-" + name)
        page.wait_for_function("""id => {
            const im = document.getElementById('layered-' + id);
            return im?.complete && im.naturalWidth && /^(data:|blob:)/.test(im.src);
        }""", arg=name)
        data = element.evaluate("""async im => {
            const blob = await (await fetch(im.src)).blob();
            return await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onload = () => resolve(reader.result.split(',')[1]);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
            });
        }""")
        source = Image.open(BytesIO(b64decode(data))).convert("RGBA")
        path = dest / (name + ".webp")
        source.save(path, "WEBP", lossless=True, exact=True, method=6)
        with Image.open(path) as baked:
            assert baked.convert("RGBA").tobytes() == source.tobytes(), name
        print(name, source.size, path.stat().st_size)
    page.close()
    browser.close()
