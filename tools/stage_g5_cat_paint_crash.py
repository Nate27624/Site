"""Private G5 exact-source P0 cat paint-error reproduction stage.
Production entry bytes unchanged; private clone only admission/observation.
"""
import hashlib,json,pathlib,shutil,struct,subprocess,argparse
G5="7fa43a2ebb6924b3ff357df92d234a3cacb09049"
ENTRY="labs/world/native-stroke-batch-physical-entry.js"
HTML="labs/world/native-stroke-batch-physical.html"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
GLYPH_SHA="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
def need(v,m):
    if not v:raise ValueError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def run(repo,*a):return subprocess.check_output(a,cwd=repo,text=True).strip()
def git(repo,*a):return run(repo,"git",*a)
def inv(root):return {p.relative_to(root).as_posix():sha(p.read_bytes()) for p in root.rglob("*") if p.is_file()}
def manifest(rows):return "".join(f"{v}  stage/{k}\n" for k,v in sorted(rows.items(),key=lambda i:tuple(i[0].split("/")))).encode()
def edit(s,a,b):
    need(s.count(a)==1,"Exact private entry patch anchor drift "+a[:100]);return s.replace(a,b)
OBS="""const p0Rooms={};let p0Failure=null,p0Targets=null,p0LastDraw=null;
function p0Error(e){return {message:String(e?.message??e),stack:String(e?.stack??''),cause:e?.cause?p0Error(e.cause):null};}
function p0Pick(map,assets){
 const hit=(id,p)=>{const m=id==="cat"?{size:map.catSprite.size,box:map.boxes.cat}:map.mediaMasks[id];return spriteHit(assets.bytes(id+"Hit"),m.size,m.box,p,.5);};
 const [x,y,w,h]=map.boxes.cat;
 function find(side,cat){let best=null,score=Infinity;
  for(let v=cat?y+.5:379.5;v<(cat?y+h:409);v++)for(let u=cat?x+.5:406.5;u<(cat?x+w:507);u++){
   if((u<(cat?x+w/2:455))!==(side==="left"))continue;
   const p=[u,v];if(cat?!hit("cat",p):(!hit("sofa",p)||hit("cat",p)||hit("coffee-table",p)||hit("lounge-books",p)))continue;
   const q=(u-(cat?x+w*(side==="left"?.30:.70):side==="left"?412:494))**2+(v-(cat?y+h*.55:side==="left"?402:385))**2;
   if(q<score){score=q;best=p;}
  }if(!best)throw Error("P0 exact target not found "+side+" "+cat);return best;
 }
 return {catLeft:find("left",true),catRight:find("right",true),sofaLeft:find("left",false),sofaRight:find("right",false),leave:[355,304],far:[660,570]};
}
"""
def source(repo):
    need(git(repo,"rev-parse","HEAD")==G5,"Exact public G5 source required")
    raw=(repo/ENTRY).read_bytes();need(blob(raw)=="2d4f3c0c47d95947c20be0d658a609700815c381","Exact production G5 entry bytes")
    s=raw.decode()
    s=edit(s,'import {prepareDepthOcclusion} from "./depth-occlusion.js";','import {prepareDepthOcclusion} from "./depth-occlusion.js";\nimport {spriteHit} from "./sprite-hit.js";\nif(!["127.0.0.1","localhost"].includes(location.hostname))throw Error("Private P0 correctness fixture only");\n'+OBS)
    s=edit(s,"failIfMajorPerformanceCaveat:true","failIfMajorPerformanceCaveat:false")
    s=edit(s,r'''if(/(^|\W)(warp|swiftshader|llvmpipe|softpipe|software|basic render driver|virtualbox|svga3d|virgl)(\W|$)/i.test(s))why="software or virtual renderer: "+renderer;
  else if(!/(intel|nvidia|amd|radeon|apple|adreno|mali|powervr|tegra|qualcomm|arc|geforce)/i.test(s))why="unrecognized GPU: "+renderer;''',
      'if(!/swiftshader/i.test(s))why="Explicit private software correctness requires SwiftShader: "+renderer;')
    s=edit(s,"physicalCandidate:true,correctnessOnly:false","physicalCandidate:false,correctnessOnly:true")
    s=edit(s,"createMultiRegionAssembly(map,{includeUi:true","createMultiRegionAssembly(map,{observe:(id,state,clock)=>{if(id==='player-room')p0Rooms.player={...state,clock};},includeUi:true")
    s=edit(s,"const gpu=createOrderedGpuBackend(canvas,images,sizes,{","p0Targets??=p0Pick(map,assets);\n   const gpu=createOrderedGpuBackend(canvas,images,sizes,{")
    s=edit(s,"return gpu;\n  },readView:size",'''return {...gpu,draw(...a){p0LastDraw={commandCount:a[0].length,typed:a[0].filter(c=>c.kind==="projected-authored-gesture"),projection:a[1],pose:p0Rooms.player?.state?.petPose??null};try{return gpu.draw(...a);}catch(e){p0Failure={error:p0Error(e),backend:gpu.snapshot(),draw:p0LastDraw};throw e;}}};
  },readView:size''')
    s=edit(s,"profile:profileEnabled,\n  onError:", "profile:profileEnabled,debugTrace:true,debugInputQueue:true,\n  onError:")
    s=edit(s,'await runtime.start();status.textContent=', '''window.__P0=Object.freeze({snapshot:()=>({runtime:runtime?.snapshot(),backend:backend?.snapshot(),view,witness,player:p0Rooms.player?.state??null,lastFailure:p0Failure,lastDraw:p0LastDraw,status:status.textContent}),targets:()=>p0Targets});
 await runtime.start();status.textContent=''')
    return raw,s.encode()
