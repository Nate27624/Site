"""Compare frozen published routes and candidate without accepting mode fallback."""
import json
import statistics
import sys
from pathlib import Path
from renderer_acceptance_metrics import parse_trace

EXPECTED_MODES={"test":"active","static":"native-static","world":"direct-world"}


def assess(root):
    rows,failures={},[]
    for kind,mode in EXPECTED_MODES.items():
        for trial in (1,2):
            label=f"{kind}-{trial}"
            file=root/label/"route.json"
            try:
                d=json.loads(file.read_text())
                if d["passes"] is not True or d["physicalDeviceVerified"] is not False or d["kind"]!=kind:
                    raise ValueError("route execution incomplete or wrong cohort")
                phases=parse_trace(json.loads(file.with_name("route-trace.json").read_text())["traceEvents"],("idle","move"))
                row={"kind":kind,"startup":d["startup"],"final":d["final"],"motion":d["motion"],
                     **{k:{"presentation":v["presentation"],"mainBusyMs":v["main_busy_ms"]} for k,v in phases.items()}}
                rows[label]=row
                for phase in ("startup","final"):
                    state=d[phase]
                    if state["mode"]!=mode:
                        failures.append(f"{label}/{phase}: {state['mode']} is not requested {mode}; diagnostic only")
                    if kind=="world" and (state.get("legacyStage") is not False or state["visibleCanvas"]!=1):
                        failures.append(f"{label}/{phase}: direct renderer must own one visible canvas and no legacy stage")
                m=d["motion"]
                if (m.get("scheduled")!=300 or not isinstance(m.get("sent"),int) or not isinstance(m.get("received"),int)
                        or not 240<=m["received"]<=m["sent"]<=300):
                    failures.append(f"{label}: insufficient fixed movement workload")
                if kind=="world":
                    for phase,min_fps in (("idle",55),("move",58)):
                        p=phases[phase]["presentation"]
                        for key,limit,lower in (("fps",min_fps,True),("p95_ms",20,False),("p99_ms",33.4,False),
                                                ("worst_ms",100,False),("phase_edge_worst_ms",100,False)):
                            v=p.get(key)
                            if v is None or (v<limit if lower else v>limit):
                                failures.append(f"{label}/{phase}: {key} {v}, target {limit}")
            except (OSError,ValueError,KeyError,TypeError) as exc:
                failures.append(f"{label}: invalid evidence: {exc}")
    summary={}
    for kind in EXPECTED_MODES:
        trials=[r for r in rows.values() if r["kind"]==kind]
        if len(trials)!=2:
            continue
        def med(values):
            return statistics.median(values) if all(x is not None for x in values) else None
        summary[kind]={"readyMs":med([r["startup"]["observedFromNavigateMs"] for r in trials]),
                       "visibleCanvas":med([r["startup"]["visibleCanvas"] for r in trials]),
                       "visibleImages":med([r["startup"]["visibleImages"] for r in trials]),
                       "modes":[r["startup"]["mode"] for r in trials],
                       **{phase:{"fps":med([r[phase]["presentation"]["fps"] for r in trials]),
                                  "p95":med([r[phase]["presentation"]["p95_ms"] for r in trials]),
                                  "worst":max([r[phase]["presentation"]["phase_edge_worst_ms"] for r in trials]),
                                  "mainBusyMs":med([r[phase]["mainBusyMs"] for r in trials])} for phase in ("idle","move")}}
    rates=[r["motion"].get("received",0)/300 for r in rows.values()]
    if rates and max(rates)-min(rates)>.10+1e-9:
        failures.append(f"received workload differs by over 10 percentage points: {rates}")
    return {"physicalDeviceVerified":False,"trials":rows,"median":summary,"comparisonGatePass":len(rows)==6 and not failures,"failures":failures}


if __name__=="__main__":
    root,out=map(Path,sys.argv[1:3])
    report=assess(root)
    out.write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))
    raise SystemExit(0 if report["comparisonGatePass"] else 1)
