"""Re-use exact prior hybrid lab bytes and preserve the known RED visual qualification."""
import hashlib,io,json,shutil,stat,sys,zipfile
from pathlib import Path,PurePosixPath
from PIL import Image,ImageChops
sha=lambda b:hashlib.sha256(b).hexdigest()
stage,smoke,texture,out=map(Path,sys.argv[1:5]);assert not out.exists();out.mkdir()
pins={"hybridStage":(stage,"5caab0edf5effb4d35a7cc9d856620de78e495bc0dfe33c44d23c5bddde13a5a",18283348802),"strictVisual":(smoke,"a95de2ca383411f4a84009c805d6203b8f38d6eeaab15b402e392e234e661690",18285120231),"textureDiagnostic":(texture,"28650ded1fbc2b99d44ef883d8d0e556221a406ce94c40770423d7924eeab307",18285460760)}
for _,(path,h,_) in pins.items():assert sha(path.read_bytes())==h,path
with zipfile.ZipFile(stage) as z:
 evidence=json.loads(z.read("stage-evidence.json"))
 assert evidence["source"]=="744dc074c56019bd3b818faa09fbda6094568f6a" and evidence["bundle"]=="583ea24273c0c0355d8dd15c53e31386785ee83788c7ea9f2f173d9e46813121" and len(evidence["files"])==84
 assert len(z.namelist())==len(set(z.namelist()))
 for n,h in evidence["files"].items():
  p=PurePosixPath(n);assert p.as_posix()==n and not p.is_absolute() and ".." not in p.parts and "\\" not in n
  info=z.getinfo("staged/"+n);assert not stat.S_ISLNK(info.external_attr>>16)
  b=z.read(info);assert sha(b)==h;f=out/"staged"/n;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
 (out/"stage-evidence.json").write_text(json.dumps(evidence,indent=2)+"\n")
with zipfile.ZipFile(smoke) as z:
 sr=json.loads(z.read("smoke-result.json"));assert set(sr["rows"])=={"canvas","gl","pixi"}
 assert len(sr["failures"])==2 and all(f["error"]=="pixel parity exceeds 5 RGB" for f in sr["failures"])
 assert sr["rows"]["canvas"]["stats"]==sr["rows"]["gl"]["stats"]==sr["rows"]["pixi"]["stats"]
 assert sr["rows"]["canvas"]["stats"][3]["depth"]["groups"]==["lab-bench"] and sr["rows"]["canvas"]["stats"][4]["pond"]["feeds"]==1
 (out/"strict-visual-red.json").write_text(json.dumps(sr,indent=2)+"\n")
with zipfile.ZipFile(texture) as z:
 tr=json.loads(z.read("_texture/texture-diagnostic.json"));assert not tr["failures"]
 hashes={}
 for pair in ["canvas-gl","canvas-pixi"]:
  masks=[]
  for pose in [0,3,4]:
   key=f"actual-pose-{pose}";r=tr["comparisons"][pair][key];assert r["peak"]==47 and r["above5"]==723 and r["p99"]<=2
   data=z.read(f"_texture/{pair}-{key}-delta.png");d=Image.open(io.BytesIO(data)).convert("RGB");c=d.split();mx=ImageChops.lighter(ImageChops.lighter(c[0],c[1]),c[2]);mask=mx.point(lambda v:255 if v>5 else 0);masks.append(sha(mask.tobytes()));hashes[f"{pair}-{key}-delta.png"]=sha(data)
  assert len(set(masks))==1, "Backend-specific moving discrepancy; HOLD timing"
 for name in ["canvas","gl","pixi"]:
  for pose in [0,3,4]:
   file=f"{name}-actual-pose-{pose}.png";hashes[file]=sha(z.read("_texture/"+file))
 v={"scope":"visual-unqualified matched hybrid slice timing diagnostic only","visualPass":False,"fullRendererGate":False,"releaseGatePass":False,"physicalDeviceVerified":False,"source":"744dc074c56019bd3b818faa09fbda6094568f6a","stageBundle":evidence["bundle"],"prior":{k:{"id":i,"zipSHA256":h} for k,(_,h,i) in pins.items()},"rawScreenshotHashes":hashes,"actualPosePeakRGB":47,"actualPoseAbove5":723,"actualPosePixels":2097741,"actualPoseP99":2,"movingDeltaSupportIdentical":True,"excludedFullSceneInteractions":True,"diagnosticReason":"same actor/controller state, static texture edge/color mismatch only; strict visual remains red"}
 (out/"visual-unqualified.json").write_text(json.dumps(v,indent=2)+"\n")
print("Exact 84 old hybrid stage bytes and prior RED visual evidence verified. No new runtime bytes.")
