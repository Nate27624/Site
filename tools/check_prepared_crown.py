"""Check actual original crown pixels and native fallbacks for both densities."""
import argparse
import base64
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--baseline",type=Path,required=True);p.add_argument("--candidate",type=Path,required=True);p.add_argument("--out",type=Path,required=True);p.add_argument("--resume",action="store_true")
p.add_argument("--chrome-channel")
a=p.parse_args();servers={k:server_for(v.resolve()) for k,v in [("baseline",a.baseline),("candidate",a.candidate)]}
result={"artifacts":{k:artifact(v) for k,v in [("baseline",a.baseline),("candidate",a.candidate)]},"samples":[]}
if a.resume:
    prior=json.loads(a.out.read_text());assert prior["artifacts"]==result["artifacts"]
    result["samples"]=prior["samples"]
INIT="""(()=>{window.crownStripReads=0;const get=CanvasRenderingContext2D.prototype.getImageData;CanvasRenderingContext2D.prototype.getImageData=function(...args){if(this.canvas.width===620&&this.canvas.height===24&&args[2]===620&&args[3]===24)crownStripReads++;return get.apply(this,args);};})()"""
def visit(browser,name,w,h,dpr,profile,motion,case):
    page=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion=motion)
    page.add_init_script(INIT);errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    if case=="missing" and name=="candidate": page.route("**/assets/layered/prepared-crown/*.rgba.deflate*",lambda r:r.abort())
    if case=="noncanonical":
        page.add_init_script("""(()=>{const get=Element.prototype.getBoundingClientRect;Element.prototype.getBoundingClientRect=function(){const r=get.call(this);return this.id==='layered-dome'?new DOMRect(r.x+1,r.y,r.width,r.height):r;};})()""")
    query="&perf=native" if case=="native" else ""
    page.goto(f"http://127.0.0.1:{servers[name].server_port}/?view=full&render={profile}&canvas2d=scene&input=frame&debug=1{query}",wait_until="domcontentloaded",timeout=120000)
    page.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.realmVisualReady('dome-crown')&&s.accentAtlas?.complete&&s.accentAtlas.naturalWidth}""",timeout=120000)
    page.wait_for_timeout(300)
    data=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),c=document.querySelector('#layered-dome-crown'),bytes=c.getContext('2d').getImageData(0,0,c.width,c.height).data;let str='';for(let i=0;i<bytes.length;i+=8192)str+=String.fromCharCode(...bytes.subarray(i,i+8192));return {raw:btoa(str),width:c.width,height:c.height,mode:s.dataset.crownCapMode??'original',reads:crownStripReads,paint:s.roomProfile?.['dome-crown']};}""")
    image=base64.b64decode(data.pop("raw"));assert len(image)==data["height"]*data["width"]*4
    assert not errors,errors;data["errors"]=errors;page.close();return image,data
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],**({'channel':a.chrome_channel} if a.chrome_channel else {}))
        cases=[(1536,791,2.5,profile,motion,"normal") for profile in ("light","detail") for motion in ("reduce","no-preference")]
        cases += [(709,775,2,profile,motion,"normal") for profile in ("light","detail") for motion in ("reduce","no-preference")]
        cases += [(1536,791,2.5,"light","reduce",case) for case in ("missing","native","noncanonical")]
        for w,h,dpr,profile,motion,case in cases[len(result["samples"]):]:
            x,xmeta=visit(b,"baseline",w,h,dpr,profile,motion,case);y,ymeta=visit(b,"candidate",w,h,dpr,profile,motion,case)
            assert len(x)==len(y) and (xmeta["width"],xmeta["height"])==(ymeta["width"],ymeta["height"])
            delta=[abs(a-b) for a,b in zip(x,y)];total=0;over=0
            for i in range(0,len(x),4):
                rgb=[abs(x[i+j]*x[i+3]-y[i+j]*y[i+3])/255 for j in range(3)]+[abs(x[i+3]-y[i+3])]
                total+=sum(rgb);over+=max(rgb)>10
            row={"viewport":[w,h,dpr],"profile":profile,"motion":motion,"case":case,"baseline":xmeta,"candidate":ymeta,
              "differentChannels":sum(d>0 for d in delta),"maxDelta":max(delta),"premulMean":total/len(x),"premulOver10":over/(len(x)//4)}
            result["samples"].append(row);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2));print(row,flush=True)
            expected="prepared-raw" if case=="normal" else "native" if case=="native" else "native-fallback"
            if case=="normal" and (w!=1536 or profile!="light"):
                assert ymeta["mode"] in ("prepared-raw","native-fallback"),row
            else:assert ymeta["mode"]==expected,row
            assert xmeta["reads"]>=1,row
            if case=="normal":
                # If the asset isn't ready at first paint, native fallback
                # is deliberate; never delay a visible crown for the cache.
                assert ymeta["reads"]==0 if (w==1536 and profile=="light") else ymeta["reads"]<=1,row
            else: assert ymeta["reads"]>=1,row
            # Transparent RGB is not a visual difference; assess actual premultiplied pixels.
            assert row["premulOver10"]==0 and row["premulMean"]<.06,row
        b.close()
finally:
    for server in servers.values():server.shutdown();server.server_close()
