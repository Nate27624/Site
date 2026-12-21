"""Verify local contact lighting stays painted in normal and reduced-motion modes."""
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
        for motion in ('no-preference', 'reduce'):
            page = browser.new_page(viewport={'width': 1344, 'height': 756}, reduced_motion=motion)
            page.goto(f'http://127.0.0.1:{server.server_port}/')
            page.wait_for_function("""()=>{
                const pixel=(id,w,h,x,y)=>{
                    const c=document.querySelector('#layered-'+id);
                    return c.getContext('2d').getImageData(Math.floor(x*c.width/w),
                         Math.floor(y*c.height/h),1,1).data;
                };
                const garden=(x,y)=>pixel('garden-carpet',150,77,x,y);
                const portrait=(x,y)=>pixel('portrait',62,105,x,y);
                const lectern=(x,y)=>pixel('lectern',97,106,x,y);
                const seat=(x,y)=>pixel('lounge-beanbag',81,59,x,y);
                return garden(42,28)[0] > 145
                    && garden(76,48)[0] < garden(116,44)[0] - 25
                    && portrait(4,98)[3] > 70 && portrait(35,103)[3] > 110
                    && portrait(20,91)[3] === 0
                    && lectern(18,92)[3] > 35 && lectern(8,104)[3] === 0
                    && seat(43,54)[3] > 110 && seat(44,57)[3] < 70;
            }""")
            page.close()
        browser.close()
finally:
    server.shutdown()
