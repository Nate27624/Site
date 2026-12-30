"""Untimed hosted Chrome pixel/behavior test for exact native monitor restoration."""
import argparse,base64,io,json,math,re
from pathlib import Path
from datetime import datetime,timezone
from PIL import Image,ImageChops,ImageDraw
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for
from world_manual_raf import first_manual_frame
from world_noon_stage import verify_stage
from world_monitor_stage import MANIFEST
MANUAL="""let cb=null,stamp=1000000,seed=123456789;
Math.random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
window.requestAnimationFrame=f=>(cb=f,1);window.cancelAnimationFrame=()=>{cb=null;};
window.worldReplayQueued=()=>typeof cb==='function';
window.advanceFrames=n=>{for(let i=0;i<n;i++){const f=cb;if(typeof f!=='function')throw Error('no queued frame');cb=null;f(stamp);stamp+=16;}};"""
BOX=[907,301,177,66]
REGIONS=[[50,54,79,91],[205,24,86,85],[373,36,85,88]]
def capture(p):
    return Image.open(io.BytesIO(base64.b64decode(p.locator("canvas").evaluate("c=>c.toDataURL('image/png').split(',')[1]")))).convert("RGB")
def motion_mask(size,w,h):
    unit=min((w-2*min(26,max(8,w*.012)))/1344,h/862);left=(w-1344*unit)/2;top=(h-756*unit)/2
    sx,sy=size[0]/w,size[1]/h
    boxes=[]
    for x,y,rw,rh in REGIONS:
        l=left+(BOX[0]+x*BOX[2]/514)*unit;t=top+(BOX[1]+y*BOX[3]/191)*unit
        boxes.append((math.floor(l*sx)-3,math.floor(t*sy)-3,math.ceil((l+rw*BOX[2]/514*unit)*sx)+3,math.ceil((t+rh*BOX[3]/191*unit)*sy)+3))
    mask=Image.new("L",size);d=ImageDraw.Draw(mask)
    for b in boxes:d.rectangle(b,fill=255)
    return mask,boxes
def peak(im):return max(x[1] for x in im.getextrema())

SOURCE_PROOF="""async ({module,reference})=>{
 const {createMonitorMotion,monitorRegions}=await import('data:text/javascript;base64,'+module);
 const image=new Image();image.src='desk-monitors.webp';await image.decode();
 let scratch;const motion=createMonitorMotion(image,{makeCanvas:(w,h)=>(scratch=new OffscreenCanvas(w,h))});
 const native=new Function('im','t','activation',reference);
 const rows=[];
 for(const t of [0,.1,.4,1,2,4.9,7.3,10.2]){
  if(t===.4)motion.activate(t);
  motion.update(t,false);
  const original=native(image,t,t>=.4?.4:-10);
  const assembled=new OffscreenCanvas(514,191),ctx=assembled.getContext('2d');
  for(const box of monitorRegions)ctx.drawImage(scratch,...box,...box);
  const a=original.getContext('2d').getImageData(0,0,514,191).data,b=ctx.getImageData(0,0,514,191).data;
  let peak=0,over5=0;
  for(let i=0;i<a.length;i+=4){
    let d=Math.abs(a[i+3]-b[i+3]);
    for(let c=0;c<3;c++)d=Math.max(d,Math.abs(Math.round(a[i+c]*a[i+3]/255)-Math.round(b[i+c]*b[i+3]/255)));
    peak=Math.max(peak,d);if(d>5)over5++;
  }
  rows.push({t,peak,over5});
 }
 const plate=new Image();plate.src='base-consolidated-0.webp';await plate.decode();
 const expected=new OffscreenCanvas(267,100),sctx=expected.getContext('2d');
 // Exact original native placement projected into the frozen 1.5x plate grid.
 sctx.drawImage(image,.5,0,265.5,99);
 const observed=new OffscreenCanvas(267,100),octx=observed.getContext('2d');octx.drawImage(plate,1341,509,267,100,0,0,267,100);
 const a=sctx.getImageData(0,0,267,100).data,b=octx.getImageData(0,0,267,100).data;
 let sum=0,count=0;
 for(let i=0;i<a.length;i+=4)if(a[i+3]===255){for(let c=0;c<3;c++){sum+=Math.abs(a[i+c]-b[i+c]);count++}}
 return {rows,registrationOpaqueMean:sum/count,registrationOpaqueSamples:count,visualSourceProof:true};
}"""
def source_proof(page):
    original=Path("src/rooms/study/monitor-motion.js").read_text()
    functions=original[original.index(" const rect="):original.index(" const nativeBox=")]
    functions=re.sub(r" const animationMs=1000/15;.*?const usePatches=profile\?\.monitorPatches===true;", " const chartGradients=new WeakMap();",functions,flags=re.S)
    # Native original renderer is evaluated separately, not rebuilt from the port.
    reference="""let ctx;const kx=514/771,ky=191/287;"""+functions+"""
      const c=new OffscreenCanvas(514,191),age=Math.max(0,t-activation),response=age<1.4?smooth(age/.16)*(1-smooth((age-.16)/1.24)):0;
      paintSurface(c.getContext('2d'),[0,0,514,191],[chart,terminal,mascot],{t,response});
      return c;
    """
    payload=base64.b64encode(Path("labs/world/monitor-motion.js").read_bytes()).decode()
    return page.evaluate(SOURCE_PROOF,{"module":payload,"reference":reference})

