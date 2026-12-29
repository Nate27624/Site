"""Bake exact stationary native upright and fallen shelf effects."""
import base64,hashlib,io,json,shutil,subprocess,sys,tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
out=Path(sys.argv[1]);m=json.loads((out/'world.json').read_text());assert m['shelves'] is True
with tempfile.TemporaryDirectory() as temp:
 r=Path(temp);shutil.copy2('assets/layered/realm-concept.webp',r/'realm-concept.webp')
 subprocess.run(['node_modules/.bin/esbuild','tools/bake_world_shelves.mjs','--bundle','--format=esm','--outfile='+str(r/'bake.js')],check=True)
 (r/'index.html').write_text('<!doctype html><script type="module" src="bake.js"></script>')
 s=server_for(r)
 try:
  with sync_playwright() as p:
   b=p.chromium.launch(channel='chrome');q=b.new_page();q.goto(f'http://127.0.0.1:{s.server_port}/')
   q.wait_for_function('window.shelfBake',timeout=20000);data=q.evaluate('window.shelfBake');b.close()
 finally:s.shutdown();s.server_close()
 meta={}
 for key,size in [('source',(66,131)),('atlas',(328,204))]:
  raw=base64.b64decode(data[key]);im=Image.open(io.BytesIO(raw)).convert('RGBA')
  assert im.size==size
  if key=='atlas':
   cells=[im.crop((i*82+1,1,i*82+81,203)) for i in range(4)]
   assert all(c.getchannel('A').getbbox() for c in cells)
   assert cells[0].tobytes()!=cells[1].tobytes() and cells[2].tobytes()!=cells[3].tobytes()
  name=f'shelf-{key}.png';(out/name).write_bytes(raw);meta[key]={'size':list(size),'sha256':hashlib.sha256(raw).hexdigest()}
 m['shelfAssets']=meta;(out/'world.json').write_text(json.dumps(m,indent=2)+'\n');print(meta)
