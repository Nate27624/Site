"""Isolate one opaque retained world with the exact original sky cover art.

This experimental artifact keeps the selected normal runtime unchanged.
The browser no longer blends a separate sky layer under a full transparent
world while active; the one ordered atlas adds the original cover image.
Toggling or losing the source restores native presentation.
"""
import argparse
import io
import json
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p=argparse.ArgumentParser(description=__doc__);p.add_argument("--commit",default="HEAD");p.add_argument("--output",type=Path,required=True);a=p.parse_args()
root=Path(__file__).resolve().parents[1];commit=subprocess.check_output(["git","rev-parse",a.commit],cwd=root,text=True).strip()
with TemporaryDirectory(prefix="realm-opaque-sky-",dir=root.parent) as temp:
    work=Path(temp);archive=subprocess.check_output(["git","archive",commit],cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(work,filter="data")
    (work/"node_modules").symlink_to(root/"node_modules",target_is_directory=True)
    modules=work/"src/engine/render/scene-v2"
    def edit(name,edits):
        path=modules/name;s=path.read_text()
        for old,new in edits:
            if s.count(old)!=1:raise RuntimeError(f"Missing exact lab hook in {name}: {old}")
            s=s.replace(old,new,1)
        path.write_text(s)
    edit("profile.js",[
        ("const compositeLab=Object.freeze({...composite,allowSoftwareGpu:true});","const compositeLab=Object.freeze({...composite,allowSoftwareGpu:true,opaqueSky:true});")
    ])
    edit("gpu-backend.js",[
        ("sceneGpuContext(canvas,{sharpGpu=false,allowSoftwareGpu=false}={})","sceneGpuContext(canvas,{sharpGpu=false,allowSoftwareGpu=false,opaqueSky=false}={})"),
        ("canvas.getContext('webgl2',{alpha:true,","canvas.getContext('webgl2',{alpha:!opaqueSky,"),
        ("{sharpGpu=false,allowSoftwareGpu=false,cropImmutableAlpha=false}={},providedContext=null)","{sharpGpu=false,allowSoftwareGpu=false,cropImmutableAlpha=false,opaqueSky=false}={},providedContext=null)"),
        ("providedContext??sceneGpuContext(canvas,{sharpGpu,allowSoftwareGpu})","providedContext??sceneGpuContext(canvas,{sharpGpu,allowSoftwareGpu,opaqueSky})"),
        ("gl.clearColor(0,0,0,0);","gl.clearColor(0,0,0,opaqueSky?1:0);"),
    ])
    edit("presentation.js",[
        ("clipImmutableAlpha:profile.clipImmutableAlpha===true,objects","clipImmutableAlpha:profile.clipImmutableAlpha===true,opaqueSky:profile.opaqueSky===true,objects"),
        ("  if(failed||document.hidden)return;","""  if(failed||document.hidden)return;
  if(profile.opaqueSky){
   const sky=stage.querySelector('#layered-sky');
   if(!sky||sky.hidden){fail('Opaque sky unavailable');return;}
   if(!sky.getAttribute('src')||!sky.complete)return;
   if(!sky.naturalWidth){fail('Opaque sky unavailable');return;}
  }"""),
    ])
    edit("source-registry.js",[
        ("clipImmutableAlpha=false,reuseComputedStyles=true,objects=[]}","clipImmutableAlpha=false,reuseComputedStyles=true,opaqueSky=false,objects=[]}"),
        ("const nestedZ=section?numericZ(style):0,inRange=Number.isFinite(z)&&z>=low&&z<=high;","const nestedZ=section?numericZ(style):0,isSky=opaqueSky&&el.id==='layered-sky',inRange=isSky||Number.isFinite(z)&&z>=low&&z<=high;"),
        ("  return {z,localZ,nestedZ,inRange,visible,alpha:Number.isFinite(alpha)?Math.max(0,Math.min(1,alpha)):1,","""  if(isSky){
   const rect=el.getBoundingClientRect(),scale=Math.max(rect.width/w,rect.height/h);
   const rw=w*scale,rh=h*scale,left=rect.left+(rect.width-rw)/2,top=rect.top+(rect.height-rh)/2;
   const sx=width/view.width,sy=height/view.height;
   geometry=[left,top,left+rw,top,left,top+rh,left+rw,top+rh].map((v,i)=>(v-(i%2?view.top:view.left))*(i%2?sy:sx));
  }
  return {z,localZ,nestedZ,inRange,visible,alpha:Number.isFinite(alpha)?Math.max(0,Math.min(1,alpha)):1,"""),
        ("if(!drawable(el)||el.id==='layered-player-fx'||el.id==='layered-sky'||sharpGpu&&el.id==='layered-water-crest')return;","if(!drawable(el)||el.id==='layered-player-fx'||(!opaqueSky&&el.id==='layered-sky')||sharpGpu&&el.id==='layered-water-crest')return;"),
        ("if((z<low||z>high)&&el.id!=='realm-cushion-deformation'||","if((z<low||z>high)&&el.id!=='realm-cushion-deformation'&&!(opaqueSky&&el.id==='layered-sky')||"),
        ("if(!drawable(el)||el.id==='realm-v2-scene'||el.id==='layered-player-fx'||el.id==='layered-sky'||sharpGpu&&el.id==='layered-water-crest')return;","if(!drawable(el)||el.id==='realm-v2-scene'||el.id==='layered-player-fx'||(!opaqueSky&&el.id==='layered-sky')||sharpGpu&&el.id==='layered-water-crest')return;"),
    ])
    out=a.output.resolve()
    subprocess.run(["python",str(work/"tools/build_site.py"),"--output",str(out)],cwd=work,check=True)
    print(json.dumps({"sourceCommit":commit,"artifact":json.loads((out/"build-info.json").read_text())}))