def run(root,out):
    verify_stage(root/"original",MANIFEST)
    prov=json.loads((root/"provenance.json").read_text());verify_stage(root/"candidate",prov["candidateManifest"])
    servers=[server_for((root/n/"stage").resolve()) for n in ("original","candidate")]
    urls=[f"http://127.0.0.1:{s.server_port}/test/" for s in servers]
    report={"physicalDeviceVerified":False,"rows":[],"failures":[]}
    def require(v,what):
        if not v:report["failures"].append(what)
    try:
      with sync_playwright() as p:
        browser=p.chromium.launch(channel="chrome")
        for w,h,dpr in ((1536,791,2.5),(1280,720,1)):
          errors=[];unit=min((w-2*min(26,max(8,w*.012)))/1344,h/862)
          def point(x,y):return w/2+(x-672)*unit,h/2+(y-378)*unit
          def page(url,query="",reduced="no-preference"):
            q=browser.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion=reduced)
            q.on("pageerror",lambda e:errors.append(str(e)))
            q.clock.set_fixed_time(datetime(2026,12,29,1,tzinfo=timezone.utc));q.add_init_script(MANUAL)
            q.goto(url+query);first_manual_frame(q);return q
          old=page(urls[0]);new=page(urls[1]);full=page(urls[1],"?full")
          cold=[capture(q) for q in (old,new,full)];mask,boxes=motion_mask(cold[0].size,w,h)
          outside=ImageChops.multiply(ImageChops.difference(cold[0],cold[1]),Image.merge("RGB",(ImageChops.invert(mask),)*3))
          row={"viewport":[w,h,dpr],"outsideMonitorDiff":peak(outside),"roi":[],"input":[],"timeline":[],"errors":errors}
          report["rows"].append(row)
          proof=source_proof(new);row["sourceProof"]=proof
          require(len(proof["rows"])==8 and all(r["peak"]<=5 and r["over5"]==0 for r in proof["rows"]),"Original native raster proof exceeds 5 channel levels")
          require(proof["registrationOpaqueSamples"]>10000 and proof["registrationOpaqueMean"]<=20,"Frozen artwork does not align with original native monitor position")
          require(row["outsideMonitorDiff"]<=5,"Monitor introduction changed outside authored screen support")
          for b in boxes:require(peak(ImageChops.difference(cold[0].crop(b),cold[1].crop(b)))>5,"A monitor region did not animate")
          for q in (old,new,full):
            q.mouse.move(*point(700,520));q.evaluate("advanceFrames(4)")
          # Trusted input on original monitor, right and left keyboards.
          for target in ((997,328),(1020,357),(944,356)):
            before=new.evaluate("world.monitorState().activation")
            for q in (old,new,full):
              q.mouse.click(*point(*target));q.evaluate("advanceFrames(12)")
            after=new.evaluate("world.monitorState().activation")
            row["input"].append({"target":target,"before":before,"after":after})
            require(after>before,"Monitor/keyboard click did not activate native response")
            a,b=capture(new),capture(full)
            roi=peak(ImageChops.multiply(ImageChops.difference(a,b),Image.merge("RGB",(mask,)*3)))
            row["roi"].append(roi);require(roi<=5,"Dirty versus full monitor ROI differs")
          a=capture(new)
          new.evaluate("advanceFrames(10)");b=capture(new)
          deltas=[peak(ImageChops.difference(a.crop(r),b.crop(r))) for r in boxes]
          row["timeline"]=deltas;require(all(v>5 for v in deltas),"All three screens must change over time")
          reduced_old=page(urls[0],reduced="reduce");reduced_new=page(urls[1],reduced="reduce")
          delta=peak(ImageChops.difference(capture(reduced_old),capture(reduced_new)))
          row["reducedMotionDiff"]=delta;require(delta<=5,"Original reduced-motion scene changed")
          require(reduced_new.evaluate("world.monitorState().surfaces===0"),"Reduced motion retained scratch surface")
          row["activeMonitor"]=new.evaluate("world.monitorState()")
          require(row["activeMonitor"]["surfaces"]==1 and row["activeMonitor"]["pixels"]==514*191,"Unexpected active scratch allocation")
          require(not errors,"Browser errors: "+str(errors))
          for q in (old,new,full,reduced_old,reduced_new):q.close()
        browser.close()
    finally:
      for s in servers:s.shutdown();s.server_close()
      report["pass"]=len(report["rows"])==2 and not report["failures"]
      out.write_text(json.dumps(report,indent=2)+"\n")
    assert report["pass"],report["failures"]
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("root",type=Path);p.add_argument("output",type=Path);a=p.parse_args();run(a.root,a.output)
