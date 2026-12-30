"""Strict paired ABBA summary for two opt-in damage diagnostics, not release."""
import argparse,json,math,statistics,sys
from pathlib import Path
from world_require_presented import qualify
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("root",type=Path);p.add_argument("out",type=Path)
p.add_argument("--workload",choices=("standard","native-depth-probe-sweep"),required=True)
a=p.parse_args()
labels=["off-1","both-1","both-2","off-2"]
result=qualify(a.root,"both","off",2,"long-warm")
result.update(workload=a.workload,labels=labels,physicalDeviceVerified=False,raw={},metrics={})
failures=result["failures"];raws=[];gates=[]
try:
 for label in labels:
    raw=json.loads((a.root/label/"ten-tabs.json").read_text());gate=json.loads((a.root/label/"presentation.json").read_text())
    raws.append(raw);gates.append(gate)
    assert raw["qualificationProfile"]=="long-warm" and raw["workloadKind"]==a.workload
    assert raw["viewport"]==[709,775,2]
    both=label.startswith("both")
    assert raw["damageFlags"]=={"retention":both,"printer":both}
    assert raw["exactStageHashes"]["world.js"]=="051533735bbabdec47f9b6f7ed658a4d2acce805bd219264563a27912d6bbf93"
    assert raw["exactStageHashes"]["world-depth-alpha.bin"]=="86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25"
    first=raw["firstReadyObservation"]
    assert math.isfinite(first["observedMs"]) and first["observedMs"]>=0
    assert first["state"]["ready"] and not first["state"]["hidden"] and first["state"]["frames"]>3
    row={"firstReadyObservationMs":first["observedMs"],"strictPass":gate["presentedGatePass"],"failures":gate["failures"],"phases":{}}
    result["raw"][label]=row
    for kind,key in (("single","single"),("cold","coldPacing"),("warm","loadedPacing")):
      row["phases"][kind]={}
      for mode,phase in (("idle","idle"),("moving","move")):
        c=raw[key][mode]["damageEvidence"]
        for k in ("frames","maskedFrames","rollingMaskedFrames","retainedFrames","retainedMaskedFrames","avatarRetained","compositeBuilds","compositeReuseDraws"):
          assert type(c[k]) is int and c[k]>=0,(label,kind,mode,k,c[k])
        assert 0<=c["retainedMaskedFrames"]<=c["retainedFrames"]<=c["frames"]
        assert c["retainedMaskedFrames"]<=c["maskedFrames"]<=c["frames"]
        assert c["avatarRetained"]==c["retainedFrames"]
        if not both:assert c["retainedFrames"]==0
        if both and a.workload=="native-depth-probe-sweep" and mode=="idle" and c["retainedMaskedFrames"]<=0:
          failures.append(f"{label}/{kind}: no actual compact masked retention")
        row["phases"][kind][phase]=c
 assert len(raws)==4
 def signature(r):
  m=r["browserMetadata"];return (r["host"],m["hostArchitecture"],m["hostOSRelease"],m["hostTotalRAMBytes"],(m.get("version") or {}).get("value",{}).get("product"),(m.get("gpu") or {}).get("value",{}).get("devices"))
 assert all(signature(r)==signature(raws[0]) and r["exactStageHashes"]==raws[0]["exactStageHashes"] for r in raws)
 if a.workload=="native-depth-probe-sweep":
  assert all(r["depthProbeWorkload"]==raws[0]["depthProbeWorkload"] for r in raws)
 for kind in ("single","cold","warm"):
  result["metrics"][kind]={}
  for phase in ("idle","move"):
   vals=[g["rows"][kind][phase] for g in gates]
   entry={}
   for k in ("fps","p95_ms","p99_ms","worst_ms","phase_edge_worst_ms"):
    seq=[v["presentation"][k] for v in vals]
    off=statistics.mean([seq[0],seq[3]]);both=statistics.mean([seq[1],seq[2]])
    entry[k]={"offMean":off,"bothMean":both,"delta":both-off,"abba":seq}
   for k in ("main_busy_ms","main_busy_fraction","function_commit_union_ms"):
    seq=[v.get(k) for v in vals]
    if all(isinstance(v,(int,float)) and math.isfinite(v) for v in seq):
     off=statistics.mean([seq[0],seq[3]]);both=statistics.mean([seq[1],seq[2]])
     entry[k]={"offMean":off,"bothMean":both,"delta":both-off,"abba":seq}
   result["metrics"][kind][phase]=entry
   if entry["fps"]["bothMean"]<.95*entry["fps"]["offMean"]:failures.append(f"{kind}/{phase}: both regressed >5% FPS")
   if entry["p95_ms"]["delta"]>2:failures.append(f"{kind}/{phase}: both regressed >2ms p95")
 seq=[result["raw"][l]["firstReadyObservationMs"] for l in labels]
 off=statistics.mean([seq[0],seq[3]]);both=statistics.mean([seq[1],seq[2]])
 result["firstReadyProxy"]={"abba":seq,"offMean":off,"bothMean":both,"delta":both-off}
 if both-off>max(100,.2*off):failures.append("Observed first-ready regressed >100ms and >20%")
except (OSError,ValueError,KeyError,TypeError,AssertionError) as ex:
 failures.append("Incomplete or mismatched paired evidence: "+repr(ex))
result["releaseGatePass"]=not failures and len(raws)==4
a.out.write_text(json.dumps(result,indent=2)+"\n")
print(json.dumps({k:v for k,v in result.items() if k!="raw"},indent=2))
sys.exit(0 if result["releaseGatePass"] else 1)
