"""Trace metrics and explicit lab gates. Pure helpers, separately testable."""
from bisect import bisect_right
from collections import Counter
from math import ceil
from statistics import median

PHASES = ("startup", "move", "quiet", "idle", "overlap")

def percentile(values, q):
    values = sorted(values)
    return round(values[max(0, ceil(len(values) * q) - 1)], 2) if values else None

def frame_metrics(timestamps, start, stop):
    """Chrome presentation ticks, not JS callback counts; timestamps are µs."""
    if stop<=start:raise ValueError("Invalid phase duration")
    ticks = sorted(set(t for t in timestamps if start <= t < stop))
    gaps = [(b - a) / 1000 for a, b in zip(ticks, ticks[1:])]
    # Include phase boundaries to catch freezes otherwise censored by the
    # first/last observed frame. Keep internal-gap statistics separately.
    edge_gaps = [(ticks[0]-start)/1000, (stop-ticks[-1])/1000] if ticks else [(stop-start)/1000]
    return {
        "frames": len(ticks), "duration_ms": round((stop-start)/1000,2), "first_present_ms": round((ticks[0]-start)/1000,2) if ticks else None,
        "last_present_gap_ms": round((stop-ticks[-1])/1000,2) if ticks else None,
        "phase_edge_worst_ms": round(max([*gaps,*edge_gaps]), 2), "fps": round(len(ticks) * 1e6 / (stop-start), 2),
        "p50_ms": percentile(gaps, .5), "p95_ms": percentile(gaps, .95),
        "p99_ms": percentile(gaps, .99), "worst_ms": round(max(gaps), 2) if gaps else None,
        "over_100ms": sum(g > 100 for g in gaps),
        "under_20ms_fraction": round(sum(g <= 20 for g in gaps)/len(gaps), 4) if gaps else None,
    }

def interval_union_ms(intervals,start,stop):
    """Clipped, non-overlapping interval duration; never sum inclusive spans."""
    ranges=sorted((max(start,a),min(stop,b)) for a,b in intervals if a<stop and b>start and b>a)
    end=start;total=0
    for a,b in ranges:
        total+=max(0,b-max(end,a));end=max(end,b)
    return total/1000

