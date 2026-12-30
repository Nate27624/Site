"""Authoring-only capture of immutable/common native hit silhouettes.

Use the pinned legacy source graph, not a screenshot containing the floor,
or the candidate's own composite. The current stage receives only alpha
planes and contact geometry; no legacy renderer ships with the candidate.
"""
import argparse,base64,hashlib,io,json,shutil
from pathlib import Path
from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from native_device_gate import QUERY,READY

REFERENCE="66848c480d9c"
EXISTING={"blossom-tree","sofa","coffee-table"}
# These animated silhouettes have separate ownership/poses in the world.
# Desk chair and beanbag use the original resting hit silhouette only;
# the runtime explicitly excludes their mask during swivel/compression.
# Their exact live deformation cannot be certified by a frozen plane.
DYNAMIC={"pond-turtle","pond-frog",
 "brass-scope","open-journal","cabinet-drawer-0","cabinet-drawer-1",
 "mail-door","mail-letter","mail-flag","lab-puppy"}
CAPTURE=r"""async ({existing,dynamic})=>{
 const {visualHitSurface}=await import('/src/engine/render/static-effect-hit-surface.js');
 const {createSceneGeometry}=await import('/src/engine/scene/placement-data.js');
 const {createBoxProjection}=await import('/src/engine/core/scene-space.js');
 const stage=document.querySelector('#layered-stage'),layout=stage.realmSceneLayout;
 if(!layout?.boxes)throw Error('Missing native layout');
 const {boxes,rotations}=layout,{depthGroups,railPaths,layoutBases}=createSceneGeometry(false);
 const rear=boxes['observatory-rail']||[543,193,312,90],omitted=[];
 const capture=(id,kind)=>{
  const box=boxes[id],el=document.getElementById('layered-'+id);
  if(!el||!box||el.hidden||dynamic.includes(id)){
   omitted.push({id,reason:dynamic.includes(id)?'live animated silhouette':!el||!box?'missing source or placement':'native source hidden'});return null;
  }
  // A fixed body installed in the native static atlas can have a hidden
  // CSS presentation and still own an authoritative hit surface.
  const source=el.depthSprite||visualHitSurface(el);
  const natural=[source.naturalWidth??source.width,source.naturalHeight??source.height];
  if(!natural.every(v=>Number.isFinite(v)&&v>0))throw Error('Empty native depth source '+id);
  const c=document.createElement('canvas');
  c.width=Math.min(natural[0],Math.ceil(box[2]*1.5));c.height=Math.min(natural[1],Math.ceil(box[3]*1.5));
  const ctx=c.getContext('2d',{willReadFrequently:true});
  if(kind==='rail'){
   // Native foreground rails project rotation as well as translation.
   // Current frozen world has no editable runtime transformations.
   if(Math.abs(rotations?.[id]||0)>.0001)throw Error('Rotated rail capture '+id);
  }
  ctx.drawImage(source,0,0,c.width,c.height);
  return {id,box,size:[c.width,c.height],natural,sourceType:source.tagName,
    png:c.toDataURL('image/png').split(',')[1]};
 };
 const groups=[];
 for(const {ids,front} of depthGroups){
  if(existing.includes(ids[0]))continue;
  const base=boxes[ids[0]];
  if(!base){omitted.push({id:ids[0],reason:'missing group contact base'});continue;}
  const planes=ids.map(id=>capture(id,'object')).filter(Boolean);
  if(planes.length)groups.push({id:ids[0],kind:'object',base,front,planes});
 }
 const extra=Object.entries(stage.terraceSpans||{}).map(([id,{box,paths,contactPaths,lamp}])=>({id,box,paths:contactPaths||paths,lamp}));
 for(const {id,box,paths,lamp} of [...railPaths,...extra]){
  // Existing stair bands own stairs; the observatory is deliberately a
  // rear sill. Only formerly unsupported native foreground rails are added.
  if(id.startsWith('stair-rail')||id==='observatory-rail')continue;
  const b=box||layoutBases[id],q=boxes[id]||b,el=document.getElementById('layered-'+id);
  if(!el||el.hidden||Number(el.style.zIndex||getComputedStyle(el).zIndex)<=Number(getComputedStyle(document.getElementById('layered-house')).zIndex)){
   omitted.push({id,reason:'not a native physical rail'});continue;
  }
  const {sx,sy,project}=createBoxProjection(b,q,rotations?.[id]||0);
  const planes=[capture(id,'rail'),...(lamp?[capture(lamp,'rail')]:[])].filter(Boolean);
  if(planes.length)groups.push({id,kind:'rail',base:q,width:Math.max(3,6*Math.min(sx,sy)),
   height:Math.max(15,(lamp?94:46)*sy),segments:paths.flatMap(path=>{const p=path.map(project);return p.slice(1).map((v,i)=>[p[i],v])}),planes});
 }
 return {rear,groups,omitted};
}"""

