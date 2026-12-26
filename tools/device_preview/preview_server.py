"""Local-only side-by-side benchmark launcher for the v249 reference and candidate."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from urllib.parse import urlsplit
import webbrowser

root=Path(__file__).resolve().parent
for name in ('candidate','baseline'):
    if not (root/name/'index.html').is_file():
        raise SystemExit('Extract the complete preview ZIP first; '+name+' is missing.')

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_): pass

def bind(handler,start=8000):
    for port in range(start,8030):
        try:return ThreadingHTTPServer(('127.0.0.1',port),handler)
        except OSError:pass
    raise SystemExit('Could not open a local preview port.')

baseline=bind(partial(Quiet,directory=str(root/'baseline')),8001)
baseline_url=f'http://127.0.0.1:{baseline.server_port}/?scene=layered&view=full&measure=1'

class Candidate(Quiet):
    def do_GET(self):
        if urlsplit(self.path).path!='/compare':
            return super().do_GET()
        base=f'http://127.0.0.1:{self.server.server_port}/?view=full'
        page=f"""<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>PersonalRealm local comparison</title><style>body{{background:#191525;color:#e8dcca;font:17px system-ui;margin:40px auto;max-width:650px;padding:0 20px}}a{{display:block;color:#bce9ed;background:#28223a;border:1px solid #53536d;border-radius:12px;padding:14px;text-decoration:none;margin:10px 0}}a:hover{{background:#38304f}}p{{line-height:1.5}}small{{color:#c1aebd}}</style>
<h1>PersonalRealm · Windows comparison</h1><p>Run these one at a time in the same Chrome window and keep the tab visible. The original site artwork is unchanged. Each timed sample is 15 seconds idle plus 15 seconds automatic movement, with a downloadable local JSON report.</p>
<a href="{base}&measure=1"><b>1. Refactor candidate</b><br><small>Prepared compact rendering and startup diagnostics</small></a>
<a href="{baseline_url}"><b>2. Original v249 reference</b><br><small>Original renderer with the same local timing probe</small></a>
<a href="{base}&perf=native&measure=1"><b>3. Candidate with original preparation</b><br><small>Same render profile with optional compact defaults removed</small></a>
<a href="{base}&depth=watch&measure=1"><b>4. Candidate with simpler depth caching</b><br><small>Optional comparison, not the proposed default</small></a>
<a href="{base}">Explore the refactor candidate without diagnostics</a>
<p>Use the Back button between samples or reopen this comparison page. For warm startup reload the same test after it settles. Keep other preview tabs closed and leave the pointer still during the automated windows. Check the reports rather than comparing a single unusually slow load.</p><p><small>Only local loopback connections. The baseline and candidate use different ports to keep saved menu and TV state isolated. No telemetry is sent. This does not change the live website.</small></p></html>"""
        body=page.encode('utf-8')
        self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8')
        self.send_header('Content-Length',str(len(body)));self.end_headers();self.wfile.write(body)

candidate=bind(partial(Candidate,directory=str(root/'candidate')))
compare=f'http://127.0.0.1:{candidate.server_port}/compare'
print('Comparison menu: '+compare,flush=True)
print('Candidate measurement: '+f'http://127.0.0.1:{candidate.server_port}/?view=full&measure=1',flush=True)
print('Original v249 measurement: '+baseline_url,flush=True)
print('Press Ctrl+C to stop both local servers.',flush=True)
Thread(target=baseline.serve_forever,daemon=True).start()
webbrowser.open(compare)
try:candidate.serve_forever()
except KeyboardInterrupt:pass
finally:
    candidate.server_close()
    baseline.shutdown();baseline.server_close()