def parse_trace(events, phases=PHASES, primary_phase='move'):
    """Use the target document's renderer process and dominant scene layer tree."""
    marks = {}
    for e in events:
        if not e.get("name", "").startswith("realm-accept-") or e.get("ph") != "I":
            continue
        name = e["name"].removeprefix("realm-accept-")
        if name in marks:
            raise ValueError(f"Ambiguous duplicate trace mark: {name}")
        marks[name] = e
    required = [f"{p}-{part}" for p in phases for part in ("start","stop")]
    if any(k not in marks for k in required):
        raise ValueError("Missing phase trace marks")
    primary = marks[f"{primary_phase}-start"]
    pid,tid=primary["pid"],primary["tid"]
    if any((marks[k]["pid"],marks[k]["tid"]) != (pid,tid) for k in required):
        raise ValueError("Trace phase marks came from different renderer threads")
    renderer=[e for e in events if e.get("pid")==pid]
    move_start,move_stop=primary["ts"],marks[f"{primary_phase}-stop"]["ts"]
    trees=Counter(e.get("args",{}).get("layerTreeId") for e in renderer
                  if e.get("name")=="DrawFrame" and move_start<=e["ts"]<move_stop)
    layer=trees.most_common(1)[0][0] if trees else None
    all_presentation_events=[e for e in renderer if e.get("name")=="AnimationFrame::Presentation"]
    # If Chrome supplies a layer-tree identity, verify it against the
    # dominant drawing tree rather than accepting an unrelated same-PID tree.
    # Some platform traces omit the field entirely; those remain explicitly
    # renderer-process proxies, never per-surface presentation evidence.
    identified=[e for e in all_presentation_events if e.get("args",{}).get("layerTreeId") is not None]
    if identified:
        if layer is None:
            raise ValueError("Presentation has layer identity but no attributable drawing tree")
        presentation_events=[e for e in identified if e["args"]["layerTreeId"]==layer]
        attribution="matching-explicit-layer-tree"
    else:
        presentation_events=all_presentation_events
        attribution="renderer-process-only"
    presentation=sorted(set(e["ts"] for e in presentation_events))
    if not presentation:
        raise ValueError("No browser presentation events; this trace cannot establish presented-frame rate")
    frame_kinds=("BeginFrame","DrawFrame","DroppedFrame")
    frame_events={name:[e["ts"] for e in renderer if e.get("name")==name and
                 e.get("args",{}).get("layerTreeId")==layer] for name in frame_kinds}
    input_types={"pointermove","pointerdown","pointerup","click","touchstart","touchend"}
    # Time from a main-thread dispatch to the next presentation event is
    # a scheduling proxy. It does NOT identify the exact frame carrying
    # every input or measure physical input-to-photon latency.
    dispatches=sorted(e["ts"] for e in renderer if e.get("tid")==tid and
        e.get("name")=="EventDispatch" and e.get("args",{}).get("data",{}).get("type") in input_types)
    main_tasks=[e for e in renderer if e.get("tid")==tid and e.get("name")=="RunTask"
                and e.get("ph")=="X" and e.get("dur",0)>0]
    tasks=[e for e in main_tasks if e["dur"]>50000]
    cost_names={"Commit","Layerize","Layout","UpdateLayoutTree","Paint","Decode Image","FunctionCall","RasterTask"}
    costs=[e for e in renderer if e.get("ph")=="X" and e.get("name") in cost_names]
    results={}
    for phase in phases:
        start,stop=marks[f"{phase}-start"]["ts"],marks[f"{phase}-stop"]["ts"]
        phase_present=frame_metrics(presentation,start,stop)
        phase_inputs=[]
        for t in dispatches:
            if not start<=t<stop:continue
            i=bisect_right(presentation,t)
            if i<len(presentation) and presentation[i]<stop:
                phase_inputs.append((presentation[i]-t)/1000)
        inclusive=Counter()
        for e in costs:
            if e["name"]!="RasterTask" and e.get("tid")!=tid:continue
            t=e["ts"];overlap=max(0,min(t+e.get("dur",0),stop)-max(t,start))
            if overlap:inclusive[e["name"]]+=overlap/1000
        long=[e["dur"]/1000 for e in tasks if e["ts"]<stop and e["ts"]+e["dur"]>start]
        busy=interval_union_ms(((e["ts"],e["ts"]+e["dur"]) for e in main_tasks),start,stop)
        paint_busy=interval_union_ms(((e["ts"],e["ts"]+e.get("dur",0)) for e in costs
                                     if e.get("tid")==tid and e["name"] in {"FunctionCall","Commit"}),start,stop)
        results[phase]={
          "presentation":phase_present,
          # Browser events are attributed to the marked renderer process;
          # do not imply per-surface or physical panel scanout identification.
          "presentation_attribution":{"renderer_pid":pid,"renderer_main_tid":tid,
              "draw_layer_tree_counts":dict(trees),"attribution":attribution,
              "excluded_events":sum(start<=e["ts"]<stop for e in all_presentation_events)-sum(start<=e["ts"]<stop for e in presentation_events),
              "event_count":sum(start<=e["ts"]<stop for e in presentation_events),
              "unique_ticks":phase_present["frames"]},
          "compositor_events":{k:sum(start<=t<stop for t in v) for k,v in frame_events.items()},
          "input_next_presentation_proxy":{"samples":len(phase_inputs),"p95_ms":percentile(phase_inputs,.95)},
          # The renderer main-thread trace busy-time estimate is a union,
          # not CPU cycles or a physical panel latency measurement.
          "main_busy_ms":round(busy,2) if main_tasks else None,
          "main_busy_fraction":round(1000*busy/(stop-start),4) if main_tasks else None,
          "function_commit_union_ms":round(paint_busy,2),
          "main_long_tasks":len(long),"main_longest_task_ms":round(max(long,default=0),2),
          # Durations are inclusive and can overlap; never sum them as a CPU budget.
          "trace_inclusive_cost_ms":{k:round(v,2) for k,v in inclusive.most_common()},
        }
    return results

