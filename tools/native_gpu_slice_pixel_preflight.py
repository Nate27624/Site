#!/usr/bin/env python3
"""Short fixed visual diagnostic only; no frame timing or software-GPU workload."""
import base64
import functools
import hashlib
import io
import json
import math
import re
import subprocess
import sys
import zipfile
from pathlib import Path, PurePosixPath
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for

ARCHIVE_SHA = "7b0aa87147a9c9b0e091a80fbd7d3b1610c1cb7b0050e27f8262d7d218024034"
MANIFEST_SHA = "bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"
WORLD_SHA = "d7a2b6f2e157de436f6c8ed95eeffc232a30b79e6a1022f877d803ef2e3098a0"
MAP_SHA = "2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0"
ASSET_SHA = "7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
SOURCE = "c75cf3221d10c9365889d8c5d1638bd71c513ec4"
ROI = (52, -3.015625, 99, 127)  # unchanged verification ROI
APRON = 4  # backing pixels, render support only
SUPPORT_ENVELOPE = (39, -16, 164, 135)
PREFIX = "_stage/candidate/"
NEW_FILES = {"test/gpu-slice-entry.js", "test/gpu-slice-preflight.js", "test/gpu-slice-fixture.html", "test/gpu-slice-preflight.html"}
sha = lambda b: hashlib.sha256(b).hexdigest()

FIXTURE = """<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1">
<style>html,body{background:#101829;margin:0;height:100%;overflow:hidden}canvas{display:block;width:100%;height:100%;touch-action:none}</style><div id=holder></div>
<script type=module>
import {attachSliceFixture} from './gpu-slice-entry.js';
const arm = new URLSearchParams(location.search).get('arm') || 'canvas';
window.sliceDiagnostic = attachSliceFixture(document.querySelector('#holder'), {arm,fixed:true,report:msg=>window.sliceLast=msg});
window.sliceBoot = await window.sliceDiagnostic.reconcile();
</script>"""
PREFLIGHT = """<!doctype html><meta charset=utf-8><title>GPU capability only</title><canvas width=1 height=1></canvas>
<script type=module>
import {slicePreflight} from './gpu-slice-preflight.js';
const q = slicePreflight(document.querySelector('canvas'));
window.sliceCapability={ok:q.ok,reason:q.reason??null,renderer:q.renderer??null};
if(q.ok)q.gl.getExtension('WEBGL_lose_context')?.loseContext();
</script>"""

def prepare(archive, root):
    data = archive.read_bytes()
    assert sha(data) == ARCHIVE_SHA, "Stage archive SHA mismatch"
    root.mkdir(parents=True, exist_ok=False)
    with zipfile.ZipFile(io.BytesIO(data)) as z:
        prov = json.loads(z.read("_stage/provenance.json"))
        assert prov["source"] == SOURCE and not prov["releaseGatePass"] and not prov["physicalDeviceVerified"]
        p = prov["stages"]["candidate"]
        assert (p["manifest"],p["bundle"],p["assets"],p["map"]) == (MANIFEST_SHA,WORLD_SHA,ASSET_SHA,MAP_SHA)
        manifest = z.read(PREFIX+"stage.sha256")
        assert sha(manifest)==MANIFEST_SHA
        original={}
        for row in manifest.decode().splitlines():
            digest,name=row.split("  ",1)
            assert re.fullmatch(r"[a-f0-9]{64}",digest) and name.startswith("stage/")
            rel=name[len("stage/"):]
            path=PurePosixPath(rel)
            assert not path.is_absolute() and ".." not in path.parts and "\\" not in rel and ":" not in rel
            assert rel not in original
            binary=z.read(PREFIX+name)
            assert sha(binary)==digest,rel
            dest=root.joinpath(*path.parts)
            dest.parent.mkdir(parents=True,exist_ok=True)
            dest.write_bytes(binary)
            original[rel]=digest
        names={n[len(PREFIX+"stage/"):] for n in z.namelist() if n.startswith(PREFIX+"stage/") and not n.endswith("/")}
        assert names==set(original) and len(original)==85
        assert original["test/world.js"]==WORLD_SHA and original["test/world.json"]==MAP_SHA
    for source,dest in [("labs/world/native-gpu-slice-entry.js","test/gpu-slice-entry.js"),("labs/world/native-gpu-slice.js","test/gpu-slice-preflight.js")]:
        assert dest not in original
        # npm's local pinned binary, no npm registry fallback.
        subprocess.run(["node","--input-type=module","-e",'import {build} from "esbuild"; await build({entryPoints:[process.argv[1]],bundle:true,format:"esm",outfile:process.argv[2]});',source,str(root/dest)],check=True)
    (root/"test/gpu-slice-fixture.html").write_text(FIXTURE, encoding="utf-8")
    (root/"test/gpu-slice-preflight.html").write_text(PREFLIGHT, encoding="utf-8")
    assert verify(root,original)
    return original

