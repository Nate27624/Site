"""Read-only-source Mac compact windmill isolation on exact frozen d932.

Run on a real macOS Chrome host; this is untimed pixel evidence. It extracts
the frozen baseline from wheel stage artifact 18258957038, makes three
temporary runtime-stage copies. No production source or deployed site changes.
"""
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
def stage(archive,root,mode):
    assert sha(archive.read_bytes())==ZIP_SHA
    with zipfile.ZipFile(archive) as z:
        p=json.loads(z.read("provenance.json"));assert p["baseline"]==SOURCE and p["baselineManifest"]==MANIFEST_SHA
        manifest=z.read("baseline/stage.sha256");assert sha(manifest)==MANIFEST_SHA
        for line in manifest.decode().splitlines():
            h,n=line.split("  ",1);assert n.startswith("stage/") and ".." not in Path(n).parts
            raw=z.read("baseline/"+n);assert sha(raw)==h
            dest=root/n;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(raw)
    path=root/"stage/test/world.js";s=path.read_text()
    if mode=="no-wind-motion":
        old="windTime = rest ? 0 : Math.floor(t * 30) / 30"
        assert s.count(old)==1;s=s.replace(old,"windTime = 0")
    elif mode=="whole-windmill-damage":
        old="windmillMotionBounds(priorWind < 0 ? windTime : priorWind, windTime, map.boxes.windmill)"
        assert s.count(old)==1;s=s.replace(old,"map.boxes.windmill")
    if mode!="frozen-d932":path.write_text(s)
    return sha(path.read_bytes())
def pixels(page):
    data=page.locator("canvas").evaluate("c=>c.toDataURL('image/png').split(',')[1]")
    return Image.open(io.BytesIO(base64.b64decode(data))).convert("RGB")
def run(archive,output):
    report={"source":SOURCE,"viewport":[W,H,DPR],"physicalDeviceVerified":False,"variants":[]}
    output.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory() as temp,sync_playwright() as pw:
      browser=pw.chromium.launch(**({"executable_path":os.environ["REALM_REPLAY_CHROME"]} if os.environ.get("REALM_REPLAY_CHROME") else {"channel":"chrome"}))
      report["browser"]=browser.version
      for mode in ("frozen-d932","no-wind-motion","whole-windmill-damage"):
        root=Path(temp)/mode;build=stage(archive,root,mode)
        server=server_for((root/"stage").resolve());url=f"http://127.0.0.1:{server.server_port}/test/"
        row={"mode":mode,"bundleSha256":build,"samples":[],"errors":[]};report["variants"].append(row)
        pages=[]
        try:
          for query in ("","?full"):
            page=browser.new_page(viewport={"width":W,"height":H},device_scale_factor=DPR)
            page.on("pageerror",lambda e:row["errors"].append(str(e)))
            page.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc));page.add_init_script(MANUAL)
            page.goto(url+query);first_manual_frame(page);pages.append(page)
          for label,n,move,click in PATH:
            ims=[];states=[]
            def point(p):return LEFT+p[0]*UNIT,TOP+p[1]*UNIT
            for page in pages:
                if move:page.mouse.move(*point(move))
                if click:page.mouse.click(*point(click))
                page.evaluate("n=>advanceFrames(n)",n)
                states.append(page.evaluate("({frames:world.frames,time:world.time,windTime:world.exterior?.windTime,moves:world.moves})"))
                ims.append(pixels(page))
            assert states[0]==states[1],(mode,label,states)
            d=ImageChops.difference(*ims);a,b,c=d.split();m=ImageChops.lighter(ImageChops.lighter(a,b),c)
            strict=m.point(lambda x:255 if x>5 else 0)
            sx,sy=ims[0].width/W,ims[0].height/H
            box=(math.floor((LEFT+56*UNIT)*sx),math.floor((TOP+.984375*UNIT)*sy),
                 math.ceil((LEFT+147*UNIT)*sx),math.ceil((TOP+119.984375*UNIT)*sy))
            region=m.crop(box);mast=region.point(lambda x:255 if x>5 else 0)
            sample={"label":label,"state":states[0],"peak":max(v for _,v in d.getextrema()),
               "strictOutlierCount":strict.histogram()[255],"strictOutlierBounds":strict.getbbox(),
               "windmillPeak":region.getextrema()[1],"windmillOutliers":mast.histogram()[255],"windmillRect":box}
            row["samples"].append(sample)
            # Preserve small exact failure evidence, not hundreds of full screenshots.
            if sample["strictOutlierCount"]:
                crops={"windmill":box} if sample["windmillOutliers"] else {}
                if sample["strictOutlierBounds"] is not None:
                    crops["all-outliers"]=sample["strictOutlierBounds"]
                for name,bounds in crops.items():
                    l,t,r,bot=bounds
                    crop=(max(0,l-4),max(0,t-4),min(ims[0].width,r+4),min(ims[0].height,bot+4))
                    sample[name+"CropBounds"]=crop
                    for tag,im in (("dirty",ims[0]),("full",ims[1]),("delta",d)):
                        im.crop(crop).save(output.parent/f"{mode}-{label}-{name}-{tag}.png")
            output.write_text(json.dumps(report,indent=2)+"\n")
          row["complete"]=len(row["samples"])==len(PATH) and not row["errors"]
          row["strictPass"]=row["complete"] and not any(p["strictOutlierCount"] for p in row["samples"])
          row["windmillPass"]=row["complete"] and not any(p["windmillOutliers"] for p in row["samples"])
          output.write_text(json.dumps(report,indent=2)+"\n")
        finally:
          for page in pages:page.close()
          server.shutdown();server.server_close()
      browser.close()
    report["baselineWindmillReproduced"]=not report["variants"][0]["windmillPass"]
    report["strictPass"]=all(r["complete"] and r["strictPass"] for r in report["variants"])
    output.write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps([{"mode":r["mode"],"complete":r["complete"],"strictPass":r["strictPass"],"windmillPass":r["windmillPass"]}for r in report["variants"]],indent=2))
    # Frozen baseline is deliberately included even if it fails. Diagnostic
    # success never turns a strict raster mismatch into a passing gate.
    assert report["strictPass"],"Strict diagnostic raster mismatch (see report and crops)"
if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__);parser.add_argument("archive",type=Path);parser.add_argument("out",type=Path);a=parser.parse_args();run(a.archive,a.out)
