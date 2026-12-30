"""Diagnostic-only timing of visually unqualified matched slice. No release result."""
import json,math,statistics as st,sys
from pathlib import Path
root=Path(sys.argv[1]);v=json.loads((root/"visual-unqualified.json").read_text());assert v["visualPass"] is False and v["releaseGatePass"] is False
out={"scope":"visual-unqualified matched hybrid slice, not full renderer","visualPass":False,"fullRendererGate":False,"releaseGatePass":False,"physicalDeviceVerified":False,"runs":{},"incomplete":[],"timingFindings":{}}
def p(x,q):
 assert x and all(math.isfinite(v) for v in x);return sorted(x)[math.ceil(q*len(x))-1]
for label in ["canvas-1","gl-1","pixi-1","pixi-2","gl-2","canvas-2"]:
 try:
  raw=json.loads((root/label/"ten-tabs.json").read_text());gate=json.loads((root/label/"presentation.json").read_text())
  assert raw["passes"] and raw["host"]=="win32" and not raw["headless"]
  warm=raw["loadedPacing"];m=warm["moving"]["hybrid"];idle=warm["idle"]["hybrid"];rows=m["rows"];assert len(rows)>1200
  kind=label.split("-")[0];renderer=m["renderer"]
  hardwareCandidate=kind=="canvas" or not any(x in renderer.lower() for x in ["swiftshader","software","llvmpipe","basic render","webkit webgl","warp"])
  if kind!="canvas":assert sum(x["uploadCalls"] for x in rows)>0
  assert all(phase["hiddenFrames"]==0 for phase in [m,idle])
  sw=raw["rapidSwitches"];assert len(sw)==18
  long=[x for x in sw if x["to"]!=0];assert len(long)==9
  draws=[x["hybrid"]["row"]["drawCompletedMs"]-x["hybrid"]["row"]["visibilityMs"] for x in long]
  gaps=[y["gap"] for x in long for y in x["hybrid"]["afterFrames"][1:] if y["gap"]>0]
  assert all(len(x["hybrid"]["afterFrames"])>=2 for x in long)
  out["runs"][label]={"backend":m["name"],"renderer":renderer,"hardwareCandidate":hardwareCandidate,"strictPresentationPass":gate["presentedGatePass"],"coldStartupMs":raw["loaded"][0]["hybrid"]["firstReadyMs"],"workP95":p([x["work"] for x in rows],.95),"workP99":p([x["work"] for x in rows],.99),"rasterP95":p([x["raster"] for x in rows],.95),"submitP95":p([x["submit"] for x in rows],.95),"uploadApiP95":p([x["uploadApiMs"] for x in rows],.95),"uploadPixelsP95":p([x["uploadPixels"] for x in rows],.95),"tilePixelsP95":p([x["tilePixels"] for x in rows],.95),"textureMemoryProxy":m["backendMemory"],"returnDrawMedian":st.median(draws),"returnHostP95":p([x["observedReadyMs"] for x in sw],.95),"returnSubsequentGapP95":p(gaps,.95),"warmPresentation":gate["rows"]["warm"],"strictFailures":gate["failures"],"workloadCoverage":m["rows"][-1]["frame"]-m["rows"][0]["frame"]+1}
 except Exception as e:out["incomplete"].append(label+" "+str(e))
try:
 e=json.loads((root/"full-e236"/"presentation.json").read_text());out["fullE236Context"]={"notMatchedSlice":True,"warm":e["rows"]["warm"],"strictPresentationPass":e["presentedGatePass"]}
except Exception as e:out["fullE236Context"]={"notMatchedSlice":True,"incomplete":str(e)}
if len(out["runs"])==6:
 b=[out["runs"]["canvas-"+str(i)] for i in [1,2]]
 for kind in ["gl","pixi"]:
  f=[];comparison=[]
  for i in [1,2]:
   q=out["runs"][kind+"-"+str(i)]
   if not q["hardwareCandidate"]:f.append(f"{kind}-{i} software or unidentified hardware backend")
   if not q["strictPresentationPass"]:f.append(f"{kind}-{i} absolute timing gate")
   for k,target in [("workP95",7.5),("workP99",10)]:
    ratio=q[k]/st.mean(x[k] for x in b);comparison.append({"trial":i,"metric":k,"ratio":ratio})
    if q[k]>min(target,.8*st.mean(x[k] for x in b)):f.append(f"{kind}-{i} no material {k} win")
   for k in ["coldStartupMs","returnDrawMedian","returnHostP95","returnSubsequentGapP95"]:
    if q[k]>1.1*max(x[k] for x in b):f.append(f"{kind}-{i} {k} regression")
   for phase in ["idle","move"]:
    for k,target in [("p95_ms",17.2),("p99_ms",20),("worst_ms",33.7)]:
     if q["warmPresentation"][phase]["presentation"][k]>target:f.append(f"{kind}-{i} {phase} {k}")
  out["timingFindings"][kind]={"timingOnlyGatePass":not f,"failures":f,"relative":comparison}
out["evidenceComplete"]=not out["incomplete"] and len(out["runs"])==6
(root/"timing-diagnostic-summary.json").write_text(json.dumps(out,indent=2)+"\n")
print(json.dumps({"visualPass":False,"releaseGatePass":False,"evidenceComplete":out["evidenceComplete"],"findings":out["timingFindings"],"incomplete":out["incomplete"]},indent=2))
# Workflow red if data incomplete or neither GPU timed arm qualifies. Never a release pass.
sys.exit(not(out["evidenceComplete"] and any(x["timingOnlyGatePass"] for x in out["timingFindings"].values())))
