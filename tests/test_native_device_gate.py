"""Synthetic protocol assertions, not physical performance evidence."""
from copy import deepcopy
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from native_device_gate import MODE, PINNED_RUNTIME, PINNED_CSS, artifact_matches, assess

dimensions=[1536,791,2.5]
s=dict(dimensions=dimensions,backend="native",mode=MODE,native=True,active=False,failure=None,
       graphPrepares=0,owners=52,regions=5,regionFailures=0,activeRegions=5,atlasViews=39,
       kitchen=35,lost=False,hidden=False,pointer=True,sceneMs=1000,kitchenMs=800,
       worstMs=80,responseMs=30)
phase=dict(s,seconds=15,callbackP95=16.8,worstMs=33,sent=900,trusted=800,travelFraction=.26)
trace=dict(presentation=dict(fps=59.8,frames=897,p95_ms=17,worst_ms=33),input_next_presentation_proxy=dict(p95_ms=20))
revision="66848c480d9c"
info=dict(revision=revision,main_sha256=PINNED_RUNTIME[revision],style_sha256=PINNED_CSS)
sig=dict(chrome="test",devices=[dict(vendorId=1,deviceId=2)],featureStatus={"compositing":"test"})
report=dict(artifact=info,expectedRevision=revision,headless=True,physicalDeviceVerified=False,
    sessions=[dict(trial=i,signature=deepcopy(sig)) for i in range(4)],
    rounds=4,seconds=15,dimensions=dimensions,rows=[
    dict(trial=i,cache=c,startup=deepcopy(s),errors=[],phases=dict(idle=deepcopy(phase),move=deepcopy(phase)),
         trace=dict(idle=deepcopy(trace),move=deepcopy(trace))) for i in range(4) for c in ("cold","warm")])
assert assess(report)==[]
for rev, js in PINNED_RUNTIME.items():
    assert artifact_matches(dict(revision=rev,main_sha256=js,style_sha256=PINNED_CSS),rev)
for key in ("revision","main_sha256","style_sha256"):
    r=deepcopy(report);r["artifact"][key]="wrong";assert "wrong artifact" in assess(r)
r=deepcopy(report);r["expectedRevision"]="54121962511c";assert "wrong artifact" in assess(r)
r=deepcopy(report);r["physicalDeviceVerified"]=True;assert "invalid provenance" in assess(r)
r=deepcopy(report);r["sessions"].pop();assert "missing or inconsistent browser sessions" in assess(r)
r=deepcopy(report);r["sessions"][1]["signature"]["devices"][0]["deviceId"]=3;assert "missing or inconsistent browser sessions" in assess(r)
r=deepcopy(report);r["sessions"][2]["signature"]["chrome"]="changed";assert "missing or inconsistent browser sessions" in assess(r)
r=deepcopy(report);r["rows"][0]["errors"]=["net::ERR_FAILED"];assert assess(r)
for key,value in [("native",False),("active",True),("atlasViews",38),("graphPrepares",1),
                  ("pointer",False),("worstMs",101),("sceneMs",None)]:
    r=deepcopy(report);r["rows"][0]["startup"][key]=value
    assert assess(r),(key,value)
for key,value in [("trusted",1),("callbackP95",float("nan")),("worstMs",51),("hidden",True)]:
    r=deepcopy(report);r["rows"][0]["phases"]["move"][key]=value;assert assess(r)
r=deepcopy(report);r["rows"][0]["trace"]["move"]["presentation"]["fps"]=22;assert assess(r)
r=deepcopy(report);r["rows"].pop();assert assess(r)
r=deepcopy(report);r["dimensions"]=[709,775,2]
for row in r["rows"]:
    for v in [row["startup"],*row["phases"].values()]:
        v.update(dimensions=r["dimensions"],activeRegions=0,atlasViews=0)
assert assess(r)==[]
print("Native readiness and pacing gate rejects incomplete, stalled and non-native samples.")
