"""Bake exact source-local artwork previously extracted on startup."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from optimize_cache_png import recompress

SOURCES = [
    "src/engine/render/prepared-cutout-art.js",
    "assets/layered/realm-concept.webp",
    "assets/layered/accent-atlas.webp",
    "assets/layered/prepared-furniture/stair-rail-left.png",
    "assets/layered/stair-rail-right.webp",
]
p=argparse.ArgumentParser(description=__doc__);p.add_argument("--root",type=Path,default=Path(__file__).resolve().parents[1]);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
root=a.root.resolve();out=a.out.resolve();out.mkdir(parents=True,exist_ok=True)
server=server_for(root);url=f"http://127.0.0.1:{server.server_port}/prepared-cutouts-bake"
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch();page=browser.new_page();page.route(url,lambda route:route.fulfill(status=200,content_type="text/html",body="<html><body></body></html>"));page.goto(url)
        data=page.evaluate("""async()=>{
          const {preparedCutoutSpecs:specs,preparedCutoutSize:size,paintPreparedCutout,copyPreparedCutout}=await import('/src/engine/render/prepared-cutout-art.js');
          const source=new Map(),tiles=new Map(),atlas=Object.assign(document.createElement('canvas'),{width:size[0],height:size[1]}),g=atlas.getContext('2d');
          for(const [name,spec] of Object.entries(specs)){
            const images=[];for(const path of spec.sources){if(!source.has(path)){const image=new Image();image.src='/assets/'+path;await image.decode();source.set(path,image);}images.push(source.get(path));}
            const tile=paintPreparedCutout(name,images);const [x,y,w,h]=spec.box;if(tile.width!==w||tile.height!==h)throw Error('Unexpected tile dimensions '+name);
            tiles.set(name,tile);g.drawImage(tile,x,y);
          }
          const png=atlas.toDataURL('image/png'),image=new Image();image.src=png;await image.decode();
          const rows={};
          function pixels(tile){const c=Object.assign(document.createElement('canvas'),{width:tile.width,height:tile.height}),p=c.getContext('2d',{willReadFrequently:true});p.drawImage(tile,0,0);return p.getImageData(0,0,c.width,c.height).data;}
          for(const [name,tile] of tiles){
            const decoded=copyPreparedCutout(name,image),a=pixels(tile),b=pixels(decoded);
            let differentChannels=0,maxDelta=0;for(let i=0;i<a.length;i++){const d=Math.abs(a[i]-b[i]);if(d)differentChannels++;maxDelta=Math.max(maxDelta,d);}
            rows[name]={box:specs[name].box,sources:specs[name].sources,differentChannels,maxDelta};
          }
          return {size,tiles:rows,png:png.split(',')[1]};
        }""");browser.close()
finally:server.shutdown();server.server_close()
assert all(v["differentChannels"]==0 for v in data["tiles"].values()),data["tiles"]
native=base64.b64decode(data.pop("png"));png,rgba_sha=recompress(native);(out/"atlas.png").write_bytes(png)
with Image.open(out/"atlas.png") as im:assert im.mode=="RGBA" and list(im.size)==data["size"]
manifest={"sources":{s:hashlib.sha256((root/s).read_bytes()).hexdigest() for s in SOURCES},"asset":{"name":"atlas.png","nativeEncodedBytes":len(native),"encodedBytes":len(png),"rgbaSha256":rgba_sha,"sha256":hashlib.sha256(png).hexdigest(),**data}}
(out/"provenance.json").write_text(json.dumps(manifest,indent=2)+"\n");print(json.dumps(manifest,indent=2))
