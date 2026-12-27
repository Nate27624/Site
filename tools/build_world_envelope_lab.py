"""Render only a guarded logical world envelope; keep native sky fullscreen.

The full existing world coordinate system and sampling density are preserved.
A crop is selected only if all finite authored source boxes have a meaningful
empty viewport border. Rebuild the original full target before publishing any
newly visible source outside it. This is an isolated laboratory profile.
"""
import argparse
import io
import json
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p=argparse.ArgumentParser(description=__doc__)
p.add_argument("--commit",default="HEAD");p.add_argument("--output",type=Path,required=True)
a=p.parse_args()
root=Path(__file__).resolve().parents[1]
commit=subprocess.check_output(["git","rev-parse",a.commit],cwd=root,text=True).strip()
with TemporaryDirectory(prefix="realm-envelope-",dir=root.parent) as temp:
 work=Path(temp)
 archive=subprocess.check_output(["git","archive",commit],cwd=root)
 with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(work,filter="data")
 (work/"node_modules").symlink_to(root/"node_modules",target_is_directory=True)
 module=work/"src/engine/render/scene-v2/world-envelope.js"
 module.write_text("""// Bounds stay in the original logical world raster. The physical cropped
// framebuffer is just a transparent subrectangle at the same density.
function bounds(record,w,h){
 const q=record.geometry;
 if(!q||q.length!==8||!q.every(Number.isFinite))return record.visible?false:null;
 const x=[q[0],q[2],q[4],q[6]],y=[q[1],q[3],q[5],q[7]];
 const l=Math.max(0,Math.floor(Math.min(...x))),t=Math.max(0,Math.floor(Math.min(...y)));
 const r=Math.min(w,Math.ceil(Math.max(...x))),b=Math.min(h,Math.ceil(Math.max(...y)));
 return r>l&&b>t?[l,t,r,b]:null;
}
export function safeWorldEnvelope(records,w,h,{guard=.05,minSavings=.1}={}){
 if(!(w>0&&h>0))return null;
 let l=w,t=h,r=0,b=0,seen=false;
 // Include even hidden records with a meaningful cached authored box.
 // A visible record without finite geometry cannot be cropped safely.
 for(const record of records){const q=bounds(record,w,h);if(q===false)return null;if(!q)continue;
  seen=true;l=Math.min(l,q[0]);t=Math.min(t,q[1]);r=Math.max(r,q[2]);b=Math.max(b,q[3]);
 }
 if(!seen)return null;
 const pad=Math.ceil(Math.max(32,w*guard,h*guard));
 l=Math.max(0,l-pad);t=Math.max(0,t-pad);r=Math.min(w,r+pad);b=Math.min(h,b+pad);
 const width=r-l,height=b-t,savings=1-width*height/(w*h);
 return savings>=minSavings?{x:l,y:t,width,height,savings,guard:pad}:null;
}
// Chromium snaps a replaced element's local CSS paint box before
// sampling its source. Expand guard edges to nearby logical pixels that
// map almost exactly to integral viewport CSS pixels; never shrink the
// envelope. This avoids a fractional-paint-box shift over the full art.
export function alignEnvelopeToCss(envelope,w,h,cssW,cssH){
 if(!envelope)return null;
 function edge(value,full,css,direction){
  const limit=Math.max(64,Math.ceil(full*.03));
  for(let n=0;n<=limit;n++){
   const v=value+n*direction;
   if(v<=0)return 0;if(v>=full)return full;
   const c=v*css/full;if(Math.abs(c-Math.round(c))<=.02)return v;
  }
  return direction<0?0:full;
 }
 const x=edge(envelope.x,w,cssW,-1),y=edge(envelope.y,h,cssH,-1);
 const r=edge(envelope.x+envelope.width,w,cssW,1),b=edge(envelope.y+envelope.height,h,cssH,1);
 const width=r-x,height=b-y,savings=1-width*height/(w*h);
 return savings>=.1?{...envelope,x,y,width,height,savings,alignedCss:true}:null;
}
export function envelopeContainsVisibleRecords(records,w,h,envelope){
 for(const record of records){if(!record.visible)continue;const q=bounds(record,w,h);if(q===false)return false;if(!q)continue;
  if(q[0]<envelope.x||q[1]<envelope.y||q[2]>envelope.x+envelope.width||q[3]>envelope.y+envelope.height)return false;
 }
 return true;
}
""")
 manifest=work/"tools/runtime-files.json";paths=json.loads(manifest.read_text());paths.append("src/engine/render/scene-v2/world-envelope.js");manifest.write_text(json.dumps(paths,indent=2)+"\n")
 path=work/"src/engine/render/scene-v2/profile.js";s=path.read_text();old="const compositeLab=Object.freeze({...composite,allowSoftwareGpu:true});";assert s.count(old)==1;path.write_text(s.replace(old,"const compositeLab=Object.freeze({...composite,allowSoftwareGpu:true,cropEnvelope:true});"))
 path=work/"src/engine/render/scene-v2/gpu-backend.js";s=path.read_text()
 def replace(old,new):
  global s
  assert s.count(old)==1,old
  s=s.replace(old,new)
 replace("uniform vec2 uSize;","uniform vec2 uSize;\nuniform vec2 uWorldOrigin;")
 replace("gl_Position=vec4(pos/uSize*vec2(2.0,-2.0)+vec2(-1.0,1.0),0.0,1.0);","gl_Position=vec4((pos-uWorldOrigin)/uSize*vec2(2.0,-2.0)+vec2(-1.0,1.0),0.0,1.0);")
 replace("{sharpGpu=false,allowSoftwareGpu=false,cropImmutableAlpha=false}={},providedContext=null)","{sharpGpu=false,allowSoftwareGpu=false,cropImmutableAlpha=false,worldOrigin=[0,0]}={},providedContext=null)")
 replace("gl.useProgram(prog);gl.uniform2f(gl.getUniformLocation(prog,'uSize'),canvas.width,canvas.height);","gl.useProgram(prog);gl.uniform2f(gl.getUniformLocation(prog,'uSize'),canvas.width,canvas.height);\n  gl.uniform2f(gl.getUniformLocation(prog,'uWorldOrigin'),...worldOrigin);")
 path.write_text(s)
 path=work/"src/engine/render/scene-v2/presentation.js";s=path.read_text()
 replace("import {createSceneSourceRegistry} from './source-registry.js';","import {createSceneSourceRegistry} from './source-registry.js';\nimport {safeWorldEnvelope,alignEnvelopeToCss,envelopeContainsVisibleRecords} from './world-envelope.js';")
 replace("let graphPrepares=0,graphResizes=0;","let graphPrepares=0,graphResizes=0,envelope=null,envelopeDisabled=false,envelopeGuardFallbacks=0,envelopeGeometry=-1;")
 replace("  active=false;complete=false;lastSerial=-1;lastPaint=-Infinity;stage.dataset.sceneV2='native-fallback';","  envelope=null;envelopeGeometry=-1;active=false;complete=false;lastSerial=-1;lastPaint=-Infinity;stage.dataset.sceneV2='native-fallback';")
 replace("  if(profile.backend!=='2d')backend=createGpuSceneBackend(canvas,registry,()=>fail('WebGL context lost'),profile,accelerated);",
 """  if(profile.cropEnvelope&&!envelopeDisabled&&new URLSearchParams(location.search).get('envelope')!=='off'){
   envelope=alignEnvelopeToCss(safeWorldEnvelope(registry.records,width,height),width,height,innerWidth,innerHeight);
   if(envelope){
    const rect=stage.getBoundingClientRect(),sx=innerWidth/width,sy=innerHeight/height;
    canvas.width=envelope.width;canvas.height=envelope.height;
    const l=Math.round(envelope.x*sx),t=Math.round(envelope.y*sy),r=Math.round((envelope.x+envelope.width)*sx),b=Math.round((envelope.y+envelope.height)*sy);
    Object.assign(canvas.style,{left:(l-rect.left)+'px',top:(t-rect.top)+'px',width:(r-l)+'px',height:(b-t)+'px'});
   }
  }
  if(profile.backend!=='2d')backend=createGpuSceneBackend(canvas,registry,()=>fail('WebGL context lost'),envelope?{...profile,worldOrigin:[envelope.x,envelope.y]}:profile,accelerated);""")
 replace("   if(!active){const primeStart=performance.now(),done=backend.prime(),elapsed=performance.now()-primeStart;",
 """   // The parent record is the authored rectangle. Direct composite
   // children remain clipped by that rectangle in the original shader.
   // Check changed geometry before masking native layers or drawing; a
   // future interaction outside the guarded region returns to a full
   // target rather than clipping an object or moving the frame boundary.
   if(envelope&&envelopeGeometry!==registry.geometrySerial){
    envelopeGeometry=registry.geometrySerial;
    if(!envelopeContainsVisibleRecords(registry.records,width,height,envelope)){
     envelopeDisabled=true;envelopeGuardFallbacks++;restore();lastRebuild=ms;return;
    }
   }
   if(!active){const primeStart=performance.now(),done=backend.prime(),elapsed=performance.now()-primeStart;""")
 replace("graphPrepares,graphResizes,registry:","graphPrepares,graphResizes,worldEnvelope:envelope,worldEnvelopeDisabled:envelopeDisabled,worldEnvelopeGuardFallbacks:envelopeGuardFallbacks,registry:")
 path.write_text(s)
 out=a.output.resolve();subprocess.run(["python",str(work/"tools/build_site.py"),"--output",str(out)],cwd=work,check=True)
 print(json.dumps({"sourceCommit":commit,"artifact":json.loads((out/"build-info.json").read_text())}))
