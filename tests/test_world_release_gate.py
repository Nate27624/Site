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
from world_tab_profiles import PROFILES, PHASE_KEYS, expected_workload, workload_errors, lifecycle_errors, resume_latency

metrics = {"duration_ms":5000,"fps":60,"p95_ms":16.7,"p99_ms":16.7,"worst_ms":17,"phase_edge_worst_ms":17}
sample = {"qualificationProfile":"short","structuralPass":True,"physicalDeviceVerified":False,"presentedGatePass":True,"rows":{
    kind:{phase:{"presentation":metrics} for phase in ("idle","move")} for kind in ("single","cold","warm")},"failures":[]}
def phase_raw(duration):
    count=duration*60//1000
    timing={"targetDurationMs":duration,"elapsedMs":duration}
    return {"idle":timing.copy(),"moving":{**timing,"scheduled":count,"sent":count-1,"skipped":1,"trustedMoves":count-10}}
raw = {"qualificationProfile":"short","passes":True,"headless":False,"physicalDeviceVerified":False,
       **{key:phase_raw(5000) for key in PHASE_KEYS.values()}}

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

# The explicit workflow profile, not the raw schedule, selects phase durations.
assert expected_workload("short","warm")==300
assert expected_workload("long-warm","single")==300
assert expected_workload("long-warm","warm")==3600
def tab(foreground=False, frames=10):
    return {"hidden":not foreground,"parked":not foreground,"ready":foreground,
            "canvases":1,"frames":frames,"clock":1,"backing":100 if foreground else 1}
def snapshot(active_frames):
    return [tab(True,active_frames)]+[tab() for _ in range(9)]
long_raw=deepcopy(raw)
long_raw["qualificationProfile"]="long-warm"
long_raw["loadedPacing"]=phase_raw(60000)
long_raw.update(loaded=snapshot(10), after=snapshot(200))
long_raw["parkedDwell"]={"targetDurationMs":120000,"elapsedMs":120001,"before":snapshot(10),
                         "middle":snapshot(20),"after":snapshot(100)}
long_raw["rapidSwitches"]=[]
origin=0
for target in PROFILES["long-warm"]["switchTargets"]:
    long_raw["rapidSwitches"].append({"from":origin,"to":target,"observedReadyMs":75,"observedAllParkedMs":90,
                                      "before":tab(),"resumed":tab(True,11),"visibilityVerified":True})
    origin=target
long_raw["rapidSwitchFinal"]=snapshot(220)
long_sample=deepcopy(sample)
long_sample["qualificationProfile"]="long-warm"
for phase in ("idle","move"):
    long_sample["rows"]["warm"][phase]["presentation"]={**metrics,"duration_ms":60000}
assert not workload_errors(long_raw,long_sample["rows"],"long-warm")
assert not lifecycle_errors(long_raw,"long-warm")
assert resume_latency(long_raw,"long-warm")["samples"]==18
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    for label in ("original-1","original-2","merged-1","merged-2"):
        write(root,label,long_sample,long_raw)
    assert qualify(root,"merged","original",profile="long-warm")["releaseGatePass"]
    assert not qualify(root,"merged","original")["releaseGatePass"]
    for path,value in (   # Candidate must not qualify on shortened, self-declared measurements.
        (("loadedPacing","moving","scheduled"),300),
        (("loadedPacing","idle","elapsedMs"),5000),
        (("parkedDwell","elapsedMs"),119999),
        (("parkedDwell","middle",1,"frames"),11),
        (("rapidSwitches",0,"resumed","frames"),10),
        (("rapidSwitches",0,"observedReadyMs"),300),
        (("rapidSwitchFinal",1,"hidden"),False),
    ):
        changed=deepcopy(long_raw)
        target=changed
        for component in path[:-1]:target=target[component]
        target[path[-1]]=value
        write(root,"merged-1",long_sample,changed)
        assert not qualify(root,"merged","original",profile="long-warm")["releaseGatePass"],path
    changed=deepcopy(long_raw)
    changed["rapidSwitches"][0].update(observedReadyMs=300,observedAllParkedMs=310)
    write(root,"merged-1",long_sample,changed)
    assert "return-to-ready proxy p95" in str(qualify(root,"merged","original",profile="long-warm")["failures"])
    write(root,"merged-1",long_sample,long_raw)
    changed=deepcopy(long_sample)
    changed["rows"]["warm"]["move"]["presentation"]["duration_ms"]=5000
    write(root,"merged-2",changed,long_raw)
    assert not qualify(root,"merged","original",profile="long-warm")["releaseGatePass"]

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

# Actual single-trial long CLI must consume matching 60s warm marks and rates.
with tempfile.TemporaryDirectory() as tmp:
    root=Path(tmp)
    d=deepcopy(long_raw);d["host"]="synthetic"
    for kind,key in PHASE_KEYS.items():
        duration=PROFILES["long-warm"]["phaseMs"][kind]
        trace=[]
        for phase,start in (("idle",0),("move",duration*1000)):
            trace.extend([mark(phase+"-start",start),mark(phase+"-stop",start+duration*1000)])
            for j in range(expected_workload("long-warm",kind)):
                t=start+j*16666
                trace.append({"name":"AnimationFrame::Presentation","ts":t,"pid":7,"tid":8})
                if phase=="move":
                    trace.append({"name":"EventDispatch","ts":t+1000,"pid":7,"tid":8,"args":{"data":{"type":"pointermove"}}})
        path=root/(key+".json")
        path.write_text(json.dumps({"traceEvents":trace}))
        d[key]["trace"]=str(path)
    input_path=root/"ten-tabs.json";out=root/"presentation.json"
    input_path.write_text(json.dumps(d))
    command=[sys.executable,str(ROOT/"tools/world_presented_gate.py"),str(input_path),str(out),"--profile","long-warm"]
    proc=subprocess.run(command,capture_output=True)
    assert proc.returncode==0,proc.stderr.decode()
    report=json.loads(out.read_text())
    assert report["presentedGatePass"] and report["rows"]["warm"]["move"]["presentation"]["frames"]==3600
    assert report["returnLatencyProxy"]["samples"]==18
    proc=subprocess.run(command[:-2],capture_output=True)
    assert proc.returncode!=0 and not json.loads(out.read_text())["presentedGatePass"]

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