def lab_checks(run):
    """Strict per-run target; no averaging away individual bad frame gaps."""
    fail=[]
    def at_most(label,value,limit):
        if value is None or value>limit:fail.append(f"{label}: {value} > {limit}")
    def at_least(label,value,limit):
        if value is None or value<limit:fail.append(f"{label}: {value} < {limit}")
    if run["errors"]:fail.append("Page errors or asset failures")
    if not run["candidate_active"]:fail.append("Expected presentation renderer not active at end")
    if run["fallbacks"]:fail.append("Scene returned to native fallback during real input")
    required={"trusted_motion","pond_feed","menu_open","menu_close","mug_lift","mug_return"}
    if not required<=run["interactions"].keys() or not all(run["interactions"].values()):fail.append("One or more interaction checks missing or failed")
    startup=run["startup"]
    at_most("Full presentation readiness (ms)",startup["ready_ms"],2000 if run["cache"]=="cold" else 1500)
    at_most("First visible pointer after dispatch (ms)",startup["first_pointer_ms"],150)
    p=run["trace"]["startup"]["presentation"]
    at_most("Startup first presentation (ms)",p["first_present_ms"],500)
    at_most("Startup >100ms gaps",p["over_100ms"],1)
    at_most("Startup worst presented gap (ms)",p["worst_ms"],150)
    for phase,min_fps,max_p95,max_p99 in [("move",58,20,33.4),("quiet",None,33.4,50),("idle",55,33.4,50),("overlap",55,33.4,50)]:
        p=run["trace"][phase]["presentation"]
        if min_fps is not None:at_least(f"{phase}: presented FPS",p["fps"],min_fps)
        at_most(f"{phase}: p95 (ms)",p["p95_ms"],max_p95)
        at_most(f"{phase}: p99 (ms)",p["p99_ms"],max_p99)
        at_most(f"{phase}: worst (ms)",p["worst_ms"],100)
    at_most("Movement dispatch-to-next-presentation proxy p95 (ms)",run["trace"]["move"]["input_next_presentation_proxy"]["p95_ms"],50)
    return fail

def aggregate(rows,runs):
    """Keep cold and warm distributions, plus each failed run."""
    failures=[]
    for row in rows:
        for problem in row["lab_failures"]:
            failures.append({"trial":row["trial"],"cache":row["cache"],"reason":problem})
    required=runs*2
    complete = len(rows)==required and runs>=5 and all(
        {row["trial"] for row in rows if row["cache"]==mode}==set(range(runs)) for mode in ("cold","warm"))
    def safe_median(values):
        values=[v for v in values if v is not None]
        return median(values) if values else None
    summaries={}
    for cache in ("cold","warm"):
        subset=[r for r in rows if r["cache"]==cache]
        if not subset:continue
        summaries[cache]={"runs":len(subset),
            "ready_median_ms":median(r["startup"]["ready_ms"] for r in subset if r["startup"]["ready_ms"] is not None) if any(r["startup"]["ready_ms"] is not None for r in subset) else None,
            "move":{k:safe_median(r["trace"]["move"]["presentation"][k] for r in subset) for k in ("fps","p95_ms","p99_ms","worst_ms")},
            "idle":{k:safe_median(r["trace"]["idle"]["presentation"][k] for r in subset) for k in ("fps","p95_ms","worst_ms")},
            "overlap":{k:safe_median(r["trace"]["overlap"]["presentation"][k] for r in subset) for k in ("fps","p95_ms","worst_ms")}}
    return {"complete_five_pair_sample":complete,"lab_gate_pass":complete and not failures,
            "physical_windows_acceptance":"not established by this lab harness","failures":failures,"summary":summaries}

def touch_checks(record):
    failures=[]
    def maxval(name,value,limit):
        if value is None or value>limit:failures.append(f'{name}: {value} > {limit}')
    def minval(name,value,limit):
        if value is None or value<limit:failures.append(f'{name}: {value} < {limit}')
    maxval('shared readiness',record['ready_ms'],2000 if record['cache']=='cold' else 1500)
    required={'room_ready','shared_ready','pond_feed','menu_open','menu_close'}
    if record['errors'] or record['fallbacks'] or not required<=record['checks'].keys() or not all(record['checks'].values()) or not record['final']['scene'] or not record['final']['scene']['active']:
        failures.append('interaction or renderer correctness')
    p=record['trace']['startup']['presentation']
    maxval('startup first presentation',p['first_present_ms'],500)
    maxval('startup long gaps',p['over_100ms'],1)
    maxval('startup worst gap',p['worst_ms'],150)
    for phase in ('idle','feed','overlap','quiet'):
        m=record['trace'][phase]['presentation']
        if phase!='quiet':minval(phase+' FPS',m['fps'],55)
        maxval(phase+' p95',m['p95_ms'],33.4)
        maxval(phase+' p99',m['p99_ms'],50)
        maxval(phase+' worst',m['worst_ms'],100)
    return failures

def touch_gate(rows,profiles,runs):
    result={}
    for profile in profiles:
        group=[r for r in rows if r['profile']==profile]
        expected={(i,c) for i in range(runs) for c in ('cold','warm')}
        actual={(r['trial'],r['cache']) for r in group}
        complete=len(group)==2*runs and actual==expected and runs>=5
        failures=[{'trial':r['trial'],'cache':r['cache'],'reasons':r['failures']} for r in group if r['failures']]
        result[profile]={'complete_five_pair_sample':complete,'lab_gate_pass':complete and not failures,'failures':failures}
    return result

