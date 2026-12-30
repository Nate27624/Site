"""Trusted native-vs-world occlusion probes and fixed-state pixel replay.

Legacy and new avatars are different sprite implementations; do not compare
their entire screenshots or bless a large full-frame tolerance. Observe
the actual native mask/rail window at the actual settled axle coordinate,
then move the world's avatar to that coordinate and compare precisely
against the same world/pose with the new depth plane disabled.
"""
import argparse,io,json,math
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from world_manual_raf import first_manual_frame
from native_device_gate import MODE,QUERY,READY
from world_pixel_parity import parity,tree_states_equal

TARGETS=["workstation","desk-chair","lounge-beanbag","potted-plant","media-console","reading-chair","lab-bench",
         "garden-vines","pond-balustrade","study-balustrade"]
NATIVE_STATE=r"""()=>{
 const stage=document.querySelector('#layered-stage'),p=document.querySelector('#layered-player'),r=stage.getBoundingClientRect(),
  x=parseFloat(p.hasAttribute('data-composited-flight')?p.style.getPropertyValue('--flight-x'):p.style.left),
  y=parseFloat(p.hasAttribute('data-composited-flight')?p.style.getPropertyValue('--flight-y'):p.style.top);
 const rail=[...stage.querySelectorAll('canvas')].find(c=>c.style.zIndex==='2147483647'&&c.width===96&&c.height===136);
 const paths=[...document.querySelectorAll('#pointer-depth path')].map(p=>p.getAttribute('d'));
 return {axle:[(x+14)*1344/r.width,(y+32)*756/r.height],visible:!p.hidden&&p.parentElement===stage,
  mask:getComputedStyle(p).maskImage,covered:p.hasAttribute('data-object-overlap'),paths:paths.map(s=>s?.length||0),
  rail:!!rail&&!rail.hidden,rect:[r.x,r.y,r.width,r.height]};
}"""

def candidates(group,raw):
    if group["kind"]=="rail":
        return [(a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t-gap)
                for a,b in group["segments"] for t in (.5,.25,.75)
                for gap in (21,33,12)]
    l,t,w,h=group["base"]
    def yfront(x):
        front=group["front"]
        if isinstance(front,(int,float)):return t+h*front/100
        u=100*(x-l)/w
        for (x0,y0),(x1,y1) in zip(front,front[1:]):
            if u<=x1:return t+h*(y0+(y1-y0)*max(0,(u-x0)/(x1-x0)))/100
        return t+h*front[-1][1]/100
    def sample(p,x,y):
        a,b,c,d=p["box"];pw,ph=p["size"]
        if not a<=x<a+c or not b<=y<b+d:return 0
        return raw[p["offset"]+int((y-b)*ph/d)*pw+int((x-a)*pw/c)]
    probes=[]
    for p in group["planes"]:
        a,b,c,d=p["box"]
        for qx in (.5,.35,.65,.2,.8):
            for qy in (.65,.8,.5,.35,.2):
                x,y=a+c*qx,b+d*qy
                if yfront(x)-y<8:continue
                # Approximate support of original silhouette within avatar;
                # actual mask/window acceptance below remains mandatory.
                score=sum(max(sample(p,x+dx,y+dy) for p in group["planes"])>=139
                    for dx in range(-20,21,5) for dy in range(-34,8,5))
                if score:probes.append((score,x,y))
    return [(x,y) for _,x,y in sorted(probes,reverse=True)]

# The pinned native atlas is intentionally disabled by reduced motion:
# reference static-effect-rooms.js nativeEligible() requires !reduced.matches.
# Match the actual successful alpha bake on the reference only; keep the
# candidate/frozen replay in reduced motion and retain strict native READY.
NATIVE_READINESS=r"""()=>{
 const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.(),g=s?.sceneV2Stats?.();
 return {url:location.href,readyState:document.readyState,dimensions:[innerWidth,innerHeight,devicePixelRatio],
  hidden:document.hidden,reduced:matchMedia('(prefers-reduced-motion: reduce)').matches,
  sceneRender:document.documentElement.dataset.sceneRender,stage:s?{...s.dataset}:null,
  native:g?{mode:g.mode,backend:g.backend,nativeSelected:g.nativeSelected,active:g.active,
    graphPrepares:g.graphPrepares,failure:g.failure}:null,
  kitchen:s?.kitchenPresentationProgress??null,sourceOwners:o?.sourceOwners??null,
  regions:o?.regions?.map(r=>({id:r.id,members:r.members,atlasViews:r.atlasViews,failed:r.failed,
   requestedAt:r.requestedAt,decodedAt:r.decodedAt}))??null};
}"""

