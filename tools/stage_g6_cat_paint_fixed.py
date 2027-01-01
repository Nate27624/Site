"""Stage exact latest normal source with typed performance-overrun correction.
Normal hardware entry unchanged; private clone only explicit software/trace/diagnostics.
"""
import pathlib,hashlib,json,shutil,argparse
from stage_g5_cat_paint_crash import OBS,need,sha,blob,run,git,inv,manifest,edit,ART,ASSET_SET,MANIFEST,GLYPH_SHA
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
BASE="150b7f1cb3d68cb29a4930c6e39d352bfb4b5d34"
PARENT="61ab355f7895dad22ea1b30275e534fcd7d26e51"
ENTRY="labs/world/native-packed-sky-normal-entry.js"
HTML="labs/world/native-packed-sky-normal.html"
def source(repo):
    need(git(repo,"merge-base","HEAD",PARENT)==PARENT,"Exact fixed latest source ancestor");need(git(repo,"rev-parse","HEAD:labs/world/native-typed-gesture-gpu-owner.js")=="dc1ed04acd6f5197909287f4b27411bf32ec089c","Exact fixed owner")
    raw=(repo/ENTRY).read_bytes();need(blob(raw)=="8ff71dafa1565b0a87a932d4b72618ee06c62795","Exact untouched latest normal hardware entry")
    s=raw.decode()
    s=edit(s,'import {prepareDepthOcclusion} from "./depth-occlusion.js";','import {prepareDepthOcclusion} from "./depth-occlusion.js";\nimport {spriteHit} from "./sprite-hit.js";\nif(!["127.0.0.1","localhost"].includes(location.hostname))throw Error("Private P0 fixed correctness fixture only");\n'+OBS+'\nlet p0LossExtension=null;')
    s=edit(s,"failIfMajorPerformanceCaveat:true","failIfMajorPerformanceCaveat:false")
    s=edit(s,r'''if(/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))why="software or virtual renderer: "+renderer;
  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer;''',
      'if(!/swiftshader/i.test(s))why="Explicit private software correctness requires SwiftShader: "+renderer;')
    s=edit(s,"witness={physicalCandidate:true,correctnessOnly:false,renderer,vendor,reason:why};return {ok:true,gl,renderer};","p0LossExtension=gl.getExtension('WEBGL_lose_context');witness={physicalCandidate:false,correctnessOnly:true,renderer,vendor,reason:why};return {ok:true,gl,renderer};")
    s=edit(s,"createMultiRegionAssembly(map,{includeUi:true","createMultiRegionAssembly(map,{observe:(id,state,clock)=>{if(id==='player-room')p0Rooms.player={...state,clock};},includeUi:true")
    s=edit(s,"const gpu=createOrderedGpuBackend(canvas,images,sizes,{","p0Targets??=p0Pick(map,assets);\n   const gpu=createOrderedGpuBackend(canvas,images,sizes,{")
    s=edit(s,"return gpu;\n  },readView:","""return {...gpu,draw(...a){p0LastDraw={commandCount:a[0].length,typed:a[0].filter(c=>c.kind==="projected-authored-gesture"),projection:a[1],pose:p0Rooms.player?.state?.petPose??null};try{return gpu.draw(...a);}catch(e){p0Failure={error:p0Error(e),backend:gpu.snapshot(),draw:p0LastDraw};throw e;}}};
  },readView:""")
    s=edit(s,"profile:profileEnabled,eventProfile:profileEnabled,onError","profile:profileEnabled,eventProfile:profileEnabled,debugTrace:true,debugInputQueue:true,onError")
    s=edit(s,'await runtime.start();const first=runtime.snapshot(),host=hostPort.privateHostSnapshot();','''window.__P0=Object.freeze({snapshot:()=>({runtime:runtime?.snapshot(),backend:backend?.snapshot(),view:currentView(),witness,player:p0Rooms.player?.state??null,lastFailure:p0Failure,lastDraw:p0LastDraw,status:status.textContent,host:hostPort?.privateHostSnapshot(),hidden:document.hidden}),targets:()=>p0Targets,lose(){need(p0LossExtension,"actual context loss unavailable");p0LossExtension.loseContext();},restore(){need(p0LossExtension,"actual context restore unavailable");p0LossExtension.restoreContext();}});
 await runtime.start();const first=runtime.snapshot(),host=hostPort.privateHostSnapshot();''')
    return raw,s.encode()
