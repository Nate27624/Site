"""Matched hybrid slice experiment gate, not full-renderer or production qualification."""
import json,math,statistics as st,sys
from pathlib import Path
root=Path(sys.argv[1]);out={"scope":"original-art matched hybrid slice only","physicalDeviceVerified":False,"fullRendererGate":False,"runs":{},"failures":[]}
fails=out["failures"]
def p(x,q):
 assert x and all(math.isfinite(v) for v in x);return sorted(x)[math.ceil(q*len(x))-1]
def require(cond,msg):
 if not cond:fails.append(msg)
for label in ["canvas-1","gl-1","pixi-1","pixi-2","gl-2","canvas-2"]:
 try:
  raw=json.loads((root/label/"ten-tabs.json").read_text());gate=json.loads((root/label/"presentation.json").read_text())
  require(raw["passes"] and raw["host"]=="win32" and not raw["headless"],label+" native structural")
  warm=raw["loadedPacing"];m=warm["moving"]["hybrid"];idle=warm["idle"]["hybrid"]
  rows=m["rows"];assert len(rows)>1200
  kind=label.split("-")[0];gpu=m["renderer"]
  if kind!="canvas":
   require(not any(x in gpu.lower() for x in ["swiftshader","software","llvmpipe","basic render","webKit webgl".lower()]),label+" no verified hardware backend "+gpu)
   require(sum(x["uploadCalls"] for x in rows)>0,label+" missing upload API observations")
   require(gate["presentedGatePass"],label+" strict presentation/return")
  for phase in [m,idle]:require(phase["hiddenFrames"]==0,label+" hidden RAF")
  sw=raw["rapidSwitches"];assert len(sw)==18
  long=[x for x in sw if x["to"]!=0];assert len(long)==9
  draws=[x["hybrid"]["row"]["drawCompletedMs"]-x["hybrid"]["row"]["visibilityMs"] for x in long]
  require(all(len(x["hybrid"]["afterFrames"])>=2 for x in long),label+" incomplete subsequent return frames")
  nextg=[y["gap"] for x in long for y in x["hybrid"]["afterFrames"][1:] if y["gap"]>0]
  cpu=[x["work"] for x in rows];raster=[x["raster"] for x in rows];upload=[x["uploadApiMs"] for x in rows]
  out["runs"][label]={"backend":m["name"],"gpu":gpu,"workP95":p(cpu,.95),"workP99":p(cpu,.99),"rasterP95":p(raster,.95),"submitP95":p([x["submit"] for x in rows],.95),"uploadApiP95":p(upload,.95),"uploadPixelsP95":p([x["uploadPixels"] for x in rows],.95),"tilePixelsP95":p([x["tilePixels"] for x in rows],.95),"textureMemoryProxy":m["backendMemory"],"coldStartupMs":raw["loaded"][0]["hybrid"]["firstReadyMs"],"returnDrawMedian":st.median(draws),"returnHostP95":p([x["observedReadyMs"] for x in sw],.95),"returnSubsequentGapP95":p(nextg,.95) if nextg else None,"warmPresentation":gate["rows"]["warm"]}
 except Exception as e:fails.append(label+" invalid evidence "+str(e))
if len(out["runs"])==6:
 base=[out["runs"]["canvas-"+str(i)] for i in [1,2]]
 for kind in ["gl","pixi"]:
  for i in (1,2):
   label=kind+"-"+str(i);r=out["runs"][label]
   for k,target in [("workP95",7.5),("workP99",10)]:
    require(r[k]<=min(target,.8*st.mean(b[k] for b in base)),label+" not meaningful "+k)
   for k in ["coldStartupMs","returnDrawMedian","returnHostP95"]:
    require(r[k]<=1.1*max(b[k] for b in base),label+" "+k+" regression")
   for phase in ["idle","move"]:
    for k,target in [("p95_ms",17.2),("p99_ms",20),("worst_ms",33.7)]:
     require(r["warmPresentation"][phase]["presentation"][k]<=target,label+" phase "+phase+" "+k)
   require(r["returnSubsequentGapP95"] is not None and r["returnSubsequentGapP95"]<=max(b["returnSubsequentGapP95"] for b in base),label+" return gap regression")
try:require(not json.loads((root/"smoke-result.json").read_text())["failures"],"visual parity failed")
except Exception: fails.append("visual parity missing")
out["experimentGatePass"]=not fails and len(out["runs"])==6;out["releaseGatePass"]=False
(root/"hybrid-gate.json").write_text(json.dumps(out,indent=2)+"\n");print(json.dumps({"pass":out["experimentGatePass"],"failures":fails},indent=2));sys.exit(not out["experimentGatePass"])
