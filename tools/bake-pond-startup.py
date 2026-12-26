"""Regenerate the lossless pond stills from the procedural renderer.

Run with Playwright Chromium and Pillow installed.
"""
from pathlib import Path
import argparse
import base64
from io import BytesIO
from PIL import Image
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument("--output",type=Path,default=root/"assets/layered/pond-startup-v1.webp")
args=parser.parse_args()
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch()
 page=b.new_page(viewport={'width':1366,'height':900})
 def inject(route):
  script=(root/'src/rooms/pond/pond-art.js').read_text()
  needle=" prepareLilyPads(c);\n pool.style.opacity"
  assert needle in script
  script=script.replace(needle,""" prepareLilyPads(c);
 const sheet=document.createElement('canvas');sheet.width=560;sheet.height=448;
 const b=sheet.getContext('2d');
 b.drawImage(bank,0,0);b.drawImage(lilyPads,0,340);
 b.drawImage(fish[0],362,340);b.drawImage(fish[1],362,387);
 window.pondStartupBake=sheet.toDataURL();
 pool.style.opacity""",1)
  route.fulfill(body=script, content_type='application/javascript')
 page.route('**/assets/layered/pond-startup-v1.webp',lambda r:r.fulfill(status=404,body=''))
 page.route('**/src/rooms/pond/pond-art.js*',inject)
 page.goto(f'http://127.0.0.1:{server.server_port}/?view=full',wait_until='domcontentloaded')
 page.wait_for_function("window.pondStartupBake",timeout=60000)
 data=page.evaluate("window.pondStartupBake.split(',')[1]")
 with Image.open(BytesIO(base64.b64decode(data))) as image:
  image.save(args.output,lossless=True,quality=100,method=6,exact=True)
 b.close()
server.shutdown()