def main(repo,out):
    original,private=source(repo)
    out.mkdir();stage=out/"stage";material=json.loads(run(repo,"python3","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    need(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and not material["artifactInputs"],"Exact latest art")
    need(sha(manifest(inv(stage)))==ART,"Canonical staged art")
    m=repo/"labs/world/art/frozen-c75/full-world-manifest.json";need(sha(m.read_bytes())==MANIFEST,"Canonical art manifest");shutil.copyfile(m,stage/"frozen-art-manifest.json")
    planes=decode_planes((stage/"assets/layered/sky.webp").read_bytes(),m.read_bytes());raw=pack_planes(planes);need(len(raw)==4064256 and sha(raw)==PACK_SHA,"Exact packed raw source");payload=rowdelta_sidecar(planes);need(len(payload)==595474 and sha(payload)==SIDECAR_SHA,"Exact original sidecar")
    sidecar=stage/"test/private/packed-yuv-sky-rowdelta.zlib";sidecar.parent.mkdir(exist_ok=True);sidecar.write_bytes(payload)
    glyph=repo/"labs/world/art/native-mailbox-glyphs";g=(glyph/"manifest.json").read_bytes();need(sha(g)==GLYPH_SHA,"Glyph manifest")
    (stage/"test/mail-glyphs").mkdir();shutil.copyfile(glyph/"manifest.json",stage/"test/mail-glyphs/manifest.json")
    for k,row in json.loads(g)["glyphs"].items():
      s=glyph/(k+".png");need(sha(s.read_bytes())==row["sha256"],"Glyph hash");shutil.copyfile(s,stage/"test/mail-glyphs"/s.name)
    e=repo/"labs/world/private-p0-fixed-cat-entry.js";need(not e.exists(),"Private entry collision");e.write_bytes(private)
    try:
      eb=repo/"node_modules/.bin/esbuild";need(run(repo,str(eb),"--version")=="0.28.2","exact esbuild")
      meta=out/"esbuild-meta.json";run(repo,str(eb),str(e.relative_to(repo)),"--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--metafile="+str(meta),"--outfile="+str(stage/"test/p0-entry.js"))
      graph=sorted(json.loads(meta.read_bytes())["inputs"])
      for x in graph:
        if x==str(e.relative_to(repo)):continue
        f=repo/x;need(f.is_file() and git(repo,"rev-parse","HEAD:"+x)==blob(f.read_bytes()),"Non-entry source modified "+x)
      h=(repo/HTML).read_text().replace("native-packed-sky-normal-entry.js","p0-entry.js");(stage/"test/p0.html").write_text(h)
      need((repo/ENTRY).read_bytes()==original,"Normal hardware entry changed")
    finally:e.unlink()
    rows=inv(stage);need(len(rows)==100,"Exact scoped private latest staged files");raw=manifest(rows);(out/"stage.sha256").write_bytes(raw)
    result={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"baseSource":BASE,"productionEntrySHA":sha(original),"privateEntrySHA":sha(private),"stagePaths":len(rows),"stageSHA256":sha(raw),"actualRuntimeGraph":graph,"sourceEntryChanges":"loopback software admission plus readonly diagnostics; all imported runtime bytes exact fixed source","packedSkySidecar":SIDECAR_SHA,"physicalVerified":False}
    (out/"provenance.json").write_text(json.dumps(result,indent=2));print(json.dumps(result))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--repo",type=pathlib.Path,required=True);a.add_argument("--out",type=pathlib.Path,required=True);q=a.parse_args();main(q.repo.resolve(),q.out.resolve())
