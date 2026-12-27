"""Pressure-only estimate of ambient upload bursts, not blanket throttling.

This opt-in software lab preserves all original animation clocks and
interactive/essential/retained-motion updates. A slow visible renderer may
delay nonurgent source raster writes, oldest due item first, without
suppressing the animation. Healthy frames retain the exact existing policy.
"""
import argparse
import io
import json
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p=argparse.ArgumentParser(description=__doc__);p.add_argument("--commit",default="HEAD");p.add_argument("--budget",type=int,default=85000);p.add_argument("--output",type=Path,required=True);a=p.parse_args()
if not 50000<=a.budget<=180000:p.error("Bound the isolated work estimate between 50k and 180k pixels")
root=Path(__file__).resolve().parents[1];commit=subprocess.check_output(["git","rev-parse",a.commit],cwd=root,text=True).strip()
with TemporaryDirectory(prefix="realm-pressure-budget-",dir=root.parent) as temp:
    work=Path(temp);archive=subprocess.check_output(["git","archive",commit],cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(work,filter="data")
    (work/"node_modules").symlink_to(root/"node_modules",target_is_directory=True)
    def edit(path,edits):
        path=work/path;s=path.read_text()
        for old,new in edits:
            if s.count(old)!=1:raise RuntimeError("Missing exact lab hook "+old)
            s=s.replace(old,new,1)
        path.write_text(s)
    edit("src/engine/render/scene-v2/profile.js",[
        ("const compositeLab=Object.freeze({...composite,allowSoftwareGpu:true});",f"const compositeLab=Object.freeze({{...composite,allowSoftwareGpu:true,pressureTextureBudget:{a.budget}}});")
    ])
    edit("src/engine/animation/room-frame-loop.js",[
        ("import {requestSceneFrame,cancelSceneFrame}","import {retainedRoomMotionFor} from '../render/scene-v2/direct-motion.js';\nimport {requestSceneFrame,cancelSceneFrame}"),
        (" let cursor=0,roomRAF=null,lastFrame=-Infinity,lastRoomTick=-Infinity;",""" let cursor=0,roomRAF=null,lastFrame=-Infinity,lastRoomTick=-Infinity;
 let pressureFrames=0,healthyFrames=0,pressureActive=false;
 function textureCost(o){
  const r=o.paintDirtyRect;
  return r?r[2]*r[3]:o.c.width*o.c.height;
 }"""),
        ("  const settled=stage.dataset.scenePainted==='true';","""  const settled=stage.dataset.scenePainted==='true';
  if(sceneBudget?.pressureTextureBudget&&settled&&Number.isFinite(nativeGap)){
   if(nativeGap>30){pressureFrames=Math.min(8,pressureFrames+1);healthyFrames=0;}
   else if(nativeGap<20){if(++healthyFrames>=12){pressureFrames=0;pressureActive=false;}}
   else healthyFrames=0;
   if(pressureFrames>=4)pressureActive=true;
  }"""),
        ("   due.push({o,index,age,urgent,firstPaint,activating,priorityAmbient,petCadence,heldPeriod,late:","   due.push({o,index,age,urgent,firstPaint,activating,priorityAmbient,petCadence,heldPeriod,essential,late:"),
        ("  let painted=0,initialPainted=0,initialPixels=0,ambientPainted=0;","  let painted=0,initialPainted=0,initialPixels=0,ambientPainted=0,ambientTextureWork=0,ambientTexturePaints=0,deferredTextures=0;"),
        ("  for(const {o,index,age,urgent,firstPaint,activating,priorityAmbient,petCadence,heldPeriod} of due){","  for(const {o,index,age,urgent,firstPaint,activating,priorityAmbient,petCadence,heldPeriod,essential} of due){"),
        ("   if(!urgent&&(continuity||o.id!=='water')){","""   // Under visible sustained frame pressure, limit only nonurgent
   // native texture work. Retained geometry, essential water, interactions
   // and first paints are unchanged. Skipped items keep their original
   // deadline, so the normal oldest-due priority rotates work fairly.
   if(pressureActive&&!priming&&!urgent&&!essential&&!(o.retainedMotion??retainedRoomMotionFor(o.c))?.active){
    const cost=textureCost(o);
    if(ambientTexturePaints&&ambientTextureWork+cost>sceneBudget.pressureTextureBudget){deferredTextures++;continue;}
    ambientTextureWork+=cost;ambientTexturePaints++;
   }
   if(!urgent&&(continuity||o.id!=='water')){"""),
        ("stage.roomScheduler={budget,due:due.length,painted,ms:performance.now()-frameStart}","stage.roomScheduler={budget,due:due.length,painted,ms:performance.now()-frameStart,pressureActive,ambientTextureWork,ambientTexturePaints,deferredTextures}"),
    ])
    out=a.output.resolve();subprocess.run(["python",str(work/"tools/build_site.py"),"--output",str(out)],cwd=work,check=True)
    print(json.dumps({"sourceCommit":commit,"budget":a.budget,"artifact":json.loads((out/"build-info.json").read_text())}))
