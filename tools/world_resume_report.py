"""Compare real post-return RAF evidence without mistaking callback pacing for scanout."""
import argparse,json,math,statistics
from pathlib import Path
from world_tab_profiles import lifecycle_errors,finite

def summary(a):
    if not a or any(not finite(x) or x<0 for x in a):raise ValueError("Missing/invalid timing samples")
    a=sorted(a)
    def p(q):return round(a[math.ceil(q*len(a))-1],3)
    return {"count":len(a),"p50Ms":p(.5),"p95Ms":p(.95),"p99Ms":p(.99),"worstMs":p(1)}

def inspect(raw):
    if raw.get("headless") is not False or raw.get("physicalDeviceVerified") is not False or raw.get("passes") is not True or raw.get("qualificationProfile")!="long-warm" or raw.get("resumeWindowFrames")!=30:
        raise ValueError("Need full headed long-warm profile with 30-frame observation")
    errors=lifecycle_errors(raw,"long-warm")
    if errors:raise ValueError("; ".join(errors))
    classes={"dormant":[],"recent":[]}
    for r in raw["rapidSwitches"]:
        f=r["foregroundResume"];q=f["raw"]
        if not q["complete"] or q["aborted"] or len(q["subsequent"])!=30 or q["beforeFrames"]!=r["before"]["frames"]:
            raise ValueError("Missing exact recent-frame evidence")
        items=[q["firstReady"],*q["subsequent"]]
        if not all(v["ready"] is True for v in items):raise ValueError("Readiness lost")
        gaps=[b["timestamp"]-a["timestamp"] for a,b in zip(items,items[1:])]
        observation=[b["observedAtMs"]-a["observedAtMs"] for a,b in zip(items,items[1:])]
        advance=[b["worldFrames"]-a["worldFrames"] for a,b in zip(items,items[1:])]
        if min(gaps)<=0 or min(observation)<0 or min(advance)<=0 or gaps!=f["gapsMs"] or observation!=f["observedGapsMs"] or advance!=f["worldFrameAdvances"]:
            raise ValueError("Invalid callback evidence")
        vis=q["visibilityAtMs"]
        handler=q["visibilityObserverHandlerAtMs"]-vis
        ready=q["firstReady"]["observedAtMs"]-vis
        observer=q["firstObserverRaf"]["observedAtMs"]-vis
        if not finite(ready) or not finite(observer) or not finite(handler) or not 0<=handler<=observer<=ready or q["firstReady"]["worldFrames"]<=q["beforeFrames"]:
            raise ValueError("Missing first visible ready world frame")
        classes["dormant" if r["to"] else "recent"].append({"ready":r["observedReadyMs"],"visibleReady":ready,"visibleObserver":observer,"visibleHandler":handler,"gaps":gaps,"observed":observation})
    result={}
    for name,rows in classes.items():
        if len(rows)!=9:raise ValueError("Incomplete recent/dormant sample group")
        result[name]={"activationToReady":summary([x["ready"] for x in rows]),"visibilityToReadyObserver":summary([x["visibleReady"] for x in rows]),
                      "visibilityToObserverHandler":summary([x["visibleHandler"] for x in rows]),
                      "visibilityToFirstObserver":summary([x["visibleObserver"] for x in rows]),"followingCallbackGaps":summary([v for x in rows for v in x["gaps"]]),
                      "followingObservationGaps":summary([v for x in rows for v in x["observed"]])}
    return result

def main(root,out):
    report={"hostedOnly":True,"physicalDeviceVerified":False,"note":"CDP activation observation and RAF callback/observer gaps; not compositor presentation or physical scanout.", "trials":{},"failures":[]}
    for label in ("original-1","candidate-1","candidate-2","original-2"):
        try:
            trial=report["trials"][label]=inspect(json.loads((root/label/"ten-tabs.json").read_text()))
            if label.startswith("candidate"):
                for group,row in trial.items():
                    for metric,limit in (("p95Ms",20),("p99Ms",33.4),("worstMs",100)):
                        if row["followingCallbackGaps"][metric]>limit:report["failures"].append(f"{label}/{group} post-return callback {metric} exceeds {limit}")
                    if row["activationToReady"]["p95Ms"]>250:report["failures"].append(f"{label}/{group} activation p95 exceeds 250ms")
        except (OSError,ValueError,KeyError,TypeError,IndexError) as e:
            report["failures"].append(f"{label} invalid: {e}")
    if len(report["trials"])==4:
        report["relative"]={}
        for group in ("dormant","recent"):
            vals={}
            for field,metric in (("activationToReady","p95Ms"),("visibilityToReadyObserver","p95Ms"),("followingCallbackGaps","p95Ms"),("followingCallbackGaps","p99Ms"),("followingCallbackGaps","worstMs")):
                a,b=[statistics.median(report["trials"][f"{arm}-{i}"][group][field][metric] for i in (1,2)) for arm in ("original","candidate")]
                vals[f"{field}.{metric}"]={"originalMedianMs":a,"candidateMedianMs":b,"deltaMs":round(b-a,3)}
            report["relative"][group]=vals
            for key,value in vals.items():
                # A win on readiness must not shift work into the visible tail.
                if value["deltaMs"]>max(5,.10*value["originalMedianMs"]):
                    report["failures"].append(f"{group}/{key}: relative regression {value['deltaMs']}ms")
    report["resumeEvidencePass"]=not report["failures"]
    out.write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
    return 0 if report["resumeEvidencePass"] else 1

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("root",type=Path);p.add_argument("output",type=Path)
    args=p.parse_args();raise SystemExit(main(args.root,args.output))