def verify(root,original):
    files={p.relative_to(root).as_posix():sha(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
    assert set(files)==set(original)|NEW_FILES, sorted(set(files)^set(original)^NEW_FILES)
    assert all(files[n]==h for n,h in original.items()),"Original stage changed"
    return files

def verify_support(root):
    """Fail closed if the c75 padded world envelope has extra contributors."""
    m=json.loads((root/"test/world.json").read_text(encoding="utf-8"))
    left,top,right,bottom=SUPPORT_ENVELOPE
    effects=[];plates=[]
    for band,slots in m["painterBands"].items():
        for slot in slots:
            if "effect" in slot:
                name=slot["effect"];x,y,w,h=m["boxes"][name]
                if x<right and x+w>left and y<bottom and y+h>top:
                    effects.append((band,name))
            else:
                name=slot["plate"]
                _,l,t,r,b=next(v for v in m["layers"] if v[0]==name)
                with Image.open(root/f"test/{name}.webp") as im:
                    # Guard actual authoring texels around interpolation support.
                    a=max(0,math.floor(1.5*(left+28)-l)-2)
                    c=max(0,math.floor(1.5*(top+53)-t)-2)
                    d=min(im.width,math.ceil(1.5*(right+28)-l)+2)
                    e=min(im.height,math.ceil(1.5*(bottom+53)-t)+2)
                    if a<d and c<e and im.convert("RGBA").crop((a,c,d,e)).getchannel("A").getbbox():
                        plates.append((band,name))
    assert effects==[("house","windmill")],effects
    assert plates==[("base","base-0"),("base","base-consolidated-0")],plates
    return dict(envelope=SUPPORT_ENVELOPE,sourceTexelGuard=2,plates=plates,effects=effects,sky=True)

def encode_png(uri):
    assert uri.startswith("data:image/png;base64,"),uri[:40]
    return Image.open(io.BytesIO(base64.b64decode(uri.split(",",1)[1]))).convert("RGBA")

def expected_geometry(w,h,dpr):
    assert all(math.isfinite(v) and v>0 for v in (w,h,dpr)),"Invalid viewport"
    density=min(dpr,math.sqrt(2100000/max(1,w*h)))
    bw,bh=max(1,math.floor(w*density)),max(1,math.floor(h*density))
    unit=min((w-2*min(26,max(8,w*.012)))/1344,h/862)
    assert unit>0,"Invalid projection"
    left,top=(w-1344*unit)/2,(h-756*unit)/2
    projection=(bw/w*unit,bh/h*unit,bw/w*left,bh/h*top)
    sx,sy,ox,oy=projection
    x,y,rw,rh=ROI
    # Same floor/ceil verification pixels as previous strict RED run. Reject
    # out-of-view geometry rather than shrinking its verification ROI.
    box=(math.floor(sx*x+ox),math.floor(sy*y+oy),math.ceil(sx*(x+rw)+ox),math.ceil(sy*(y+rh)+oy))
    l,t,r,b=box
    assert 0<=l<r<=bw and 0<=t<b<=bh,"Whole verification ROI must remain visible"
    render_box=(max(0,l-APRON),max(0,t-APRON),min(bw,r+APRON),min(bh,b+APRON))
    rl,rt,rr,rb=render_box
    world=((rl-ox)/sx,(rt-oy)/sy,(rr-ox)/sx,(rb-oy)/sy)
    a,c,d,e=SUPPORT_ENVELOPE
    assert world[0]>=a and world[1]>=c and world[2]<=d and world[3]<=e,"Slice apron escapes proven c75 support"
    return dict(width=bw,height=bh,unit=unit,left=left,top=top,projection=projection,box=box,renderBox=render_box,renderWorld=world)

def metrics(a,b):
    assert a.mode==b.mode=="RGBA" and a.size==b.size
    d=ImageChops.difference(a,b)
    max_channel=functools.reduce(ImageChops.lighter,d.split())
    hist=max_channel.histogram()
    count=a.width*a.height
    nonzero=count-hist[0]
    peak=max(i for i,v in enumerate(hist) if v)
    cumulative=0
    p99=next((i for i,v in enumerate(hist) if (cumulative:=cumulative+v)>=math.ceil(.99*count)),255)
    over5=sum(hist[6:])
    bbox=max_channel.point(lambda x:255 if x>5 else 0).getbbox()
    return dict(size=a.size,peak=peak,p99=p99,changed=nonzero,over5=over5,over5BBox=bbox,alphaPeak=d.getchannel("A").getextrema()[1],passGate=peak<=5),max_channel

# Two primary viewports, real desktop resize within context and both prefs.
# All pose inputs fixed and intentional; only 18 poses, not the 720-frame proof.
CASES=[
 ("desktop",1536,791,2.5,[
  ("base",0,None,-math.pi*.75,"no-preference",None),
  ("overlap",.333333333,[80,85],0,"no-preference",None),
  ("blade-turn",1.533333333,[100,95],math.pi/4,"no-preference",None),
  ("blink-one",4.8*.43,[110,100],math.pi/2,"no-preference",None),
  ("blink-two",4.8*.89,[132,108],-math.pi/2,"no-preference",None),
  ("later",8.933333333,[70,80],math.pi,"no-preference",None),
  ("reduced",5.7,[95,90],.45,"reduce",None),
  ("reduced-rest",0,None,0,"reduce",None),
  ("resized",2.333333333,[120,105],-1.2,"no-preference",(1439,811)),
  ("resized-rest",7.9,None,0,"no-preference",(1439,811)),
 ]),
 ("compact",390,844,1.5,[
  ("base",0,None,0,"no-preference",None),
  ("overlap",.733333333,[80,85],0,"no-preference",None),
  ("blade-turn",1.933333333,[100,95],math.pi/4,"no-preference",None),
  ("blink-one",4.8*.43,[110,100],math.pi/2,"no-preference",None),
  ("blink-two",4.8*.89,[132,108],-math.pi/2,"no-preference",None),
  ("later",10.2,[70,80],math.pi,"no-preference",None),
  ("reduced",5.7,[95,90],.45,"reduce",None),
  ("reduced-rest",0,None,0,"reduce",None),
 ]),
]

def config_browser(pw):
    # Real visible browser in a hosted session; do not force software or
    # acceleration flags. No performance phase in this workflow.
    return pw.chromium.launch(channel="chrome",headless=False)

def preflight(browser,base):
    p=browser.new_page(viewport={"width":320,"height":240})
    errs=[]
    p.on("pageerror",lambda e:errs.append(str(e)))
    try:
        p.bring_to_front()
        p.goto(base+"/test/gpu-slice-preflight.html")
        p.wait_for_function("window.sliceCapability!==undefined",timeout=15000)
        val=p.evaluate("window.sliceCapability")
        assert not errs,errs
        return val
    finally:p.close()

# Captures backing image synchronously after fixed pose, outside any timing.
# Screenshot compositor crop inclusive of ROI edge; no inward trim.
CAPTURE="""async ({arm,point,t,angle})=>{
const c=document.querySelector('canvas');
if(arm==='reference'||arm==='direct')window.world.pose(point,t,angle);
else if(!window.sliceDiagnostic.active.pose(point,t,angle))throw Error('Fixture fixed pose failed');
const meta={width:c.width,height:c.height,css:[c.getBoundingClientRect().width,c.getBoundingClientRect().height],
 viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,reduce:matchMedia('(prefers-reduced-motion: reduce)').matches,
 mode:arm==='reference'||arm==='direct'?window.world.depth:window.sliceDiagnostic.active.snapshot()};
if(arm!=='reference' && arm!=='direct')meta.fixtureProjection=window.sliceDiagnostic.active.projection();
const png=c.toDataURL('image/png');
return {meta,png};
}"""

def capture_arm(browser,base,arm,case,outdir):
    case_name,w,h,dpr,samples=case
    context=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr)
    p=context.new_page();p.bring_to_front()
    errors=[]
    p.on("pageerror",lambda e:errors.append(str(e)))
    data={}
    try:
        route={"reference":"/test/?pose&full","direct":"/test/?pose&full&no-cache-plates&no-crop","canvas":"/test/gpu-slice-fixture.html?arm=canvas","gpu":"/test/gpu-slice-fixture.html?arm=gpu"}[arm]
        p.goto(base+route)
        if arm in ("reference","direct"):
            p.wait_for_selector("canvas[data-ready]",timeout=30000)
            assert p.locator("meta[name=realm-build]").get_attribute("content")==WORLD_SHA
            assert p.locator("meta[name=realm-asset-set]").get_attribute("content")==ASSET_SHA
        else:
            p.wait_for_function("window.sliceBoot!==undefined",timeout=30000)
            assert p.evaluate("window.sliceBoot===true"),p.evaluate("window.sliceLast")
        for label,t,point,angle,pref,resize in samples:
            vw,vh=resize or (w,h)
            if resize:p.set_viewport_size(dict(width=vw,height=vh))
            p.emulate_media(reduced_motion=pref)
            exp=expected_geometry(vw,vh,dpr)
            p.wait_for_function("""v=>{const c=document.querySelector('canvas');return c&&c.width===v[0]&&c.height===v[1]}""",arg=[exp["width"],exp["height"]],timeout=10000)
            raw=p.evaluate(CAPTURE,dict(arm=arm,point=point,t=t,angle=angle))
            meta=raw["meta"]
            assert (meta["width"],meta["height"])==(exp["width"],exp["height"])
            assert meta["viewport"]==[vw,vh] and meta["css"]==[vw,vh] and meta["dpr"]==dpr,meta
            assert meta["reduce"]==(pref=="reduce")
            if arm in ("reference","direct") and point:assert meta["mode"]=="front",meta
            if arm not in ("reference","direct"):
                fp=meta["fixtureProjection"]
                assert all(abs(a-b)<1e-9 for a,b in zip(fp["project"],exp["projection"])),fp
                assert tuple(fp["clip"]["verify"])==exp["box"] and tuple(fp["clip"]["render"])==exp["renderBox"],fp
                assert all(abs(a-b)<1e-9 for a,b in zip(fp["clip"]["world"],exp["renderWorld"])),fp
                if arm=="gpu":assert meta["mode"]["uploads"]==5,meta
            backing=encode_png(raw["png"])
            assert backing.size==(exp["width"],exp["height"])
            # Double RAF is a compositor opportunity, NOT a measured presentation.
            p.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)))")
            composited=Image.open(io.BytesIO(p.screenshot(scale="device"))).convert("RGBA")
            bw,bh=backing.size; sw,sh=composited.size
            l,top,r,b=exp["box"]
            comp_box=(max(0,math.floor(l*sw/bw)),max(0,math.floor(top*sh/bh)),min(sw,math.ceil(r*sw/bw)),min(sh,math.ceil(b*sh/bh)))
            cut=backing.crop(exp["box"]);expanded_cut=backing.crop(exp["renderBox"]);comp_cut=composited.crop(comp_box)
            assert cut.size==(r-l,b-top)
            rl,rt,rr,rb=exp["renderBox"]
            assert expanded_cut.size==(rr-rl,rb-rt)
            cl,ct,cr,cb=comp_box
            assert comp_cut.size==(cr-cl,cb-ct)
            stem=outdir/f"{case_name}-{label}-{arm}"
            cut.save(str(stem)+"-backing.png");expanded_cut.save(str(stem)+"-expanded-backing.png");comp_cut.save(str(stem)+"-compositor.png")
            # Full frames for first pose from each arm/case, all ROI frames.
            if label=="base":
                backing.save(str(stem)+"-full-backing.png");composited.save(str(stem)+"-full-compositor.png")
            data[label]=dict(meta=meta,geometry=exp,compositorBox=comp_box,backing=cut,expandedBacking=expanded_cut,compositor=comp_cut)
        assert not errors,errors
        return data
    finally:context.close()