def main(repo,out):
    original,private=source(repo)
    out.mkdir();stage=out/"stage";material=json.loads(run(repo,"python","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    need(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and not material["artifactInputs"],"Exact G5 art")
    need(sha(manifest(inv(stage)))==ART,"Canonical staged G5 art")
    m=repo/"labs/world/art/frozen-c75/full-world-manifest.json";need(sha(m.read_bytes())==MANIFEST,"Canonical G5 art manifest");shutil.copyfile(m,stage/"frozen-art-manifest.json")
    glyph=repo/"labs/world/art/native-mailbox-glyphs";g=(glyph/"manifest.json").read_bytes();need(sha(g)==GLYPH_SHA,"G5 glyph manifest")
    (stage/"test/mail-glyphs").mkdir();shutil.copyfile(glyph/"manifest.json",stage/"test/mail-glyphs/manifest.json")
    for k,row in json.loads(g)["glyphs"].items():
      s=glyph/(k+".png");need(sha(s.read_bytes())==row["sha256"],"G5 glyph hash");shutil.copyfile(s,stage/"test/mail-glyphs"/s.name)
    e=repo/"labs/world/private-p0-cat-crash-entry.js";need(not e.exists(),"Private entry collision");e.write_bytes(private)
    try:
      eb=repo/"node_modules/.bin/esbuild";need(run(repo,str(eb),"--version")=="0.28.2","exact esbuild")
      meta=out/"esbuild-meta.json";run(repo,str(eb),str(e.relative_to(repo)),"--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--metafile="+str(meta),"--outfile="+str(stage/"test/p0-entry.js"))
      graph=sorted(json.loads(meta.read_bytes())["inputs"])
      for x in graph:
        if x==str(e.relative_to(repo)):continue
        f=repo/x;need(f.is_file() and git(repo,"rev-parse","HEAD:"+x)==blob(f.read_bytes()),"Non-entry source modified "+x)
      h=(repo/HTML).read_text().replace("native-stroke-batch-physical-entry.js","p0-entry.js");(stage/"test/p0.html").write_text(h)
      need((repo/ENTRY).read_bytes()==original,"Normal entry changed")
    finally:e.unlink()
    rows=inv(stage);need(len(rows)==99,"Exact scoped private G5 staged files");raw=manifest(rows);(out/"stage.sha256").write_bytes(raw)
    result={"sourceCommit":G5,"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"productionEntrySHA":sha(original),"privateEntrySHA":sha(private),"stagePaths":len(rows),"stageSHA256":sha(raw),"actualRuntimeGraph":graph,"sourceEntryChanges":"loopback software admission plus readonly actual diagnostics; all imported runtime bytes exact G5","physicalVerified":False}
    (out/"provenance.json").write_text(json.dumps(result,indent=2));print(json.dumps(result))
if __name__=="__main__":
    a=argparse.ArgumentParser();a.add_argument("--repo",type=pathlib.Path,required=True);a.add_argument("--out",type=pathlib.Path,required=True);q=a.parse_args();main(q.repo.resolve(),q.out.resolve())
