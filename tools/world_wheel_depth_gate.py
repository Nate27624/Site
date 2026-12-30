"""Requalify the combined player + qualified resting depth stage.

Use the untouched native probe coordinates accepted by run 52766122565,
rather than search until this candidate passes. Native evidence had one
selected location per target and accepted ANY native mask/window, not
native target identity or exact source-alpha equivalence. This gate
verifies the candidate target group, actual pixels, and directly compares
sparse/dirty to FULL/no-sparse at the same trusted input and timestamps.
Manual RAF/screenshot work here is untimed; performance has a separate gate.
"""
import argparse,base64,io,json,math,os
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops
from functools import reduce
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_attach_qualified_depth import qualification,ALPHA_PATH,MAP_PATH
from world_noon_stage import digest,require,verify_stage
from world_manual_raf import first_manual_frame
from world_pixel_parity import parity,tree_states_equal

MANUAL="""let cb=null,stamp=1000000,seed=123456789;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
window.requestAnimationFrame=f=>(cb=f,1);
window.cancelAnimationFrame=()=>{cb=null;};
window.worldReplayQueued=()=>typeof cb==='function';
window.advanceFrames=n=>{for(let i=0;i<n;i++){const f=cb;if(typeof f!=='function')throw Error('no queued frame');cb=null;f(stamp);stamp+=16;}};"""
STATE="""()=>({moves:world.moves,frames:world.frames,time:world.time,drive:world.drive,
  depth:world.depthOcclusion?.()??null,band:world.depth,locator:world.playerLocator??null,menu:world.menuOpen??false,
  petals:world.treePetalState(),ready:document.querySelector('canvas').hasAttribute('data-ready')})"""

def capture(page):
    # Untimed test-only backing readback. Unlike the headed timing job this
    # deliberately inspects renderer pixels directly, with no physical
    # display scanout or presentation claim.
    raw=page.locator("canvas").evaluate("c=>c.toDataURL('image/png').split(',')[1]")
    return Image.open(io.BytesIO(base64.b64decode(raw))).convert("RGB")

def compare(ims,primary,baseline,w,h,tree,petals):
    delta=ImageChops.difference(ims[primary[0]],ims[primary[1]])
    v=[w,h,ims[0].width/w]
    result=parity(delta,v,tree,petals)
    if baseline:
        control=ImageChops.difference(ims[baseline[0]],ims[baseline[1]])
        b=parity(control,v,tree,petals)
        outliers=lambda im:reduce(ImageChops.lighter,im.split()).point(lambda x:255 if x>5 else 0).tobytes()
        result["frozenControl"]=b
        result["sameControlOutlierMask"]=result["outliersOver5"]>0 and outliers(delta)==outliers(control)
    return result

