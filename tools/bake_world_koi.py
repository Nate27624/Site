"""Bake the two native fish sprites once, in Chrome, into immutable atlases."""
import base64,hashlib,json,subprocess,sys
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
stage=Path(sys.argv[1]).resolve();root=stage/'test'
script=root/'bake-koi.js';entry=root/'bake-koi.html'
subprocess.run(['node_modules/.bin/esbuild','tools/bake_world_koi.mjs','--bundle','--format=esm','--outfile='+str(script)],check=True)
entry.write_text('<!doctype html><script type="module" src="bake-koi.js"></script>')
s=server_for(stage)
try:
 with sync_playwright() as p:
  browser=p.chromium.launch(channel='chrome')
  q=browser.new_page()
  q.goto(f'http://127.0.0.1:{s.server_port}/test/bake-koi.html')
  q.wait_for_function('window.koiSheets?.length===2')
  sheets=q.evaluate('window.koiSheets')
  data={}
  for name,b64 in zip(['orange-atlas','blue-atlas'],sheets):
   raw=base64.b64decode(b64);dest=root/'pond'/(name+'.png');dest.write_bytes(raw)
   im=Image.open(dest).convert('RGBA');assert im.size==(1568,480)
   # Every pose occupies its own guarded cell, without clipping or neighbor bleed.
   for j in range(128):
    x=j%16*98;y=j//16*60
    box=im.crop((x,y,x+98,y+60)).getbbox()
    assert box and box[0]>0 and box[1]>0 and box[2]<98 and box[3]<60,(name,j,box)
   data[name]={'size':list(im.size),'sha256':hashlib.sha256(raw).hexdigest(),'bytes':len(raw)}
  browser.close()
 manifest=root/'world.json';m=json.loads(manifest.read_text())
 assert m['pond'] and m['animals'] and m['ui']
 m['koiAtlas']=data;manifest.write_text(json.dumps(m,indent=2)+'\n')
 print(json.dumps(data,indent=2),flush=True)
finally:
 s.shutdown();s.server_close();script.unlink(missing_ok=True);entry.unlink(missing_ok=True)
