"""Generate exact lossless kitchen rig startup art from the current renderer.

Run with Chromium/Playwright, not an independent reimplementation of the
artwork. Source remains authoritative, and the native diagnostic route can
still exercise its full extraction logic. This tool never changes deployment.
"""
from pathlib import Path
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import argparse, base64, json
from playwright.sync_api import sync_playwright
from kitchen_bake_integrity import write_provenance,write_full_provenance
from optimize_cache_png import recompress
from bake_kitchen_presentation import bake as bake_presentation

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

def bake(output, full=False):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            page=browser.new_page(viewport={'width':1344,'height':756},reduced_motion='reduce')
            source=(ROOT/'src/rooms/kitchen/kitchen-extraction.js').read_text()
            needle="return assembleKitchenRig(parts,base,room,owner,cachedOwner?'baked-owner':'native');"
            assert source.count(needle)==1
            # Capture before mountBistro intentionally removes the former
            # kitchen fittings and modifies the base. This leaves the source
            # and production execution path untouched.
            injected="""if(railMaterial){
  const width=2048,tiles=[{id:'$base',c:base},{id:'$room',c:room},...parts.map(p=>({id:p.id,c:p.sprite}))];
  const sorted=[...tiles].sort((a,b)=>b.c.height-a.c.height);
  let x=1,y=1,row=0;
  for(const item of sorted){
   if(x+item.c.width+1>width){x=1;y+=row+2;row=0;}
   item.box=[x,y,item.c.width,item.c.height];
   x+=item.c.width+2;row=Math.max(row,item.c.height);
  }
  const atlas=canvas(width,y+row+1),ctx=atlas.getContext('2d');
  ctx.imageSmoothingEnabled=false;
  for(const {c,box} of tiles)ctx.drawImage(c,box[0],box[1]);
  const hit=canvas(W,H),hg=hit.getContext('2d'),data=hg.createImageData(W,H);
  for(let k=0;k<owner.length;k++){
   data.data[k*4]=owner[k]&255;data.data[k*4+1]=owner[k]>>8;data.data[k*4+3]=255;
  }
  hg.putImageData(data,0,0);
  window.__bakedKitchen={
   atlas:atlas.toDataURL(),owner:hit.toDataURL(),
   metadata:{version:1,width:W,height:H,material:Object.fromEntries(['outline','face','glint'].map(k=>[k,railMaterial[k]])),tiles:Object.fromEntries(tiles.map(({id,box})=>[id,box])),
   parts:parts.map(({sprite,...part})=>part)}
  };
 }"""
            source=source.replace(needle,injected+'\n '+needle,1)
            page.route('**/src/rooms/kitchen/kitchen-extraction.js*',lambda route:route.fulfill(body=source,content_type='text/javascript'))
            errors=[]
            page.on('pageerror',lambda error:errors.append(str(error)))
            page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&perf=native&kitchen=native',wait_until='domcontentloaded')
            page.wait_for_function('!!window.__bakedKitchen',timeout=120000)
            result=page.evaluate('window.__bakedKitchen')
            assert not errors,errors
            output.mkdir(parents=True,exist_ok=True)
            for key in (('atlas','owner') if full else ('owner',)):
                data,_=recompress(base64.b64decode(result[key].split(',',1)[1]))
                (output/f'kitchen-rig-{key}.png').write_bytes(data)
            if full:(output/'kitchen-rig.json').write_text(json.dumps(result['metadata'],indent=2)+'\n')
            write_provenance(output)
            if full:
                write_full_provenance(output)
                bake_presentation(output)
            print('Baked',len(result['metadata']['parts']),'unchanged rig sprites.')
            browser.close()
    finally:
        server.shutdown();server.server_close()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--output',type=Path,default=ROOT/'assets/layered')
    parser.add_argument('--full',action='store_true',help='Also export the full sprite atlas and metadata for opt-in prepared mode')
    args=parser.parse_args()
    bake(args.output,args.full)