def compare_pair(case,left,right,a,b,outdir):
    rows=[]
    assert set(a)==set(b)
    for label in a:
        l,r=a[label],b[label]
        assert l["geometry"]==r["geometry"] and l["compositorBox"]==r["compositorBox"]
        row=dict(case=case,pose=label,comparison=left+"-vs-"+right,geometry=l["geometry"],compositorBox=l["compositorBox"],metadata={left:l["meta"],right:r["meta"]})
        for kind,box in (("backing",l["geometry"]["box"]),("expandedBacking",l["geometry"]["renderBox"]),("compositor",l["compositorBox"])):
            x,y,x2,y2=box
            assert l[kind].size==(x2-x,y2-y) and r[kind].size==(x2-x,y2-y)
            result,d=metrics(l[kind],r[kind]);row[kind]=result
            d.save(outdir/f"{case}-{label}-{left}-vs-{right}-{kind}-diff.png")
        row["pass"]=all(row[k]["passGate"] for k in ("backing","expandedBacking","compositor"));rows.append(row)
    return rows

def main():
    archive,root,outdir=map(Path,sys.argv[1:4])
    outdir.mkdir(parents=True,exist_ok=False)
    report={"source":SOURCE,"stageArchive":ARCHIVE_SHA,"manifest":MANIFEST_SHA,"bundle":WORLD_SHA,"map":MAP_SHA,"assetSet":ASSET_SHA,
     "diagnosticOnly":True,"releaseGatePass":False,"physicalDeviceVerified":False,"benchmarkExecuted":False,"rows":[],"error":None,
     "canvasReferencePass":False,"gpuVisualPass":None,"gpuStatus":"not-run","hardware":None,"priorStrictRedArtifact":18299070747,"renderApronBackingPixels":APRON}
    server=None;original=None
    try:
        original=prepare(archive,root)
        report["stageFiles"]=len(original)
        report["renderSupport"]=verify_support(root)
        report["fixtureFiles"]={n:h for n,h in verify(root,original).items() if n in NEW_FILES}
        server=server_for(root.resolve());base=f"http://127.0.0.1:{server.server_port}"
        with sync_playwright() as pw:
            browser=config_browser(pw)
            try:
                report["hardware"]=preflight(browser,base)
                report["gpuStatus"]="preflight-ok" if report["hardware"]["ok"] else "skipped-unavailable-backend"
                refs={};canvases={}
                for case in CASES:
                    name=case[0]
                    ref=capture_arm(browser,base,"reference",case,outdir)
                    direct=capture_arm(browser,base,"direct",case,outdir)
                    canvas=capture_arm(browser,base,"canvas",case,outdir)
                    report["rows"]+=compare_pair(name,"reference","direct",ref,direct,outdir)
                    report["rows"]+=compare_pair(name,"reference","canvas",ref,canvas,outdir)
                    report["rows"]+=compare_pair(name,"direct","canvas",direct,canvas,outdir)
                    refs[name]=ref;canvases[name]=canvas
                    (outdir/"report.json").write_text(json.dumps(report,indent=2,allow_nan=False)+"\n")
                assert len(report["rows"])==54,len(report["rows"])
                report["canvasReferencePass"]=all(row["pass"] for row in report["rows"])
                if report["hardware"]["ok"] and report["canvasReferencePass"]:
                    report["gpuStatus"]="visual-only"
                    for case in CASES:
                        name=case[0];gpu=capture_arm(browser,base,"gpu",case,outdir)
                        report["rows"]+=compare_pair(name,"reference","gpu",refs[name],gpu,outdir)
                        report["rows"]+=compare_pair(name,"canvas","gpu",canvases[name],gpu,outdir)
                    assert len(report["rows"])==90
                    report["gpuVisualPass"]=all(row["pass"] for row in report["rows"] if row["comparison"].endswith("-vs-gpu"))
                elif report["hardware"]["ok"]:
                    report["gpuStatus"]="skipped-canvas-oracle-failed"
                # No performance phase, even if both visual gates pass.
            finally:browser.close()
        report["originalStageUnchanged"]=bool(verify(root,original))
    except Exception as exc:
        report["error"]=repr(exc)
    finally:
        if server:server.shutdown();server.server_close()
        if original is not None:
            try:report["originalStageUnchanged"]=bool(verify(root,original))
            except Exception as exc:
                report["originalStageUnchanged"]=False
                report["error"]=report["error"] or repr(exc)
        (outdir/"report.json").write_text(json.dumps(report,indent=2,allow_nan=False)+"\n",encoding="utf-8")
        print(json.dumps({k:v for k,v in report.items() if k!="rows"},indent=2),flush=True)
    return 0 if report["error"] is None and report.get("originalStageUnchanged") is True and report["canvasReferencePass"] and report["gpuVisualPass"] is not False else 1

if __name__=="__main__":
    sys.exit(main())
