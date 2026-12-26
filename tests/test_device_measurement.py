"""Local-only physical-device report works on the actual staged application."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread
import json,os,subprocess,sys
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
with TemporaryDirectory() as tmp:
    output=Path(os.environ.get('REALM_BUILD_DIR',str(Path(tmp)/'site')))
    if not (output/'.realm-build').is_file():
        subprocess.run([sys.executable,str(ROOT/'tools/build_site.py'),'--output',str(output)],check=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(output)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch();page=browser.new_page(viewport={'width':1344,'height':756})
            errors=[];requests=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            page.on('request',lambda r:requests.append(r.url))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&measure=1',wait_until='domcontentloaded')
            run=page.get_by_role('button',name='Run 30-second performance test')
            run.wait_for(timeout=120000)
            page.wait_for_function("!document.querySelector('#realm-device-measurement button').disabled",timeout=120000)
            assert page.evaluate("globalThis.realmMeasurement.finished!==null&&!globalThis.realmMeasurement.timedOut")
            run.click()
            page.wait_for_function("!document.querySelector('#realm-device-measurement button').disabled",timeout=120000)
            with page.expect_download() as dl:page.get_by_role('button',name='Download local JSON report').click()
            report=json.loads(dl.value.path().read_text())
            print({k:v for k,v in report.items() if k!='environment'},flush=True)
            assert report['environment']['revision']==json.loads((output/'build-info.json').read_text())['revision']
            assert report['environment']['requestedFlags']=={'render':'light','measure':'1'},report['environment']
            assert report['environment']['preset']=='compact-prepared',report['environment']
            assert report['environment']['flags']['kitchen']=='prepared' and report['environment']['flags']['furniture']=='baked',report['environment']
            assert isinstance(report['environment']['graphicsProbe']['noMajorCaveatContext'],bool)
            assert report['startup']['completeMs']>0 and report['startup']['roomMs']>0 and not report['startup']['timedOut']
            assert report['startup']['sceneMs']>=max(report['startup'][key] for key in ('roomMs','furnitureMs','kitchenMs'))
            assert report['idle']['frames']['elapsedMs']>=14500 and report['movement']['frames']['elapsedMs']>=14500
            assert not report['idle']['backgrounded'] and not report['movement']['backgrounded'] and report['movement']['delivered']>0
            assert 'url' not in report and all(r.startswith(f'http://127.0.0.1:{server.server_port}') or r.startswith(('blob:','data:')) for r in requests)
            assert not errors,errors
            browser.close()
    finally:
        server.shutdown();server.server_close()
print('Local-only real-device measurement report exports startup, idle and movement metrics.')
