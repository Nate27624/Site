"""Authoring-only clean table-3 plane, two deterministic active runs + native reduced.
No candidate/runtime files changed; instrument exact original disposable checkout,
verify pristine build, guarded authoring source and independent group compositor.
"""
import argparse,hashlib,json,subprocess,sys,traceback
from pathlib import Path

S="465a3e0416a4e32a55339a77a1b290f27d6ffcc1"
NATIVE_REV="66848c480d9c"
NATIVE_MAIN="0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d"
NATIVE_STYLE="b61b47d066da850aec4980037f155f28c3331781a24f90beed7647223b529969"
C75_ARCHIVE="7b0aa87147a9c9b0e091a80fbd7d3b1610c1cb7b0050e27f8262d7d218024034"
PINS={
 "src/rooms/workshop/workshop.js":"8129c5ca7bff6a0fc8750844b2cd2205aa58efff",
 "src/engine/render/paint-room-visual.js":"4d9ac44540e3cc322e86f9d9115c568c5062f71b",
 "src/engine/render/authored-effect-controller.js":"1c7d1886e4d07e0ba5b237d69ffdca163df4fb61",
 "src/engine/render/room-drawing.js":"3d136e9651b213bf869bd3314bd269cd6bc65b31",
 "src/engine/render/radial-light.js":"208198b090880126eabc3a7875cc0265cf3a9c33",
 "src/engine/render/scene-surfaces.js":"c0daa80b01c46d5193afce95d7c0621f4821b49b",
 "src/engine/render/early-static-source.js":"35cec85c20eeb5fdd19aa2842749e36842c78e80",
 "src/engine/render/static-effect-hit-surface.js":"b94d4df9b81dc8ac7ae19f27db1bd2338d61373d",
}
PATCH=[[" function repaintFrame(target,phase){\n  if(!last)throw Error('Workshop source frame unavailable');"," function repaintFrame(target,phase,pose=last){\n  if(!last||!pose)throw Error('Workshop source frame unavailable');"],["  ctx.setTransform(last.matrix);ctx.lineJoin='round';ctx.lineCap='round';g=ctx;setContext(ctx);\n  try{render(phase,last.time,last.age,true);}","  ctx.setTransform(pose.matrix);ctx.lineJoin='round';ctx.lineCap='round';g=ctx;setContext(ctx);\n  try{render(phase,pose.time,pose.age,true);}"],["  source=lookup('layered-'+id);\n  if(diagnostic)source.workshopSplitCapture=()=>{","  source=lookup('layered-'+id);\n  // Offline authoring reference only; never include in production bundle.\n  if(split&&['server-rack','lab-shelf','lab-displays','lab-scope'].includes(id)){\n   const poseFor=({time,activatedAt,reduced=false})=>{\n    if(!last||!Number.isFinite(time)||time<0||!Number.isFinite(activatedAt)||activatedAt>time||typeof reduced!=='boolean')throw Error('Invalid authored capture pose');\n    return {time,age:time-activatedAt,matrix:last.matrix,reduced};\n   };\n   source.workshopCurrentPose=()=>last?{id,time:last.time,age:last.age,visiblePhase:controller?.phase()??'both'}:null;\n   source.workshopCaptureAt=parameters=>{\n    const pose=poseFor(parameters);\n    const layer=phase=>{const out=document.createElement('canvas');out.width=source.width;out.height=source.height;repaintFrame(out,phase,pose);return out.toDataURL('image/png');};\n    return {id,width:source.width,height:source.height,time:pose.time,age:pose.age,reduced:pose.reduced,visiblePhase:controller?.phase()??'both',\n      body:layer('body'),effect:layer('effect'),both:layer('both')};\n   };\n   source.workshopPaintAt=parameters=>{\n    const pose=poseFor(parameters);\n    // Existing body atlas remains the sole body owner; no duplicate body.\n    if(!controller?.isActive()||controller.phase()!=='effect')throw Error('Expected original offline static owner');\n    repaintFrame(source,'effect',pose);controller.painted();notifyVisualPaint(source);\n    return {id,time:pose.time,age:pose.age,reduced:pose.reduced,visiblePhase:controller.phase()};\n   };\n  }\n  if(diagnostic)source.workshopSplitCapture=()=>{"]]
EARLY_PATCH=[[" pending.set(source,record);\n if(fixed){"," pending.set(source,record);\n // Authoring-only witness: this is the actual registered native body,\n // not the old merged world plate or an independently guessed sprite.\n if(['layered-server-rack','layered-lab-shelf','layered-lab-displays','layered-lab-scope'].includes(source.id)){\n  source.workshopBodyOwnerProof=()=>{\n   if(pending.get(source)!==record||record.fixed||!record.claimed)throw Error('Workshop early body not claimed');\n   const canvas=document.createElement('canvas');canvas.width=record.body.width;canvas.height=record.body.height;\n   const ctx=canvas2D(canvas);ctx.resetTransform();ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over';\n   drawStaticBody(ctx,record.body,0,0,canvas.width,canvas.height);\n   return {id:source.id,claimed:record.claimed,fixed:record.fixed,width:canvas.width,height:canvas.height,body:canvas.toDataURL('image/png')};\n  };\n }\n if(fixed){"]]
sha=lambda b:hashlib.sha256(b).hexdigest()
blob=lambda b:hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()

