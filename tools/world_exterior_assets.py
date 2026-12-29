"""Native citadel ripple and windmill textures, actual author/candidate proof."""
import base64,hashlib,io,json,shutil,subprocess,sys,tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
out=Path(sys.argv[1]);out.mkdir(parents=True,exist_ok=True);source=Path('assets/layered/realm-concept.webp')
with tempfile.TemporaryDirectory() as tmp:
 r=Path(tmp);shutil.copy2(source,r/source.name)
 subprocess.run(['node_modules/.bin/esbuild','tools/bake_world_exterior.mjs','--bundle','--format=esm','--outfile='+str(r/'bake.js')],check=True)
 (r/'index.html').write_text('<script type="module" src="bake.js"></script>')
 s=server_for(r)
 try:
  with sync_playwright() as p:
   b=p.chromium.launch(channel='chrome');q=b.new_page();q.on('pageerror',lambda e:print(e,flush=True));q.goto(f'http://127.0.0.1:{s.server_port}/');q.wait_for_function('window.exteriorBake',timeout=90000);d=q.evaluate('window.exteriorBake');b.close()
 finally:s.shutdown();s.server_close()
raw=base64.b64decode(d.pop('png'));im=Image.open(io.BytesIO(raw)).convert('RGBA');assert list(im.size)==d['size']
for name,(x,y,w,h) in d['tiles'].items():
 assert min(x,y)>=1 and x+w<im.width and y+h<im.height,name
for sample in d.pop('samples'):
 for name in ('native','atlas'):(out/f'{sample["kind"]}-{sample["i"]}-{name}.png').write_bytes(base64.b64decode(sample[name]))
(out/'exterior-atlas.png').write_bytes(raw)
d.update(sha256=hashlib.sha256(raw).hexdigest(),sourceSha256=hashlib.sha256(source.read_bytes()).hexdigest(),bytes=len(raw))
(out/'exterior-proof.json').write_text(json.dumps(d,indent=2)+'\n')
for kind in ('city','windmill'):
 r=[p for p in d['proof'] if p['kind']==kind];assert len(r)==48
 mean=max(p['mean'] for p in r);tail=max(p['over10'] for p in r);print(kind,'worst mean',mean,'tail',tail,flush=True);assert mean<1 and tail<.025,(kind,mean,tail)