def main(archive,root,out,baseline_root=None):
    hashes,native_map,meta,alpha,prior,capture_meta,_=qualification(archive)
    actual=verify_stage(root)
    installed=json.loads((root/MAP_PATH).read_text())
    require(installed.pop("depthOcclusion")==meta and installed==native_map,"Installed geometry or depth mismatch")
    require((root/ALPHA_PATH).read_bytes()==alpha,"Installed alpha mismatch")
    for n in set(hashes)-{ALPHA_PATH,MAP_PATH,"stage/test/index.html","stage/test/world.js"}:
        require(actual[n]==hashes[n],"Bound artwork changed: "+n)
    rows=[];strict_failures=[];out.parent.mkdir(parents=True,exist_ok=True)
    def save():out.write_text(json.dumps(rows,indent=2)+"\n")
    server=server_for((root/"stage").resolve());url=f"http://127.0.0.1:{server.server_port}/test/"
    baseline=None
    if baseline_root:
        verify_stage(baseline_root,"9d1992037df1aa4b150070a6bd24b7730dbadd05d2af67c2f91890ffd1c6bb30")
        baseline=server_for((baseline_root/"stage").resolve());baseline_url=f"http://127.0.0.1:{baseline.server_port}/test/"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(**({"executable_path":os.environ["REALM_CHROME_PATH"]} if os.environ.get("REALM_CHROME_PATH") else {"channel":"chrome"}))
        for native_row in prior:
          w,h,dpr=native_row["viewport"];unit=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
          point=lambda p:(w/2+(p[0]-672)*unit,h/2+(p[1]-378)*unit)
          errors=[];row={"viewport":[w,h,dpr],"probes":[],"transitionReplay":[],"errors":errors,
             "qualifiedRestScope":capture_meta["scope"],"nativeTargetIdentityVerified":False,"strictFailures":[]}
          rows.append(row);save()
          def page(mode,reduced="reduce",source=url):
            q=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion=reduced)
            q.on("pageerror",lambda e:errors.append(str(e)))
            q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
            q.add_init_script(MANUAL)
            q.goto(source+mode);first_manual_frame(q);return q
          # Direct sparse/dirty versus no-sparse/full, with mask enabled on both.
          pages=[page(""),page("?no-extra-depth"),page("?full&no-sparse&no-depth-composite-cache")]
          if baseline:pages.extend([page("",source=baseline_url),page("?full&no-sparse",source=baseline_url)])
          def move(p,n=1):
            results=[]
            for q in pages:
              before=q.evaluate("world.moves");q.mouse.move(*point(p));q.evaluate("n=>advanceFrames(n)",n)
              s=q.evaluate(STATE);s["trustedMove"]=s["moves"]>before;results.append(s)
            assert all(s["trustedMove"] and s["ready"] for s in results),results
            assert all(tree_states_equal(results[0]["petals"],s["petals"]) for s in results[1:]),results
            assert all(abs(results[0]["time"]-s["time"])<1e-8 for s in results[1:]),results
            return results
          def strict_failure(message,evidence):
            record={"message":message,"evidence":evidence}
            row["strictFailures"].append(record);strict_failures.append([w,h,dpr,message]);save()
          rolling=0
          for probe in native_row["probes"]:
            p=probe["native"]["axle"];s=move(p);actual_mask=s[0]["depth"];key="railIds" if probe["kind"]=="rail" else "groups"
            assert actual_mask and actual_mask["maskedPixels"] and probe["id"] in actual_mask[key],(probe["id"],s)
            assert s[1]["depth"] is None
            ims=list(map(capture,pages));delta=ImageChops.difference(ims[0],ims[1]);bbox=delta.getbbox()
            px,py=point(p)
            sx,sy=ims[0].width/w,ims[0].height/h
            bound=(math.floor((px-32*unit)*sx)-4,math.floor((py-45*unit)*sy)-4,
                   math.ceil((px+32*unit)*sx)+4,math.ceil((py+26*unit)*sy)+4)
            support=bool(bbox and bbox[0]>=bound[0] and bbox[1]>=bound[1] and bbox[2]<=bound[2] and bbox[3]<=bound[3])
            direct=compare(ims,(0,2),(3,4) if baseline else None,w,h,native_map["boxes"]["blossom-sway"],s[0]["petals"])
            multipart=bool(s[0]["drive"] and s[0]["drive"]["extension"]>.001)
            if multipart:
              assert actual_mask["avatarScratchPixels"]>0,(probe["id"],actual_mask)
              assert actual_mask["scratchPixels"]+actual_mask["avatarScratchPixels"]<=65536
              rolling+=1
            evidence={"id":probe["id"],"nativeAxle":p,"candidateTargetGroup":actual_mask[key],
                       "supportChange":bbox,"bound":bound,"insideAvatar":support,"directSparseFull":direct,
                       "multipartMasked":multipart,"states":s}
            row["probes"].append(evidence);save()
            if not support or not direct["accepted"]:
              for i,im in enumerate(ims):im.save(out.parent/f"combined-depth-{w}-{probe['id']}-{i}.png")
            if not support or not direct["accepted"]:strict_failure("Probe failed strict pixel support/parity: "+probe["id"],evidence)
          assert rolling>=2,("Not enough masked rolling probes",rolling);row["multipartProbes"]=rolling
          row["rearControl"]=move(native_row["rearControl"]["native"]["axle"])
          assert not row["rearControl"][0]["depth"]["railIds"],row["rearControl"]
          row["clearControl"]=move([55,50])
          assert not row["clearControl"][0]["depth"]["maskedPixels"],row["clearControl"]
          ims=list(map(capture,pages))
          assert not ImageChops.difference(ims[0],ims[1]).getbbox(),"Open-sky depth must be visually unchanged"
          save()
          for q in pages:q.close()
          # Original native objects intentionally leave a locator. Mask-on
          # versus mask-off alone is insufficient: a broken source-in that
          # erases every player pixel can pass it. Compare against the same
          # fixed scene without an avatar, within the body above the shadow.
          still=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce")
          still.on("pageerror",lambda e:errors.append(str(e)))
          still.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
          still.goto(url+"?pose&no-depth-composite-cache");still.wait_for_selector("canvas[data-ready]")
          row["objectLocatorInk"]=[]
          for probe in native_row["probes"]:
            if probe["kind"]!="object" or probe["native"]["rail"]:continue
            p=probe["native"]["axle"];still.evaluate("()=>world.pose(null,1)");empty=capture(still)
            still.evaluate("p=>world.pose(p,1)",p);drawn=capture(still);mask=still.evaluate("world.depthOcclusion()")
            assert mask["maskedPixels"] and probe["id"] in mask["groups"]
            px,py=point(p)
            sx,sy=drawn.width/w,drawn.height/h
            body=(max(0,math.floor((px-22*unit)*sx)),max(0,math.floor((py-40*unit)*sy)),
                  min(drawn.width,math.ceil((px+22*unit)*sx)),min(drawn.height,math.ceil((py-5*unit)*sy)))
            rgb=ImageChops.difference(empty.crop(body),drawn.crop(body))
            mx=reduce(ImageChops.lighter,rgb.split())
            ink=sum(mx.histogram()[4:])
            row["objectLocatorInk"].append({"id":probe["id"],"pixels":ink,"body":body})
            save()
            if ink<10:strict_failure("Player body disappeared behind an object: "+probe["id"],row["objectLocatorInk"][-1])
          still.close()
          # Real timestamp advancement during land/launch and crossing: same
          # trusted events on sparse/dirty and FULL/no-sparse, no reduction.
          # Coordinates deliberately avoid opening Daily Dive.
          pages=[page("","no-preference"),page("?full&no-sparse&no-depth-composite-cache","no-preference")]
          if baseline:pages.extend([page("","no-preference",source=baseline_url),page("?full&no-sparse","no-preference",source=baseline_url)])
          transitions=[[800,350],[900,550],[800,350],native_row["probes"][2]["native"]["axle"],
                       native_row["probes"][6]["native"]["axle"],[55,50]]
          # Use identical discrete movement events and actual room-clock
          # sequence at both sides, including intermediate wheel cels.
          saw_partial=saw_rolling=saw_hover=False
          for j,p in enumerate(transitions):
            states=move(p)
            for k in range(1,17):
              if k not in (1,2,4,8,12,16):
                for q in pages:q.evaluate("advanceFrames(1)")
                continue
              states=[q.evaluate(STATE) for q in pages]
              assert all(s["ready"] for s in states) and not any(s["menu"] for s in states),states
              assert all(tree_states_equal(states[0]["petals"],s["petals"]) for s in states[1:])
              ims=list(map(capture,pages))
              direct=compare(ims,(0,1),(2,3) if baseline else None,w,h,native_map["boxes"]["blossom-sway"],states[0]["petals"])
              pose=states[0]["drive"];ext=pose["extension"] if pose else -1
              saw_partial|=0.001<ext<0.999;saw_rolling|=ext>=.999;saw_hover|=0<=ext<=.001
              entry={"location":p,"frame":k,"extension":ext,"directSparseFull":direct}
              row["transitionReplay"].append(entry)
              if not direct["accepted"]:
                save()
                for i,im in enumerate(ims):im.save(out.parent/f"transition-{w}-{j}-{k}-{i}.png")
              if not direct["accepted"]:strict_failure("Strict transition direct sparse/full mismatch",entry)
              for q in pages:q.evaluate("advanceFrames(1)")
            save()
          assert saw_partial and saw_rolling and saw_hover
          row["transitionCoverage"]={"partial":saw_partial,"rolling":saw_rolling,"hover":saw_hover}
          assert not errors;save()
          for q in pages:q.close()
        browser.close()
      assert not strict_failures,strict_failures
    finally:
      server.shutdown();server.server_close()
      if baseline:baseline.shutdown();baseline.server_close()

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("archive",type=Path);p.add_argument("root",type=Path);p.add_argument("out",type=Path)
    p.add_argument("--baseline-root",type=Path)
    a=p.parse_args();main(a.archive,a.root,a.out,a.baseline_root)
