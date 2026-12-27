"""Measure candidate contiguous painter runs from actual retained GL draws."""
import argparse
import json
import math
import time
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact, server_for

# The observer computes clipped screen bounding boxes conservatively. These
# estimates are not raster coverage or GPU timing. The cache decision must
# additionally verify exact pixels, invalidation and memory/workload costs.
PROBE = """(() => {
const stride=34, recordStride=68;
const rows=new Map();let enabled=false,frames=0,rebuilds=0,world=[];
function bounds(data,o,w,h) {
 const a=data[o+14],b=data[o+15],c=data[o+16],d=data[o+17];
 if(c<=a||d<=b||data[o+18]<=0) return null;
 const xs=[],ys=[];
 for(const u of [a,c]) for(const v of [b,d]){
  xs.push(data[o]+data[o+2]*u+data[o+4]*v);
  ys.push(data[o+1]+data[o+3]*u+data[o+5]*v);
 }
 const l=Math.max(0,Math.floor(Math.min(...xs))),t=Math.max(0,Math.floor(Math.min(...ys))),
       r=Math.min(w,Math.ceil(Math.max(...xs))),bott=Math.min(h,Math.ceil(Math.max(...ys)));
 return r>l&&bott>t?[l,t,r,bott]:null;
}
function area(b){return b?(b[2]-b[0])*(b[3]-b[1]):0;}
function combine(a,b){return !a?b:!b?a:[Math.min(a[0],b[0]),Math.min(a[1],b[1]),Math.max(a[2],b[2]),Math.max(a[3],b[3])];}
window.realmObserveStaticRunFrame=(ordered,data,w,h,rebuild)=>{
 if(!enabled)return;
 frames++;if(rebuild)rebuilds++;world=[w,h];
 for(let i=0;i<ordered.length;i++){
  const r=ordered[i],id=r.id,o=i*recordStride;
  const bytes=data.slice(o,o+recordStride),boxes=[bounds(data,o,w,h),bounds(data,o+stride,w,h)].filter(Boolean);
  const footprint=boxes.reduce((a,b)=>a+area(b),0);
  const current=rows.get(id);
  if(!current){rows.set(id,{id,index:i,label:r.definition?.id??r.element.dataset?.kitchenPart??r.element.dataset?.motion??r.element.id??id,seen:1,geometryChanges:0,textureChanges:0,orderChanges:0,revision:r.revision,bytes,firstBoxes:boxes,footprint,peakArea:footprint,box:boxes.reduce(combine,null),visible:r.visible});continue;}
  current.seen++;
  if(current.index!==i)current.orderChanges++;
  if(current.revision!==r.revision)current.textureChanges++;
  if(current.bytes.some((v,j)=>v!==bytes[j]))current.geometryChanges++;
  current.revision=r.revision;current.bytes=bytes;current.peakArea=Math.max(current.peakArea,footprint);
 }
};
window.realmStartStaticProbe=()=>{rows.clear();frames=0;rebuilds=0;enabled=true;};
window.realmStopStaticProbe=()=>{
 enabled=false;const entries=[...rows.values()].sort((a,b)=>a.index-b.index).map(({bytes,revision,...rest})=>rest);
 const runs=[];let run=[];
 function flush(){if(run.length<2){run=[];return;}
  const box=run.reduce((a,r)=>combine(a,r.box),null),sum=run.reduce((a,r)=>a+r.footprint,0);
  const footprint=area(box);
  runs.push({count:run.length,first:run[0].index,last:run.at(-1).index,labels:run.map(r=>r.label),box,footprint,sum,savings:sum-footprint});
  run=[];
 }
 for(const e of entries){
  const stable=e.seen===frames&&!e.geometryChanges&&!e.textureChanges&&!e.orderChanges;
  if(!stable){flush();continue;}
  if(e.footprint)run.push(e);
 }
 flush();
 return {frames,rebuilds,world,entries,runs};
};
})();"""

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--root", type=Path, required=True)
p.add_argument("--out", type=Path, required=True)
p.add_argument("--seconds", type=float, default=6)
a = p.parse_args()
server = server_for(a.root.resolve())
result = {"artifact": artifact(a.root), "softwareGL": True, "samples": []}
try:
    with sync_playwright() as pw:
        b = pw.chromium.launch(args=["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"])
        for label,w,h,dpr in [("windows",1536,791,2.5),("mac-narrow",709,775,2)]:
            page=b.new_page(viewport={"width":w,"height":h},device_scale_factor=dpr)
            errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
            page.add_init_script(PROBE)
            page.goto(f"http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab",wait_until="domcontentloaded",timeout=120000)
            page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
            r=page.locator("#layered-stage").bounding_box()
            page.mouse.move(r["x"]+r["width"]*.48,r["y"]+r["height"]*.63)
            page.wait_for_timeout(600)
            page.evaluate("realmStartStaticProbe()")
            page.wait_for_timeout(a.seconds*1000)
            start=time.monotonic()
            while time.monotonic()-start<a.seconds:
                t=time.monotonic()-start
                page.mouse.move(r["x"]+r["width"]*(.48+.13*math.sin(t*2.6)),r["y"]+r["height"]*(.63+.05*math.sin(t*3.7)))
                time.sleep(.016)
            data=page.evaluate("realmStopStaticProbe()")
            assert data["frames"]>=10 and not errors,(data["frames"],errors)
            assert page.evaluate("document.querySelector('#layered-stage').sceneV2Stats().active")
            data["shape"]=label;data["errors"]=errors;result["samples"].append(data)
            a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2))
            total=sum(e["peakArea"] for e in data["entries"])
            stable=sum(e["footprint"] for e in data["entries"] if e["seen"]==data["frames"] and not (e["geometryChanges"] or e["textureChanges"] or e["orderChanges"]))
            viable=[r for r in data["runs"] if r["savings"]>0]
            print(label,{"frames":data["frames"],"area":total,"stable":stable,"positiveRuns":len(viable),"estimatedSavings":sum(r["savings"] for r in viable),"best":sorted(viable,key=lambda r:-r["savings"])[:6]},flush=True)
            page.close()
        b.close()
finally:
    server.shutdown();server.server_close()
