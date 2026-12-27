"""Alternate two texture banks inside one retained renderer and one draw.

A GPU-to-GPU copy initializes the second bank, then each bank retains
its own source revisions and union of missed dirty updates. No new
visible surfaces, no readback, and no skipped simulation frames.
An isolated diagnostic for texture read/write synchronization hazards;
extra memory and startup cost must be measured, not assumed free.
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
with TemporaryDirectory(prefix="realm-double-atlas-",dir=root.parent) as temp:
    work=Path(temp);archive=subprocess.check_output(["git","archive",commit],cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:tar.extractall(work,filter="data")
    (work/"node_modules").symlink_to(root/"node_modules",target_is_directory=True)
    backend=work/"src/engine/render/scene-v2/gpu-backend.js";s=backend.read_text()
    def replace(old,new):
        global s
        if s.count(old)!=1:raise RuntimeError("Missing exact bank lab hook "+old)
        s=s.replace(old,new,1)
    replace("import {sceneOrder} from './retained-scene.js';","import {sceneOrder,combineDirtyRegions} from './retained-scene.js';")
    replace("let prog,tex,buffer,vao,scratch=null,scratchPen=null;","let prog,tex,secondTex,copyFbo,buffer,vao,scratch=null,scratchPen=null;")
    replace("  if(tex)gl.deleteTexture(tex);if(prog)gl.deleteProgram(prog);","  if(tex)gl.deleteTexture(tex);if(secondTex)gl.deleteTexture(secondTex);if(copyFbo)gl.deleteFramebuffer(copyFbo);if(prog)gl.deleteProgram(prog);")
    replace("const uploadSummary=new Map(),revisions=new Map(),retained=","const uploadSummary=new Map(),bankRevisions=[new Map(),new Map()],pendingBanks=[new Map(),new Map()];let revisions=bankRevisions[0],bankCopyMs=0,bankReady=false;const retained=")
    replace("  return {\n   kind:'webgl2',atlasPixels:packed.area,atlasMembers:sizes.size,","""  function cloneBank(){
   const start=performance.now();
   secondTex=gl.createTexture();copyFbo=gl.createFramebuffer();
   if(!secondTex||!copyFbo)throw Error('Second atlas resource allocation');
   gl.bindTexture(gl.TEXTURE_2D,secondTex);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,packed.width,packed.height,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
   gl.bindFramebuffer(gl.FRAMEBUFFER,copyFbo);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tex,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error('Cannot copy first atlas');
   gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,packed.width,packed.height);
   gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,tex);
   if(gl.getError()!==gl.NO_ERROR)throw Error('Second atlas copy failed');
   for(const [id,rev] of bankRevisions[0])bankRevisions[1].set(id,rev);
   bankReady=true;bankCopyMs=performance.now()-start;
  }
  function bankChanges(changed,bank){
   for(const item of changed){
    const key=item.record.textureId??item.record.id;
    for(const pending of pendingBanks){
     const previous=pending.get(key);
     pending.set(key,{record:item.record,rect:previous?combineDirtyRegions(previous.rect,item.rect):item.rect});
    }
   }
   const pending=pendingBanks[bank],list=[...pending.values()];pending.clear();return list;
  }
  return {
   kind:'webgl2',atlasPixels:packed.area*2,atlasMembers:sizes.size,""")
    replace("setupPhases:()=>({...setupPhases}),","setupPhases:()=>({...setupPhases,bankCopyMs,bankReady,bankCount:2}),")
    replace("    return primed===initialRecords.length;","    if(primed===initialRecords.length&&!bankReady)cloneBank();\n    return primed===initialRecords.length&&bankReady;")
    replace("    gl.bindTexture(gl.TEXTURE_2D,tex);let uploads=0,uploadPixels=0;\n    const changedTextures=retained?registry.retained.takeTextures():registry.records;",
"""    if(!retained||!bankReady)throw Error('Bank diagnostic requires a primed retained scene');
    const bank=frames%2;revisions=bankRevisions[bank];
    gl.bindTexture(gl.TEXTURE_2D,bank?secondTex:tex);let uploads=0,uploadPixels=0;
    const changedTextures=bankChanges(registry.retained.takeTextures(),bank);""")
    backend.write_text(s)
    out=a.output.resolve();subprocess.run(["python",str(work/"tools/build_site.py"),"--output",str(out)],cwd=work,check=True)
    print(json.dumps({"sourceCommit":commit,"artifact":json.loads((out/"build-info.json").read_text())}))
