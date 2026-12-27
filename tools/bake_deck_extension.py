"""Offline exact original lower-deck stone continuation."""
import argparse,base64,hashlib,json
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
root=a.root.resolve();a.out.mkdir(parents=True,exist_ok=True);server=server_for(root);url=f'http://127.0.0.1:{server.server_port}/deck-extension-bake'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch();page=browser.new_page();page.route(url,lambda route:route.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  data=page.evaluate('''async()=>{
   const {paintDeckExtension}=await import('/src/rooms/architecture/deck-extension-art.js');
   const original=new Image();original.src='/assets/layered/raw.webp';await original.decode();
   const tile=paintDeckExtension(original),png=tile.toDataURL('image/png'),img=new Image();img.src=png;await img.decode();
   const copy=Object.assign(document.createElement('canvas'),{width:tile.width,height:tile.height}),g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
   const a=tile.getContext('2d').getImageData(0,0,tile.width,tile.height).data,b=g.getImageData(0,0,copy.width,copy.height).data;
   let different=0,max=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d)different++;max=Math.max(max,d);}
   return {width:tile.width,height:tile.height,differentChannels:different,maxDelta:max,png:png.split(',')[1]};
  }''');browser.close()
finally:server.shutdown();server.server_close()
assert data['differentChannels']==0,data
png=base64.b64decode(data.pop('png'));name='deck-extension.png';(a.out/name).write_bytes(png)
with Image.open(a.out/name) as im:assert im.size==(377,46) and im.mode=='RGBA'
sources=['src/rooms/architecture/deck-extension-art.js','src/rooms/architecture/deck-stone-texture.js','assets/layered/raw.webp']
manifest={'sources':{s:hashlib.sha256((root/s).read_bytes()).hexdigest() for s in sources},'asset':{'name':name,**data,'encodedBytes':len(png),'sha256':hashlib.sha256(png).hexdigest()}}
(a.out/'provenance.json').write_text(json.dumps(manifest,indent=2)+'\n');print(json.dumps(manifest,indent=2))
