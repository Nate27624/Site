"""Capture the exact authoring-rail cache before proposing any prepared art.

The original timber cache rasterizes at density two independently of
the visible room density. This diagnostic records its actual native
Canvas2D source pixels, not a screenshot or parallel illustration.
"""
import argparse
import base64
import hashlib
import json
import zlib
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--root",type=Path,required=True);p.add_argument("--out",type=Path,required=True);p.add_argument("--tiles",type=Path,required=True);p.add_argument("--profile",choices=("light","detail","both"),default="both")
a=p.parse_args();server=server_for(a.root.resolve());result={"artifact":artifact(a.root),"samples":[]};canonical={}
INIT="""(()=>{const draw=CanvasRenderingContext2D.prototype.drawImage,seen=new WeakSet(),rows=window.staticRailCapture={garden:[],observatory:[]};
const specs={garden:[766,354,1205,258,383,177],observatory:[624,180,543,193,312,90]};
CanvasRenderingContext2D.prototype.drawImage=function(source,...args){
 const value=draw.call(this,source,...args);
 if(source instanceof HTMLCanvasElement&&args.length===4&&!seen.has(source))for(const [name,[w,h,x,y,ww,hh]] of Object.entries(specs)){
  if(source.width!==w||source.height!==h||args[0]!==x||args[1]!==y||args[2]!==ww||args[3]!==hh)continue;
  seen.add(source);const at=performance.now(),data=source.getContext('2d').getImageData(0,0,w,h).data;let str='';
  for(let i=0;i<data.length;i+=8192)str+=String.fromCharCode(...data.subarray(i,i+8192));
  rows[name].push({at,readbackMs:performance.now()-at,size:[w,h],bytes:btoa(str)});
 }
 return value;
};})()"""
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
  for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
   for profile in (("light","detail") if a.profile=="both" else (a.profile,)):
    page=b.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce");page.add_init_script(INIT)
    errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    page.goto(f"http://127.0.0.1:{server.server_port}/?view=full&render={profile}&canvas2d=scene&input=frame&debug=1",wait_until="domcontentloaded",timeout=120000)
    page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&staticRailCapture.garden.length&&staticRailCapture.observatory.length}""",timeout=120000)
    page.wait_for_timeout(250);data=page.evaluate("""()=>({rows:staticRailCapture,modes:document.querySelector('#layered-stage').preparedCutoutStats?.()??{},sources:[document.querySelector('#layered-stair-rail-left').currentSrc,document.querySelector('#layered-stair-rail-right').currentSrc]})""")
    for name,rows in data["rows"].items():
     for row in rows:
      raw=base64.b64decode(row.pop("bytes"));assert len(raw)==row["size"][0]*row["size"][1]*4
      row["rgbaSha256"]=hashlib.sha256(raw).hexdigest()
      reference=canonical.setdefault(name,raw);row["differentChannels"]=sum(x!=y for x,y in zip(reference,raw));row["maxDelta"]=max(abs(x-y) for x,y in zip(reference,raw))
    data.update(viewport=[w,h,dpr],profile=profile,errors=errors.copy());assert not errors,errors
    result["samples"].append(data);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2));print(data,flush=True);page.close()
  b.close()
 if all(r["differentChannels"]==0 for sample in result["samples"] for rows in sample["rows"].values() for r in rows):
  a.tiles.mkdir(parents=True,exist_ok=True)
  for name,raw in canonical.items():
   payload=zlib.compress(raw,9);p=a.tiles/(name+".rgba.deflate");p.write_bytes(payload);assert zlib.decompress(payload)==raw
   result.setdefault("tiles",{})[name]={"file":p.name,"encodedBytes":len(payload),"payloadSha256":hashlib.sha256(payload).hexdigest(),"rgbaSha256":hashlib.sha256(raw).hexdigest()}
  a.out.write_text(json.dumps(result,indent=2))
finally:server.shutdown();server.server_close()
