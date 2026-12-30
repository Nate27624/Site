"""CI integration check: strict failure cannot be averaged away."""
import json
import subprocess
import sys
import tempfile
from copy import deepcopy
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT/"tools"))
from world_require_presented import qualify
from renderer_acceptance_metrics import frame_metrics, parse_trace
from world_public_comparison_summary import assess

metrics = {"fps":60,"p95_ms":16.7,"p99_ms":16.7,"worst_ms":17,"phase_edge_worst_ms":17}
sample = {"structuralPass":True,"physicalDeviceVerified":False,"presentedGatePass":True,"rows":{
    kind:{phase:{"presentation":metrics} for phase in ("idle","move")} for kind in ("single","cold","warm")},"failures":[]}
raw = {"passes":True,"headless":False,"physicalDeviceVerified":False,**{key:{"moving":{"scheduled":300,"sent":299,"trustedMoves":290}}
        for key in ("single","coldPacing","loadedPacing")}}

def write(root, label, result=sample, workload=raw):
    p = root/label
    p.mkdir(exist_ok=True)
    (p/"presentation.json").write_text(json.dumps(result))
    (p/"ten-tabs.json").write_text(json.dumps(workload))

with tempfile.TemporaryDirectory() as tmp:
    root = Path(tmp)
    for label in ("original-1","original-2","merged-1","merged-2"):
        write(root,label)
    # Baseline may fail absolute latency, but complete evidence still compares.
    tail = deepcopy(sample)
    tail["presentedGatePass"]=False
    tail["failures"]=["warm/move: p99 > 33.4"]
    write(root,"original-1",tail)
    assert qualify(root,"merged","original")["releaseGatePass"]
    # Candidate with unchanged FPS but failed strict tail gate must fail CI.
    write(root,"merged-1",tail)
    out = root/"release-gate.json"
    proc = subprocess.run([sys.executable,str(ROOT/"tools/world_require_presented.py"),str(root),str(out),"--baseline","original"],capture_output=True)
    assert proc.returncode == 1 and out.exists()
    report=json.loads(out.read_text())
    assert not report["releaseGatePass"] and "strict presentation gate failed" in str(report["failures"])
    write(root,"merged-1")
    starved = deepcopy(raw)
    starved["loadedPacing"]["moving"]["trustedMoves"]=20
    write(root,"merged-2",workload=starved)
    assert not qualify(root,"merged","original")["releaseGatePass"]
    # All groups individually cover >=80%, but workload discrepancy rejects comparison.
    starved["loadedPacing"]["moving"]["trustedMoves"]=245
    write(root,"merged-2",workload=starved)
    assert "10 percentage points" in str(qualify(root,"merged","original")["failures"])
    write(root,"merged-2")
    (root/"merged-2"/"presentation.json").unlink()
    assert not qualify(root,"merged","original")["releaseGatePass"]
    # Candidate-only viewport cohort, independent of baseline.
    write(root,"merged-2")
    assert qualify(root,"merged")["releaseGatePass"]
    write(root,"merged-2",tail)
    assert not qualify(root,"merged")["releaseGatePass"]

# A freeze at an edge can hide from interior frame-gap statistics.
r = frame_metrics([200_000+i*16666 for i in range(45)],0,1_000_000)
assert r["worst_ms"] < 20 and r["phase_edge_worst_ms"] >= 200
r = frame_metrics([],0,1_000_000)
assert r["phase_edge_worst_ms"] == 1000
# Reject duplicate or foreign-origin marks instead of silently merging phases.
def mark(name, ts, pid=7):
    return {"name":"realm-accept-"+name,"ts":ts,"pid":pid,"tid":8,"ph":"I"}
origin=[mark("idle-start",0),mark("idle-stop",1_000_000),mark("move-start",1_000_000),mark("move-stop",2_000_000)]
for invalid in (origin+[mark("move-start",1_000_010)], origin[:-1]+[mark("move-stop",2_000_000,9)]):
    try:
        parse_trace(invalid,("idle","move"))
    except ValueError as exc:
        assert "mark" in str(exc)
    else:
        raise AssertionError("ambiguous origin accepted")
# Same PID, wrong explicit layer ID is not evidence about the world.
events=origin+[{"name":"DrawFrame","ts":1_100_000,"pid":7,"tid":8,"args":{"layerTreeId":1}},
    {"name":"AnimationFrame::Presentation","ts":1_110_000,"pid":7,"tid":8,"args":{"layerTreeId":99}}]
try:
    parse_trace(events,("idle","move"))
except ValueError as exc:
    assert "presentation events" in str(exc)
else:
    raise AssertionError("foreign explicit tree accepted")
