"""Offline native chair pose study: preserve the actual textured model."""
import base64,hashlib,io,json,shutil,subprocess,sys,tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
source=Path('assets/layered/prepared-furniture/desk-chair.png')
with tempfile.TemporaryDirectory() as temp:
 r=Path(temp);shutil.copy2(source,r/'desk-chair.png')
 subprocess.run(['node_modules/.bin/esbuild','tools/bake_world_desk.mjs','--bundle','--format=esm','--outfile='+str(r/'bake.js')],check=True)
 (r/'index.html').write_text('<!doctype html><script type="module" src="bake.js"></script>')
 s=server_for(r)
 try:
  with sync_playwright() as p:
   b=p.chromium.launch(channel='chrome');q=b.new_page();q.goto(f'http://127.0.0.1:{s.server_port}/')
   q.wait_for_function('window.deskBake',timeout=90000);data=q.evaluate('window.deskBake');b.close()
 finally:s.shutdown();s.server_close()
 assert len(data['proof'])==96
 tiles={}
 for name,b64 in data['sheets'].items():
  raw=base64.b64decode(b64);im=Image.open(io.BytesIO(raw)).convert('RGBA')
  assert im.size==(1932,1304),im.size
  for i in range(96):
   x=i%12*161;y=i//12*163;b=im.crop((x,y,x+161,y+163)).getchannel('A').getbbox()
   assert (name=='front' and not b) or (b and b[0]>=1 and b[1]>=1 and b[2]<=160 and b[3]<=162),(name,i,b)
  (out/f'desk-{name}.png').write_bytes(raw)
  tiles[name]={'size':list(im.size),'bytes':len(raw),'sha256':hashlib.sha256(raw).hexdigest()}
 for p in data['poses']:
  for k in ['reference','split']:(out/f'desk-{p["i"]}-{k}.png').write_bytes(base64.b64decode(p[k]))
 report={'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'count':96,'tiles':tiles,'proof':data['proof']}
 (out/'desk-proof.json').write_text(json.dumps(report,indent=2)+'\n')
 print('source',report['sourceSha256'],'sheet bytes',sum(v['bytes'] for v in tiles.values()),'worst split',max(x['split']['mean'] for x in data['proof']),'worst over10',max(x['split']['over10'] for x in data['proof']),'worst adjacent',max(x['adjacent']['mean'] for x in data['proof']))
