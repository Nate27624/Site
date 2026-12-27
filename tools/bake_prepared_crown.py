"""Capture the original authored observatory crown cap, verifying exact source pixels.

A bake succeeds only if stable warped cap RGBA is byte-identical for each density
across two viewport shapes and both motion preferences. This is a source
capture, not a screenshot or reimplementation of the artwork.
"""
import argparse
import base64
import hashlib
import json
import zlib
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--root",type=Path,required=True)
p.add_argument("--out",type=Path,required=True)
p.add_argument("--tiles",type=Path,required=True)
p.add_argument("--force-native",action="store_true",help="Bypass prepared runtime art when rebaking a candidate")
p.add_argument("--chrome-channel")
a=p.parse_args()
server=server_for(a.root.resolve());result={"artifact":artifact(a.root),"samples":[]}
captures={};full_captures={}
INIT="""(()=>{const put=CanvasRenderingContext2D.prototype.putImageData;window.crownCapCapture=null;CanvasRenderingContext2D.prototype.putImageData=function(data,...args){if(this.canvas.width===620&&this.canvas.height===104&&data.width===620&&data.height===104){window.crownCapCapture=new Uint8ClampedArray(data.data);}return put.call(this,data,...args);};})()"""
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],**({'channel':a.chrome_channel} if a.chrome_channel else {}))
        for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
            for profile in ("light","detail"):
                for motion in ("reduce","no-preference"):
                    page=b.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion=motion)
                    errors=[];page.on("pageerror",lambda e:errors.append(str(e)));page.add_init_script(INIT)
                    page.goto(f"http://127.0.0.1:{server.server_port}/?view=full&render={profile}&canvas2d=scene&input=frame&debug=1"+("&perf=native" if a.force_native else ""),wait_until="domcontentloaded",timeout=120000)
                    page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.realmVisualReady('dome-crown')&&s.accentAtlas?.complete&&s.accentAtlas.naturalWidth&&crownCapCapture}""",timeout=120000)
                    page.wait_for_timeout(300)
                    data=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),d=document.querySelector('#layered-dome'),c=document.querySelector('#layered-dome-crown'),r=d.getBoundingClientRect(),v=s.getBoundingClientRect(),l=document.querySelector('#layered-dome-lights');
                      const whole=c.getContext('2d').getImageData(0,0,c.width,c.height).data,encode=bytes=>{let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(str);};
                      return {bytes:encode(crownCapCapture),whole:encode(whole),size:[620,104],crownSize:[c.width,c.height],lightSize:[l.width,l.height],registration:[(r.left-v.left)*1344/v.width,r.width*1344/v.width],dome:d.currentSrc,accent:s.accentAtlas.currentSrc};}""")
                    raw=base64.b64decode(data.pop("bytes"));whole=base64.b64decode(data.pop("whole"));assert len(raw)==data["size"][0]*data["size"][1]*4
                    data.update(viewport=[w,h,dpr],profile=profile,motion=motion,errors=errors.copy(),rgbaSha256=hashlib.sha256(raw).hexdigest())
                    assert not errors,errors
                    old_full=full_captures.setdefault(profile,whole)
                    data.update(fullCrownRgbaSha256=hashlib.sha256(whole).hexdigest(),fullCrownDifferentChannels=sum(x!=y for x,y in zip(old_full,whole)),fullCrownMaxDelta=max(abs(x-y) for x,y in zip(old_full,whole)))
                    if profile in captures:
                        previous=captures[profile]
                        assert previous==raw,(profile, motion, w, sum(x!=y for x,y in zip(previous,raw)))
                    else:captures[profile]=raw
                    result["samples"].append(data);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2));print(data,flush=True);page.close()
        b.close()
    a.tiles.mkdir(parents=True,exist_ok=True)
    for profile,raw in captures.items():
        size=next(r["size"] for r in result["samples"] if r["profile"]==profile)
        image=Image.frombytes("RGBA",tuple(size),raw)
        path=a.tiles/(profile+".png");image.save(path,optimize=True)
        assert Image.open(path).convert("RGBA").tobytes()==raw
        payload=zlib.compress(raw,9);payload_path=a.tiles/(profile+".rgba.deflate");payload_path.write_bytes(payload);assert zlib.decompress(payload)==raw
        result.setdefault("tiles",{})[profile]={"file":path.name,"pngSha256":hashlib.sha256(path.read_bytes()).hexdigest(),"rgbaSha256":hashlib.sha256(raw).hexdigest(),"size":size,"payload":payload_path.name,"payloadSha256":hashlib.sha256(payload).hexdigest()}
    a.out.write_text(json.dumps(result,indent=2))
finally:
    server.shutdown();server.server_close()