def assert_native_reference(state,w,h,dpr):
    g=state["native"];regions=state["regions"]
    assert (state["dimensions"]==[w,h,dpr] and state["sceneRender"]=="light"
      and not state["hidden"] and not state["reduced"]
      and state["stage"]["scenePainted"]=="true" and state["stage"]["sceneV2"]=="native-static"
      and g["mode"]==MODE and g["backend"]=="native" and g["nativeSelected"] is True
      and g["active"] is False and g["graphPrepares"]==0 and g["failure"] is None
      and state["sourceOwners"]==52 and len(regions)==5
      and state["kitchen"]["earlyDirect"]==35 and all(not r["failed"] for r in regions)),state
    assert (all(r["members"]>0 for r in regions) and sum(r["atlasViews"] for r in regions)==39
      if w>=900 else all(r["members"]==0 and r["atlasViews"]==0 for r in regions)),state

def capture(page):return Image.open(io.BytesIO(page.screenshot())).convert("RGB")

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("legacy",type=Path);p.add_argument("build",type=Path);p.add_argument("output",type=Path);p.add_argument("--frozen",type=Path,required=True);args=p.parse_args()
    assert artifact(args.legacy)["revision"]=="66848c480d9c"
    manifest=json.loads((args.build/"test/world.json").read_text())
    meta=manifest["depthOcclusion"];raw=(args.build/"test/world-depth-alpha.bin").read_bytes()
    import hashlib
    assert hashlib.sha256(raw).hexdigest()==meta["sha256"] and len(raw)==meta["bytes"]
    groups={g["id"]:g for g in meta["groups"]}
    servers=[server_for(q.resolve()) for q in (args.legacy,args.build,args.frozen)]
    old,new,frozen=[f"http://127.0.0.1:{s.server_port}" for s in servers];rows=[]
    args.output.parent.mkdir(parents=True,exist_ok=True)
    def save():args.output.write_text(json.dumps(rows,indent=2)+"\n")
    try:
      with sync_playwright() as pw:
        b=pw.chromium.launch(channel="chrome")
        for w,h,dpr in [(1536,791,2.5),(709,775,2)]:
          opt=dict(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce")
          ref=b.new_page(**{**opt,"reduced_motion":"no-preference"});errors=[];pages=[];responses=[]
          row={"viewport":[w,h,dpr],"probes":[],"errors":errors};rows.append(row);save()
          ref.on("pageerror",lambda e:errors.append(str(e)))
          ref.on("response",lambda r:responses.append({"status":r.status,"url":r.url}) if r.status>=400 else None)
          try:
            ref.goto(old+"/?"+QUERY);ref.wait_for_function(READY,timeout=120000)
            row["nativeReadiness"]=ref.evaluate(NATIVE_READINESS);save()
            assert_native_reference(row["nativeReadiness"],w,h,dpr)
          except Exception as error:
            row["nativeReadinessFailure"]=str(error)
            row["nativeResponseFailures"]=responses
            try:row["nativeReadiness"]=ref.evaluate(NATIVE_READINESS)
            except Exception as diagnostic_error:row["nativeDiagnosticFailure"]=str(diagnostic_error)
            try:ref.screenshot(path=str(args.output.parent/f"native-readiness-{w}.png"))
            except Exception as screenshot_error:row["nativeScreenshotFailure"]=str(screenshot_error)
            save()
            raise
          # The real cursor's legacy placement uses a facing-dependent
          # offset. Derive the axle from its actual CSS, not the input pixel.
          unit=min((w-2*max(8,min(26,w*.012)))/1344,h/862)
          def target(x,y):
            r=ref.locator("#layered-stage").bounding_box()
            return r["x"]+x*r["width"]/1344,r["y"]+y*r["height"]/756
          def point(x,y):return w/2+(x-672)*unit,h/2+(y-378)*unit
          for mode in ["","?no-extra-depth","?full"]:
            q=b.new_page(**opt);q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
            q.on("pageerror",lambda e:errors.append(str(e)))
            q.add_init_script("""let cb,stamp;window.requestAnimationFrame=f=>(cb=f,1);window.worldReplayQueued=()=>typeof cb==='function';
             window.advanceFrames=n=>{stamp??=performance.now()+1000;for(let i=0;i<n;i++){cb(stamp);stamp+=16.6666667;}}""")
            q.goto(new+"/test/"+mode);first_manual_frame(q);pages.append(q)
          # Independently retained frozen runtime, not a control generated
          # from the new candidate. Verify no-avatar and no-depth appearance
          # under matched clock/pose before intentionally changing occlusion.
          controls=[]
          for url in (frozen+"/test/?pose",new+"/test/?pose",new+"/test/?pose&no-extra-depth"):
            q=b.new_page(**opt);q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc))
            q.on("pageerror",lambda e:errors.append(str(e)))
            q.goto(url);q.wait_for_selector("canvas[data-ready]");controls.append(q)
          row["frozenControls"]=[]
          for t,pt in [(0,None),(2,None),(4,[55,50]),(6,[100,420]),(8,[390,440]),(10,[720,563])]:
            for q in controls:q.evaluate("([p,t])=>world.pose(p,t)",[pt,t])
            images=[capture(q) for q in controls];petals=controls[0].evaluate("world.treePetalState()")
            assert all(tree_states_equal(petals,q.evaluate("world.treePetalState()")) for q in controls[1:])
            # Enabled may change only intended overlap poses, so compare
            # enabled at avatar-free and open-sky controls, and disabled
            # against the frozen original even at existing depth bands.
            checks=[(2,"disabled")]
            if pt is None or pt==[55,50]:checks.append((1,"enabled"))
            for i,name in checks:
              result=parity(ImageChops.difference(images[0],images[i]),[w,h,dpr],manifest["boxes"]["blossom-sway"],petals)
              row["frozenControls"].append({"time":t,"point":pt,"mode":name,"parity":result});save()
              assert result["accepted"],(w,t,pt,name,result)
          for q in controls:q.close()
          def world_move(axle):
            data=[]
            for q in pages:
              before=q.evaluate("world.moves")
              q.mouse.move(*point(*axle))
              q.evaluate("advanceFrames(1)")
              data.append({"trustedMove":q.evaluate("world.moves")>before,"depth":q.evaluate("world.depth"),
                "mask":q.evaluate("world.depthOcclusion?.()??null")})
            return data
          # Exact support/difference gate: no broad scene rectangle waiver.
          for id in TARGETS:
            g=groups[id];attempts=[];accepted=None
            for cx,cy in candidates(g,raw)[:18]:
              tx,ty=target(cx,cy)
              if not 0<tx<w or not 0<ty<h:continue
              ref.mouse.move(tx,ty);ref.wait_for_timeout(180)
              native=ref.evaluate(NATIVE_STATE)
              if not native["visible"] or not all(isinstance(x,(int,float)) and math.isfinite(x) for x in native["axle"]):continue
              if not (native["rail"] if g["kind"]=="rail" else any(native["paths"]) and "pointer-depth" in native["mask"]):
                attempts.append({"input":[cx,cy],"native":native,"rejected":"no native occluder"});continue
              ax,ay=native["axle"]
              if not 0<point(ax,ay)[0]<w or not 0<point(ax,ay)[1]<h:continue
              result=world_move((ax,ay));mask=result[0]["mask"]
              got=bool(mask and mask["maskedPixels"] and id in mask["railIds" if g["kind"]=="rail" else "groups"])
              if not got or not all(r["trustedMove"] for r in result):
                attempts.append({"input":[cx,cy],"native":native,"world":result,"rejected":"no target candidate occlusion or trusted input"});continue
              ims=[capture(q) for q in pages]
              delta=ImageChops.difference(ims[0],ims[1]);bbox=delta.getbbox()
              if not bbox:
                attempts.append({"input":[cx,cy],"native":native,"world":result,"rejected":"no actual pixel change"});continue
              # On the very same candidate, disabling only the alpha plane
              # may change only the registered avatar bounds. A leak onto
              # room artwork or untrimmed mask residue fails.
              px,py=point(ax,ay)
              limit=(math.floor((px-32*unit)*dpr)-4,math.floor((py-45*unit)*dpr)-4,
                     math.ceil((px+32*unit)*dpr)+4,math.ceil((py+26*unit)*dpr)+4)
              same_state=pages[0].evaluate("world.treePetalState()")
              assert all(tree_states_equal(same_state,q.evaluate("world.treePetalState()")) for q in pages[1:])
              replay=parity(ImageChops.difference(ims[0],ims[2]),[w,h,dpr],manifest["boxes"]["blossom-sway"],same_state)
              accepted={"id":id,"kind":g["kind"],"native":native,"world":result,"bbox":bbox,"limit":limit,
                        "insideAvatar":bbox[0]>=limit[0] and bbox[1]>=limit[1] and bbox[2]<=limit[2] and bbox[3]<=limit[3],
                        "dirtyFull":replay,"attempts":attempts}
              row["probes"].append(accepted);save()
              if not accepted["insideAvatar"] or not replay["accepted"]:
                for i,im in enumerate(ims):im.save(args.output.parent/f"depth-{w}-{id}-{i}.png")
              assert accepted["insideAvatar"] and replay["accepted"],accepted
              break
            if accepted is None:
              row["probes"].append({"id":id,"attempts":attempts,"failure":"no matched trusted native/candidate probe"});save()
              raise AssertionError((w,id,"no matched native/candidate probe"))
          # A particularly important negative control: the observatory rear
          # sill stays behind the player in both implementations.
          ref.mouse.move(*target(700,240));ref.wait_for_timeout(250)
          native=ref.evaluate(NATIVE_STATE);assert native["visible"] and not native["rail"],native
          result=world_move(native["axle"])
          assert all(r["trustedMove"] for r in result),result
          assert not result[0]["mask"]["railIds"],result
          row["rearControl"]={"native":native,"world":result};save()
          # Away from all registered depth supports the fast path returns
          # to the exact unmasked draw. No actor/room may be altered.
          result=world_move((55,50));assert all(r["trustedMove"] for r in result)
          assert not result[0]["mask"]["maskedPixels"],result
          row["clearControl"]=result;save();assert not errors,errors
          for q in [ref,*pages]:q.close()
        b.close()
    finally:
      for s in servers:s.shutdown();s.server_close()
if __name__=="__main__":main()
