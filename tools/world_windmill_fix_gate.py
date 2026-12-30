"""Strict source-built Mac windmill motion and opt-out/frozen baseline check."""
import argparse,base64,hashlib,io,json,math,os,tempfile,zipfile
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
ZIP_SHA="9d591c8dba8ef37ccb74ff548b0ddf7c16928da3605b69a324216946bc744984"
MANIFEST_SHA="9d1992037df1aa4b150070a6bd24b7730dbadd05d2af67c2f91890ffd1c6bb30"
SOURCE="d932c4cc642312e5a604c6e1f463d2f0aed35cab"
W,H,DPR=709,775,2
UNIT=min((W-2*min(26,max(8,W*.012)))/1344,H/862)
LEFT,TOP=(W-1344*UNIT)/2,(H-756*UNIT)/2
# Identical path and frame counts used by the wheel replay (but no wheel
# assertions: the baseline intentionally has the old player).
PATH=[("floor-first",1,(650,350),None),("roll-0",2,(665,350),None),
 ("roll-1",2,(680,350),None),("roll-2",2,(695,350),None),
 ("stationary",12,None,None),("stationary-repeat",3,None,None),
 ("launch-start",1,(900,550),None),("launch-mid",6,None,None),
 ("hover-complete",14,None,None),("open-sky",4,(1300,170),None),
 ("landing-start",1,(650,350),None),("landing-mid",9,None,None),
 ("landing-complete",13,None,None)]
PATH += [(f"stair-{i}",8,p,None) for i,p in enumerate(((700,540),(720,563),(720,650),(348,721),(720,563),(700,540)))]
PATH += [("mug-start",3,None,(464,448)),("mug-hold",55,None,None),("mug-finish",75,None,None),
 ("floor-resume",25,(650,350),None),("sofa-depth",20,(500,380),None),("tree-depth",20,(50,380),None)]
MANUAL="""let cb,stamp,seed=123456789;
Math.random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
window.advanceFrames=n=>{stamp??=Math.ceil(performance.now())+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=16;}};"""
def sha(raw):return hashlib.sha256(raw).hexdigest()
def pixels(page):
    data=page.locator("canvas").evaluate("c=>c.toDataURL('image/png').split(',')[1]")
    return Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB")
def compare(a,b,box):
    d=ImageChops.difference(a,b);r,g,b=d.split();m=ImageChops.lighter(ImageChops.lighter(r,g),b)
    o=m.point(lambda p:255 if p>5 else 0);wind=m.crop(box);wm=wind.point(lambda p:255 if p>5 else 0)
    return {"peak":m.getextrema()[1],"outlierCount":o.histogram()[255],"outlierBounds":o.getbbox(),
            "windmillPeak":wind.getextrema()[1],"windmillOutliers":wm.histogram()[255]},d
def save_crops(out,tag,ims,d,box):
    l,t,r,b=box;crop=(max(0,l-4),max(0,t-4),min(ims[0].width,r+4),min(ims[0].height,b+4))
    for label,i in (("dirty",ims[0]),("full",ims[1]),("delta",d)):
        i.crop(crop).save(out.parent/f"{tag}-{label}.png")
def run(baseline,candidate,out):
    m=json.loads((baseline/"test/world.json").read_text())
    assert m==json.loads((candidate/"test/world.json").read_text())
    servers=[server_for(x.resolve())for x in (baseline,candidate)]
    urls=[f"http://127.0.0.1:{s.server_port}/test/"for s in servers]
    report={"physicalDeviceVerified":False,"rows":[],"failures":[]}
    out.parent.mkdir(parents=True,exist_ok=True)
    def save():out.write_text(json.dumps(report,indent=2)+"\n")
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(**({"executable_path":os.environ["REALM_REPLAY_CHROME"]} if os.environ.get("REALM_REPLAY_CHROME") else {"channel":"chrome"}))
        report["browser"]=browser.version
        for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
          unit=min((w-2*min(26,max(8,w*.012)))/1344,h/862);left,top=(w-1344*unit)/2,(h-756*unit)/2
          row={"viewport":[w,h,dpr],"samples":[],"errors":[]};report["rows"].append(row);pages=[]
          try:
            for url,query in ((urls[1],""),(urls[1],"?full"),(urls[0],""),(urls[0],"?full"),(urls[1],"?narrow-windmill-damage")):
              q=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr)
              q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc));q.add_init_script(MANUAL)
              q.on("pageerror",lambda e:row["errors"].append(str(e)));q.goto(url+query);first_manual_frame(q);pages.append(q)
            assert pages[0].evaluate("world.windmillDamagePolicy")=="whole-authored"
            assert pages[4].evaluate("world.windmillDamagePolicy")=="narrow-control"
            for label,n,move,click in PATH:
              states=[];imgs=[]
              for q in pages:
                if move:q.mouse.move(left+move[0]*unit,top+move[1]*unit)
                if click:q.mouse.click(left+click[0]*unit,top+click[1]*unit)
                q.evaluate("n=>advanceFrames(n)",n)
                states.append(q.evaluate("({frames:world.frames,time:world.time,windTime:world.exterior.windTime,moves:world.moves})"));imgs.append(pixels(q))
              assert all(s==states[0]for s in states),states
              sx,sy=imgs[0].width/w,imgs[0].height/h;wx,wy,ww,wh=m["boxes"]["windmill"]
              box=(math.floor((left+wx*unit)*sx),math.floor((top+wy*unit)*sy),math.ceil((left+(wx+ww)*unit)*sx),math.ceil((top+(wy+wh)*unit)*sy))
              full,d=compare(imgs[0],imgs[1],box);frozen,fd=compare(imgs[2],imgs[3],box);narrow,nd=compare(imgs[4],imgs[2],box)
              sample={"label":label,"state":states[0],"wholeVsFull":full,"frozenVsFull":frozen,"narrowVsFrozen":narrow}
              row["samples"].append(sample)
              if full["outlierCount"]:
                report["failures"].append({"viewport":[w,h,dpr],"label":label,"wholeVsFull":full})
                save_crops(out,f"whole-{w}-{label}",imgs[:2],d,full["outlierBounds"])
              if narrow["outlierCount"]:
                report["failures"].append({"viewport":[w,h,dpr],"label":label,"narrowVsFrozen":narrow})
                save_crops(out,f"narrow-{w}-{label}",[imgs[4],imgs[2]],nd,narrow["outlierBounds"])
              if frozen["outlierCount"]:save_crops(out,f"frozen-{w}-{label}",imgs[2:4],fd,frozen["outlierBounds"])
              save()
            assert len(row["samples"])==25 and not row["errors"],row
          finally:
            for q in pages:q.close()
        browser.close()
    finally:
      for s in servers:s.shutdown();s.server_close()
      report["strictPass"]=len(report["rows"])==2 and all(len(r["samples"])==25 and not r["errors"]for r in report["rows"]) and not report["failures"];save()
    assert report["strictPass"],report["failures"]
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("baseline",type=Path);p.add_argument("candidate",type=Path);p.add_argument("out",type=Path)
    a=p.parse_args();run(a.baseline,a.candidate,a.out)