events.append({"name":"AnimationFrame::Presentation","ts":1_120_000,"pid":7,"tid":8,"args":{"layerTreeId":1}})
r=parse_trace(events,("idle","move"))["move"]
assert r["presentation"]["frames"] == 1
assert r["presentation_attribution"]["excluded_events"] == 1
assert r["presentation_attribution"]["attribution"] == "matching-explicit-layer-tree"
events=origin+[{"name":"AnimationFrame::Presentation","ts":1_110_000,"pid":7,"tid":8}]
assert parse_trace(events,("idle","move"))["move"]["presentation_attribution"]["attribution"]=="renderer-process-only"
# Exercise the actual single-trial CLI: 60-ish target FPS with an
# interior freeze must write a failed report rather than silently succeed.
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    d=deepcopy(raw);d["host"]="synthetic"
    for key in ("single","coldPacing","loadedPacing"):
        trace=[]
        for phase,start in (("idle",0),("move",5_000_000)):
            trace.extend([mark(phase+"-start",start),mark(phase+"-stop",start+5_000_000)])
            for j in range(300):
                t=start+j*16666
                if key=="loadedPacing" and phase=="move" and 130<=j<137:
                    # Preserve 300 distinct ticks but cluster seven after a freeze.
                    t=start+137*16666-(137-j)*100
                trace.append({"name":"AnimationFrame::Presentation","ts":t,"pid":7,"tid":8})
                if phase=="move":
                    trace.append({"name":"EventDispatch","ts":t+1000,"pid":7,"tid":8,"args":{"data":{"type":"pointermove"}}})
        path=root/(key+".json")
        path.write_text(json.dumps({"traceEvents":trace}))
        d[key]["trace"]=str(path)
    input_path=root/"ten-tabs.json";out=root/"presentation.json"
    input_path.write_text(json.dumps(d))
    result=subprocess.run([sys.executable,str(ROOT/"tools/world_presented_gate.py"),str(input_path),str(out)],capture_output=True)
    assert out.exists(), result.stderr.decode()
    report=json.loads(out.read_text())
    assert result.returncode != 0 and not report["presentedGatePass"]
    assert report["rows"]["warm"]["move"]["presentation"]["fps"]==60
    assert any("worst_ms" in f for f in report["failures"])

# Public-route comparison: diagnostic fallback must not turn into
# a green release report, even with identical nominal pacing.
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    event_trace=origin[:]
    for t in (0,1_000_000):
        for j in range(60):
            event_trace.append({"name":"AnimationFrame::Presentation","ts":t+j*16666,"pid":7,"tid":8})
            event_trace.append({"name":"RunTask","ts":t+j*16666,"pid":7,"tid":8,"ph":"X","dur":1000})
    for kind,mode in (("test","active"),("static","native-static"),("world","direct-world")):
        for n in (1,2):
            p=root/f"{kind}-{n}"
            p.mkdir()
            state={"mode":mode,"legacyStage":kind!="world","visibleCanvas":1 if kind=="world" else 170,"visibleImages":0,"observedFromNavigateMs":400}
            data={"passes":True,"physicalDeviceVerified":False,"kind":kind,"startup":state,"final":state.copy(),
                  "motion":{"scheduled":300,"sent":299,"received":290}}
            (p/"route.json").write_text(json.dumps(data))
            (p/"route-trace.json").write_text(json.dumps({"traceEvents":event_trace}))
    assert assess(root)["comparisonGatePass"]
    p=root/"test-1"/"route.json"
    d=json.loads(p.read_text());d["final"]["mode"]="native-fallback";p.write_text(json.dumps(d))
    report=assess(root)
    assert not report["comparisonGatePass"] and "native-fallback" in str(report["failures"])
    p=root/"world-1"/"route.json"
    d=json.loads(p.read_text());d["final"]["legacyStage"]=True;p.write_text(json.dumps(d))
    assert "no legacy stage" in str(assess(root)["failures"])
# Every inherited comparison workflow that collects failure output must contain
# an ungarded strict candidate gate and always upload raw diagnostics.
for workflow in (ROOT/".github/workflows").glob("world*.yml"):
    s=workflow.read_text()
    if "world_presented_gate.py" not in s or "gate.log" not in s:
        continue
    assert "world_require_presented.py" in s, workflow
    gate=[line for line in s.splitlines() if "world_require_presented.py" in line]
    assert len(gate)==1 and "|| true" not in gate[0], workflow
    upload=s.split("world_require_presented.py",1)[1]
    assert "actions/upload-artifact" in upload and "if: always()" in upload, workflow
print("Strict candidate, workload coverage, trace edges, and workflow persistence checks passed.")
