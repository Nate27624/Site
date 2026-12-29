"""Prepare compact immutable original journal tiles; only offline canvases."""
import base64,hashlib,io,json,shutil,subprocess,sys,tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
out=Path(sys.argv[1]);m=json.loads((out/'world.json').read_text());assert m['journal'] is True
with tempfile.TemporaryDirectory() as temp:
 r=Path(temp);shutil.copy2('assets/layered/accent-atlas.webp',r/'accent-atlas.webp')
 subprocess.run(['node_modules/.bin/esbuild','tools/bake_world_journal.mjs','--bundle','--format=esm','--outfile='+str(r/'bake.js')],check=True)
 (r/'index.html').write_text('<!doctype html><script type="module" src="bake.js"></script>')
 s=server_for(r)
 try:
  with sync_playwright() as p:
   b=p.chromium.launch(channel='chrome');q=b.new_page();q.goto(f'http://127.0.0.1:{s.server_port}/')
   q.wait_for_function('window.journalBake',timeout=20000);data=q.evaluate('window.journalBake');b.close()
 finally:s.shutdown();s.server_close()
 assert data['keys']==list(range(1,64)),data['keys']
 assert len(data['proof'])==63 and all(x['alpha']==0 and x['premul']<=2 for x in data['proof']),data['proof']
 raw=base64.b64decode(data['png']);im=Image.open(io.BytesIO(raw)).convert('RGBA')
 assert im.size==(1360,1008),im.size
 for k in range(1,64):
  i=k-1;x=i%8*170;y=i//8*126
  box=im.crop((x,y,x+170,y+126)).getchannel('A').getbbox()
  assert box and box[0]>=1 and box[1]>=1 and box[2]<=169 and box[3]<=125,(k,box)
 m['journalAtlas']={'size':list(im.size),'sha256':hashlib.sha256(raw).hexdigest(),'poses':63,'maxAlphaError':max(x['alpha'] for x in data['proof']),'maxPremulError':max(x['premul'] for x in data['proof'])}
 (out/'journal-atlas.png').write_bytes(raw);(out/'world.json').write_text(json.dumps(m,indent=2)+'\n')
 print(m['journalAtlas'])