def alpha(row):
    im=Image.open(io.BytesIO(base64.b64decode(row["png"]))).convert("RGBA")
    assert list(im.size)==row["size"],row["id"]
    return im.getchannel("A")

def pack(first,second,source):
    """No approximated opaque rectangle fallback. Keep alpha common to two
    actual quiet poses, and report every changed source as partial evidence.
    These are not certified motion silhouettes."""
    assert first["rear"]==second["rear"]
    next_groups={g["id"]:g for g in second["groups"]}
    assert set(next_groups)=={g["id"] for g in first["groups"]}
    bytes_out=bytearray();groups=[];partial=[];omitted=first["omitted"].copy()
    for g in first["groups"]:
        other=next_groups[g["id"]]
        assert {k:v for k,v in g.items() if k!='planes'}=={k:v for k,v in other.items() if k!='planes'},g["id"]
        by={p["id"]:p for p in other["planes"]};planes=[]
        assert set(by)=={p["id"] for p in g["planes"]}
        for p in g["planes"]:
            q=by[p["id"]]
            assert {k:v for k,v in p.items() if k!='png'}=={k:v for k,v in q.items() if k!='png'},p["id"]
            a,b=alpha(p),alpha(q)
            changed=sum(ImageChops.difference(a,b).histogram()[1:])
            common=ImageChops.darker(a,b)
            raw=common.tobytes()
            if not any(v>=78 for v in raw):
                omitted.append({"id":p["id"],"reason":"no common silhouette above native shadow threshold"});continue
            if changed:partial.append({"id":p["id"],"changedPixels":changed,"totalPixels":len(raw)})
            planes.append({**{k:v for k,v in p.items() if k!='png'},
              "offset":len(bytes_out),"alphaSha256":hashlib.sha256(raw).hexdigest(),"changedPixels":changed})
            bytes_out.extend(raw)
        if planes:groups.append({**g,"planes":planes})
    assert 0<len(bytes_out)<=2_000_000,"bounded alpha memory"
    # Explicit release blockers: the primary missing regions need actual
    # nonempty source evidence, not just a ground-contact classification.
    required={"workstation","desk-chair","lounge-beanbag","potted-plant","media-console","reading-chair","lab-bench","garden-vines","pond-balustrade","study-balustrade"}
    assert required<={g["id"] for g in groups},(required-{g["id"] for g in groups},omitted)
    meta={"version":1,"sourceRevision":source["revision"],"sourceMainSha256":source["main_sha256"],
          "rear":first["rear"],"groups":groups,"partialSources":partial,"omitted":omitted,
          "bytes":len(bytes_out),"sha256":hashlib.sha256(bytes_out).hexdigest(),
          "scope":"common resting silhouettes sampled at two actual native frames; dynamic pose coverage not claimed"}
    return meta,bytes_out

def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("legacy",type=Path);parser.add_argument("frozen",type=Path);parser.add_argument("output",type=Path)
    args=parser.parse_args()
    source=artifact(args.legacy);assert source["revision"]==REFERENCE,source
    server=server_for(args.legacy.resolve())
    err=[]
    try:
      with sync_playwright() as pw:
        b=pw.chromium.launch(channel="chrome")
        p=b.new_page(viewport={"width":1400,"height":862},device_scale_factor=1.5)
        p.on("pageerror",lambda e:err.append(str(e)))
        # Only this authoring tab uses the unbundled module entry. Importing
        # the source module here then accesses the SAME WeakMap provider as
        # the original scene. The actual legacy replay uses its normal bundle.
        p.route("**/"+source["main"],lambda route:route.fulfill(content_type="text/javascript",body="import './main.js';"))
        p.goto(f"http://127.0.0.1:{server.server_port}/?{QUERY}")
        p.wait_for_function(READY,timeout=120000)
        p.wait_for_timeout(1500)
        # Each capture walks the registered sources synchronously after
        # the imports resolve; normal native animations run between captures.
        first=p.evaluate(CAPTURE,{"existing":list(EXISTING),"dynamic":list(DYNAMIC)})
        p.wait_for_timeout(650)
        second=p.evaluate(CAPTURE,{"existing":list(EXISTING),"dynamic":list(DYNAMIC)})
        assert not err,err
        b.close()
    finally:server.shutdown();server.server_close()
    meta,raw=pack(first,second,source)
    shutil.copytree(args.frozen,args.output)
    root=args.output/"test";manifest=json.loads((root/"world.json").read_text())
    assert "depthOcclusion" not in manifest
    manifest["depthOcclusion"]=meta
    (root/"world-depth-alpha.bin").write_bytes(raw)
    (root/"world.json").write_text(json.dumps(manifest,indent=2)+"\n")
    print(json.dumps({k:v for k,v in meta.items() if k!="groups"}|{"groups":[g["id"] for g in meta["groups"]]},indent=2))
if __name__=="__main__":main()
