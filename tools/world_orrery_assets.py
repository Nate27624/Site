"""Offline native orrery atlas: compare eighty continuous authored phases."""
import base64,hashlib,io,json,shutil,subprocess,sys,tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True)
source=Path('assets/layered/accent-atlas.webp')
with tempfile.TemporaryDirectory() as tmp:
 r=Path(tmp);shutil.copy2(source,r/'accent-atlas.webp')
 subprocess.run(['node_modules/.bin/esbuild','tools/bake_world_orrery.mjs','--bundle','--format=esm','--outfile='+str(r/'bake.js')],check=True)
 (r/'index.html').write_text('<!doctype html><script type="module" src="bake.js"></script>')
 s=server_for(r)
 try:
  with sync_playwright() as p:
   b=p.chromium.launch(channel='chrome');q=b.new_page();q.goto(f'http://127.0.0.1:{s.server_port}/')
   q.wait_for_function('window.orreryBake',timeout=90000);d=q.evaluate('window.orreryBake');b.close()
 finally:s.shutdown();s.server_close()
raw=base64.b64decode(d.pop('png'));im=Image.open(io.BytesIO(raw)).convert('RGBA');assert list(im.size)==d['size']
for part in d['parts']:
 x,y,w,h=part['cell'];assert min(x,y)>=1 and x+w<im.width and y+h<im.height
 # No source cell touches a neighboring cell's guard.
 for yy in [y-1,y+h]:assert im.getchannel('A').crop((x-1,yy,x+w+1,yy+1)).getbbox() is None
(out/'orrery-atlas.png').write_bytes(raw)
for sample in d.pop('samples'):
 for name in ('native','atlas'):(out/f'orrery-{sample["i"]}-{name}.png').write_bytes(base64.b64decode(sample[name]))
d.update(sha256=hashlib.sha256(raw).hexdigest(),sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),bytes=len(raw))
assert len(d['proof'])==80
(out/'orrery-proof.json').write_text(json.dumps(d,indent=2)+'\n')
peak=max(r['mean'] for r in d['proof']);tail=max(r['over10'] for r in d['proof'])
print('Native orrery part atlas',d['size'],len(raw),'bytes; 80 phases mean',peak,'fraction >10',tail,flush=True)
assert peak<1.2 and tail<.035,(peak,tail)