def build(reference,out):
    assert not out.exists(),out
    subprocess.run([sys.executable,"tools/build_site.py","--output",str(out)],cwd=reference,check=True)

def git(reference,*args):return subprocess.check_output(["git","-C",str(reference),*args],text=True).strip()

def run():
    ap=argparse.ArgumentParser();ap.add_argument("bake",type=Path);ap.add_argument("reference",type=Path);ap.add_argument("frozen",type=Path);ap.add_argument("out",type=Path);args=ap.parse_args()
    bake,reference,frozen,out=[getattr(args,k).resolve() for k in ("bake","reference","frozen","out")]
    assert not out.exists()
    raw=bake.read_bytes();assert blob(raw)=="9da907959aa2b3936bf596255e3182e8d9827b33"
    assert sha(frozen.read_bytes())==C75_ARCHIVE
    assert git(reference,"rev-parse","HEAD")==S and not git(reference,"status","--porcelain","--untracked-files=no")
    for path,h in PINS.items():assert blob((reference/path).read_bytes())==h,path
    # Existing static-body capture source known and independently verified, never re-paste old art.
    assert sha((reference/"assets/layered/workshop-static-effects/body-server-rack.webp").read_bytes())=="7ed8b932c3abd8befdd94ea299cb44c8698afbc44620c5c477d1103ca268eb47"
    assert sha((reference/"assets/layered/static-body-atlas/workshop.webp").read_bytes())=="183883fb20e376605aadf7900e53d9da8c1b548ef500ff24450e2d448287e799"
    out.mkdir(parents=True)
    sys.path.insert(0,str(bake.parent))
    from renderer_acceptance import artifact
    builds=out.parent.parent/"_workshop_authoring_builds";builds.mkdir();pristine=builds/"pristine";author=builds/"author";repeat=builds/"author-repeat"
    build(reference,pristine)
    native=artifact(pristine)
    assert native["revision"]==NATIVE_REV and native["main_sha256"]==NATIVE_MAIN and native["style_sha256"]==NATIVE_STYLE,native
    changes={
      "src/rooms/workshop/workshop.js":(PATCH,"5b9bbe055ccd65414d38f816accdf7ad04a58fcf0a65ac455372ca56cff6b146"),
      "src/engine/render/early-static-source.js":(EARLY_PATCH,"568dd029f3b2c0607bb761966705ac3fd3a488f9ffec127793c71c62c46120ba"),
    }
    originals={}
    try:
        for path,(patches,expected) in changes.items():
            target=reference/path;originals[path]=target.read_bytes();text=originals[path].decode()
            for old,new in patches:
                assert text.count(old)==1,(path,"Authoring anchor not unique")
                text=text.replace(old,new,1)
            changed=text.encode();assert sha(changed)==expected,path;target.write_bytes(changed)
        assert set(git(reference,"diff","--name-only").splitlines())==set(changes)
        build(reference,author);build(reference,repeat)
        inst=artifact(author);assert inst==artifact(repeat),("Non-reproducible instrumented bundle",inst,artifact(repeat))
        assert inst["revision"]!=NATIVE_REV and inst["main_sha256"]!=NATIVE_MAIN and inst["style_sha256"]==NATIVE_STYLE
    finally:
        for path,original in originals.items():(reference/path).write_bytes(original)
    assert not git(reference,"status","--porcelain","--untracked-files=no")
    pins={"source":S,"pristine":native,"instrumented":inst,"instrumentedHookShas":{path:expected for path,(_,expected) in changes.items()},"frozenArchive":C75_ARCHIVE,
          "sourceBlobs":PINS,"diagnosticOnly":True,"releaseGatePass":False}
    (out/"provenance.json").write_text(json.dumps(pins,indent=2)+"\n")
    prefix,marker,_=raw.decode().partition("    def capture(name, css, allow_empty=False):")
    assert marker and 'data["captureMembers"]' in prefix
    replacements=[
      ('assert artifact(root)["revision"] == "66848c480d9c"','assert artifact(root)==AUTHOR_ARTIFACT'),
      ('b = pw.chromium.launch(channel="chrome")','b = pw.chromium.launch(channel="chrome",headless=False)'),
      ('p = b.new_page(viewport={"width": 1400, "height": 862}, device_scale_factor=1.5)',
       'p = b.new_page(viewport={"width": 1400, "height": 862}, device_scale_factor=1.5,reduced_motion=CAPTURE_MODE)'),
    ]
    for old,new in replacements:assert prefix.count(old)==1;prefix=prefix.replace(old,new,1)
    tail=(Path(__file__).parent/"capture-workshop-plane-tail.inc").read_text()
    executable=compile(prefix+tail,str(bake)+"#ordered-workshop-authoring","exec")
    flags=["--effects","--pond","--animals","--cat","--ui","--media","--seats","--printer","--mugs","--mailbox","--journal","--shelves","--desk","--garden-seat","--stools","--clock","--orrery","--exterior","--telescope","--kitchen-actors"]
    failures=[]
    for name,mode in [("active-a","no-preference"),("active-b","no-preference"),("reduced","reduce")]:
        sys.argv=[str(bake),str(author),*flags,"--out",str(out/name)]
        try:exec(executable,{"__name__":"__main__","FROZEN_ARTIFACT":frozen,"AUTHOR_ARTIFACT":inst,"CAPTURE_MODE":mode})
        except Exception as error:
            failures.append({"cohort":name,"error":str(error),"traceback":traceback.format_exc()})
            (out/"cohort-failures.json").write_text(json.dumps(failures,indent=2)+"\n")
    assert not failures,failures
    aa=json.loads((out/"active-a/result.json").read_text());bb=json.loads((out/"active-b/result.json").read_text());rr=json.loads((out/"reduced/result.json").read_text())
    assert all(x["pass"] for x in (aa,bb,rr))
    # Exclude actual source metadata IDs/unused time from canonical image comparison.
    assert aa["canonical"]==bb["canonical"],"Independent fixed-time native authoring capture not reproducible"
    assert aa["staticHashes"]==rr["staticHashes"],"Native still mode static-group owner changed"
    (out/"summary.json").write_text(json.dumps({"diagnosticPass":True,"activeIndependentCanonicalEqual":True,"reducedStaticEqual":True,
     "provenance":pins,"physicalDeviceVerified":False,"performanceTested":False,"releaseGatePass":False},indent=2)+"\n")
if __name__=="__main__":run()
