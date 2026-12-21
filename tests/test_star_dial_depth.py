"""The observatory pedestal is clipped behind the desk-side wall, not over it."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread

from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
server = ThreadingHTTPServer(('127.0.0.1', 0), partial(SimpleHTTPRequestHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
try:
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = browser.new_page(viewport={'width': 1500, 'height': 850})
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.wait_for_function("""()=>{
            const dial = document.querySelector('#layered-star-dial');
            if (!dial || dial.hidden) return false;
            const g = dial.getContext('2d');
            const pixel = (x,y) => g.getImageData(
                Math.floor((x-635)*dial.width/238), Math.floor((y-255)*dial.height/112), 1, 1
            ).data;
            // Keep the original blue rim up to the left edge of the wall.
            return pixel(822,312)[3] > 240 && pixel(822,312)[2] > pixel(822,312)[0]
                && pixel(831,312)[3] > 180
                && pixel(836,305)[3] === 0 && pixel(837,316)[3] === 0
                && pixel(745,326)[3] > 240;
        }""")
        browser.close()
finally:
    server.shutdown()
