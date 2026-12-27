"""Bake the exact two authored CSS waterfall tiles offline, never at page startup."""
import argparse,base64,hashlib,json
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
root=a.root.resolve();a.out.mkdir(parents=True,exist_ok=True);server=server_for(root);url=f'http://127.0.0.1:{server.server_port}/waterfall-bake'
try:
 with sync_playwright() as pw:
  browser=pw.chromium.launch();page=browser.new_page()
  page.route(url,lambda route:route.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
  tiles=page.evaluate('''async()=>{const {paintFallRibbonTile}=await import('/src/rooms/pond/fall-ribbon-texture.js'),out=[];
   for(const veil of [true,false]){
    const source=paintFallRibbonTile(veil),data=source.toDataURL('image/png'),img=new Image();img.src=data;await img.decode();
    const copy=Object.assign(document.createElement('canvas'),{width:source.width,height:source.height}),g=copy.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0);
    const a=source.getContext('2d').getImageData(0,0,source.width,source.height).data,b=g.getImageData(0,0,copy.width,copy.height).data;let channels=0,max=0;
    for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d)channels++;max=Math.max(max,d);}
    out.push({name:veil?'waterfall-veil.png':'waterfall-streaks.png',width:source.width,height:source.height,channels,max,data:data.split(',')[1]});
   }return out;}''')
  browser.close()
finally:server.shutdown();server.server_close()
manifest={'source':'src/rooms/pond/fall-ribbon-texture.js','sourceSha256':hashlib.sha256((root/'src/rooms/pond/fall-ribbon-texture.js').read_bytes()).hexdigest(),'tiles':[]}
for tile in tiles:
 data=base64.b64decode(tile.pop('data'));file=a.out/tile['name'];file.write_bytes(data)
 with Image.open(file) as im:assert im.size==(tile['width'],tile['height']) and im.mode=='RGBA',(tile,im.mode)
 tile['sha256']=hashlib.sha256(data).hexdigest();tile['encodedBytes']=len(data);manifest['tiles'].append(tile)
 assert tile['channels']==0,tile
(a.out/'provenance.json').write_text(json.dumps(manifest,indent=2)+'\n');print(json.dumps(manifest,indent=2))
