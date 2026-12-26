"""Compare incremental dirty-region clip replay against full canvas redraw."""
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
import json,os
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
root=Path(__file__).resolve().parent
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        b=p.chromium.launch()
        for hint in (False,True):
            page=b.new_page()
            errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.goto(f'http://127.0.0.1:{server.server_port}/canvas-oracle.html')
            page.wait_for_function('window.oracleReady')
            result=page.evaluate('([frames,hint,projected])=>window.runOracle(frames,hint,projected)',[int(os.getenv('FRAMES','100')),hint,os.getenv('MODE','projected' if os.getenv('PROJECTED','0')=='1' else 'clip')])
            print(json.dumps({'readHint':hint,**result,'errors':errors}),flush=True)
            assert not errors
            page.close()
        b.close()
finally:
    server.shutdown();server.server_close()
