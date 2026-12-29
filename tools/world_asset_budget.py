"""Assert actual decoded image dimensions from exact browser resource requests."""
import json,sys
from pathlib import Path
from urllib.parse import urlparse,unquote
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
root,out=map(Path,sys.argv[1:3]);s=server_for(root);rows=[]
try:
 with sync_playwright() as p:
  b=p.chromium.launch(channel='chrome')
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   q=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);q.goto(f'http://127.0.0.1:{s.server_port}/test/');q.wait_for_selector('canvas[data-ready]')
   r=q.evaluate("({pixels:world.pixels,resources:performance.getEntriesByType('resource').filter(x=>/\\.(png|webp)$/i.test(new URL(x.name).pathname)).map(x=>x.name)})")
   # UI favicons are separate DOM assets, not world texture residency.
   names=sorted({n for x in r['resources'] if (n:=unquote(urlparse(x).path).lstrip('/')).startswith(('test/','assets/layered/'))})
   assert not any(n.endswith(('desk-front.png','desk-rear.png','player-seated.webp','player-headings.webp'))for n in names),names
   assert 'test/desk-compact.png' in names and 'test/player-compact.webp'in names
   images=[]
   for n in names:
    f=root/n;assert f.is_file(),n
    with Image.open(f) as im:images.append({'path':n,'size':list(im.size),'pixels':im.width*im.height,'bytes':f.stat().st_size})
   pix=sum(im['pixels']for im in images);assert r['pixels']==pix,(r['pixels'],pix,names)
   rows.append({'viewport':[w,h,dpr],'actualRequestedImages':len(images),'decodedTexelBytes':4*pix,'compressedBytes':sum(i['bytes']for i in images),'images':images});out.write_text(json.dumps(rows,indent=2)+'\n')
   print(w,h,'actual loaded images',len(images),'decoded source texel bytes',4*pix,flush=True);q.close()
  b.close()
finally:s.shutdown();s.server_close()
