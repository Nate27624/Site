"""Untimed actual compact Chromium gate. Manual-only; preserves strict failures."""
import argparse,json,math,os
from pathlib import Path
from datetime import datetime,timezone,timedelta
from PIL import ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_noon_stage import require,verify_stage
from world_manual_raf import first_manual_frame
from world_pixel_parity import parity,tree_states_equal
from world_wheel_depth_gate import MANUAL,capture

W,H,DPR=709,775,2
BASE_POINT=(951.1665335248551,683.3808092158738)
DATE=datetime(2026,12,29,1,tzinfo=timezone.utc)
QUERY="retain-avatar-damage&printer-changed-damage&depth-probe-profile"
STATE="""()=>({frames:world.frames,time:world.time,moves:world.moves,printer:world.printerState(),
 depth:world.depthOcclusion?.(),drive:world.drive,petals:world.treePetalState(),
 retained:world.avatarRetainedFrames??0,probe:world.depthProbe??null,locator:world.playerLocator})"""
def main(root,out):
    p=json.loads((root/"provenance.json").read_text())
    require(p["baseSource"]=="d87c41c2153c4cc8d6d5944eee2d387bb16f3577","Unexpected control")
    a=verify_stage(root/"original",p["baseStageSha"]);b=verify_stage(root/"candidate",p["candidateStageSha"])
    require(a.keys()==b.keys() and {n for n in a if a[n]!=b[n]}=={"stage/test/world.js","stage/test/index.html"},"Wrong stage pair")
    tree=json.loads((root/"candidate/stage/test/world.json").read_text())["boxes"]["blossom-sway"]
    servers=[server_for((root/n/"stage").resolve()) for n in ("original","candidate")]
    urls=[f"http://127.0.0.1:{s.server_port}/test/" for s in servers]
    errors=[];rows=[];failures=[];out.parent.mkdir(parents=True,exist_ok=True)
    def save():out.write_text(json.dumps({"viewport":[W,H,DPR],"source":p,"rows":rows,"errors":errors,"strictFailures":failures},indent=2)+"\n")
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(**({"executable_path":os.environ["REALM_CHROME_PATH"]} if os.environ.get("REALM_CHROME_PATH") else {"channel":"chrome"}))
        modes=[(0,"depth-probe-profile"),(0,"full&no-sparse&depth-probe-profile"),
               (1,"depth-probe-profile"),(1,QUERY),(1,QUERY+"&full&no-sparse")]
        pages=[]
        for source,query in modes:
            q=browser.new_page(viewport={"width":W,"height":H},device_scale_factor=DPR,reduced_motion="no-preference")
            q.on("pageerror",lambda e:errors.append(str(e)))
            q.clock.set_fixed_time(DATE);q.add_init_script(MANUAL)
            q.add_init_script("localStorage.setItem('personalrealm.workshop-print.v1',JSON.stringify({index:0,start:Date.now()-1000}));")
            q.goto(urls[source]+"?"+query);first_manual_frame(q);pages.append(q)
        unit=min((W-2*max(8,min(26,W*.012)))/1344,H/862)
        point=lambda p:(W/2+(p[0]-672)*unit,H/2+(p[1]-378)*unit)
        def move(p):
            for q in pages:
                before=q.evaluate("world.moves");q.mouse.move(*point(p));q.evaluate("advanceFrames(1)")
                assert q.evaluate("world.moves")>before
        def advance(n):
            for q in pages:q.evaluate("n=>advanceFrames(n)",n)
        def snap(name,layer=None,complete=False,masked=True):
            states=[q.evaluate(STATE) for q in pages];images=[capture(q) for q in pages]
            assert all(s["printer"]["printModel"]=="Robot" for s in states),states
            if layer is not None:assert all(s["printer"]["printLayer"]==str(layer) for s in states),states
            assert all(s["printer"]["printState"]==("complete" if complete else "printing") for s in states),states
            assert all(abs(s["time"]-states[0]["time"])<1e-8 and tree_states_equal(states[0]["petals"],s["petals"]) for s in states),states
            assert all(s["drive"]==states[0]["drive"] for s in states),states
            if masked:assert all(s["depth"] and s["depth"]["maskedPixels"]>0 for s in states),states
            comparisons={}
            for n,i,j in (("baselineFull",0,1),("defaultMatchesFrozen",2,0),("experimentMatchesDefault",3,2),("experimentFull",3,4),("fullMatchesFrozen",4,1)):
                delta=ImageChops.difference(images[i],images[j]);v=parity(delta,[W,H,images[i].width/W],tree,states[i]["petals"])
                v["bbox"]=delta.getbbox();comparisons[n]=v
                if not v["accepted"]:
                    failures.append([name,n,v]);images[i].save(out.parent/f"{name}-{i}.png");images[j].save(out.parent/f"{name}-{j}.png")
            rows.append({"name":name,"states":states,"comparisons":comparisons});save()
        move(BASE_POINT);advance(30);snap("compact-idle-start",1)
        for n in (1,3,8,16):
            advance(n);snap(f"compact-idle-{n}",1)
        active_retention=rows[-1]["states"][3]["retained"]
        if active_retention<=0:failures.append(["compact-active-retention", "No retained frames during active print", active_retention]);save()
        # Wall time advances independently of manual room time, so a layer
        # transition must invalidate the complete authored printer support.
        for q in pages:q.clock.set_fixed_time(DATE+timedelta(seconds=90))
        advance(1);snap("layer-transition",1) # Robot layer=floor(91s/2040*32)=1
        for q in pages:q.clock.set_fixed_time(DATE+timedelta(seconds=140))
        advance(1);snap("layer-two",2)
        advance(12);snap("layer-two-moving",2)
        for q in pages:q.clock.set_fixed_time(DATE+timedelta(minutes=35))
        advance(1);snap("completion",32,True)
        advance(10);snap("complete-idle",32,True)
        move((800,350));advance(4);snap("depart",32,True,False)
        move(BASE_POINT);advance(30);snap("return",32,True)
        retained=rows[-1]["states"][3]["retained"];save()
        if retained<=0:failures.append(["complete-retention","No actual retention achieved",retained]);save()
        assert not errors,errors
        for q in pages:q.close()
        browser.close()
      assert not failures,failures
    finally:
      save()
      for s in servers:s.shutdown();s.server_close()
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("root",type=Path);p.add_argument("out",type=Path);a=p.parse_args();main(a.root,a.out)
