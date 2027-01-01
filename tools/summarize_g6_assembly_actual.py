"""Aggregate immutable exact architecture measurement evidence without another browser run."""
import sys,statistics,json,zipfile,hashlib,collections,pathlib,math
p=pathlib.Path(sys.argv[1]);raw=p.read_bytes()
assert hashlib.sha256(raw).hexdigest()=="bfbc92aa024a34561b82b574c1d3d278cf1581541e3bcba8d0f68500c4dfd82d"
with zipfile.ZipFile(p) as z:r=json.loads(z.read("report.json"))
assert r["source"]=="7828befd3f7a7a09ef71d52bc876b0c5a534ff2b" and r["tree"]=="418bd25e62fb04d57046991e2022e28298cb1d8b" and r["performanceProxyOnly"] and r["passed"]
def f(x):return round(x,4)
def pct(a,p):return sorted(a)[max(0,math.ceil(len(a)*p)-1)] if a else 0
def stats(a,n):return {"events":len(a),"meanPerDrawMs":f(sum(a)/n),"p50EventMs":f(statistics.median(a)) if a else 0,"p95EventMs":f(pct(a,.95)),"maxEventMs":f(max(a,default=0))}
def grp(items,key):d=collections.defaultdict(list);[d[key(x)].append(x) for x in items];return d
out={}
for label,case in r["scenarios"].items():
 assert case["passed"]
 timing=case["arms"]["timing"];slots=case["arms"]["slots"];churn=case["arms"]["churn"]
 n=len(timing["draws"]);ns=len(slots["draws"])
 phase=grp(timing["phases"],lambda x:x["kind"]); cpu={k:stats([x["ms"] for x in v],n) for k,v in phase.items() if k.endswith("-total") or k=="backend-submit"}
 owners={}
 for id,rows in grp([x for x in timing["phases"] if x["kind"] in ("advance","snapshot","freeze")],lambda x:x["scope"]).items():
  owners[id]={k:f(sum(x["ms"] for x in rows if x["kind"]==k)/n) for k in ("advance","snapshot","freeze")};owners[id]["total"]=f(sum(owners[id].values()))
 owners=dict(sorted(owners.items(),key=lambda a:a[1]["total"],reverse=True))
 def static(x):return x["scope"].startswith("plate:") or x["scope"]=="hook:sky"
 slotrows=slots["phases"]; stat=[x for x in slotrows if static(x)];dyn=[x for x in slotrows if not static(x)]
 slotCPU={"staticEmit":stats([x["ms"] for x in stat if x["kind"]=="slot-emit"],ns),"staticValidationAppend":stats([x["ms"] for x in stat if x["kind"]=="slot-validation-append"],ns),"dynamicEmit":stats([x["ms"] for x in dyn if x["kind"]=="slot-emit"],ns),"dynamicValidationAppend":stats([x["ms"] for x in dyn if x["kind"]=="slot-validation-append"],ns)}
 ch=[x for x in churn["churnRows"] if x["reused"] is not None]
 def churnSummary(rows):
  revisions=len({x["revision"] for x in rows}) or 1
  return {"scopes":len({x["scope"] for x in rows}),"revisions":revisions,"objectsPerRevision":f(sum(x["objects"] for x in rows)/revisions),"newObjectsPerRevision":f(sum(x["objects"]-x["reused"] for x in rows)/revisions),"reusedObjectsPerRevision":f(sum(x["reused"] for x in rows)/revisions),"arraysPerRevision":f(sum(x["arrays"] for x in rows)/revisions),"commandsPerRevision":f(sum(x["commands"] or 0 for x in rows)/revisions),"commandRefsReusedPerRevision":f(sum(x["commandRefsReused"] or 0 for x in rows)/revisions),"rootReuseCount":sum(bool(x["rootReused"]) for x in rows)}
 chs={"staticSlots":churnSummary([x for x in ch if x["kind"]=="slot" and static(x)]),"otherSlots":churnSummary([x for x in ch if x["kind"]=="slot" and not static(x)]),"roomSnapshots":churnSummary([x for x in ch if x["kind"]=="room"])}
 tops={}
 for scope,rows in grp([x for x in ch if x["kind"]=="room"],lambda x:x["scope"]).items():tops[scope]=churnSummary(rows)
 tops=dict(sorted(tops.items(),key=lambda a:a[1]["newObjectsPerRevision"],reverse=True))
 out[label]={"draws":n,"slotDraws":ns,"churnDraws":len(churn["draws"]),"commandRange":[min(x["commands"] for x in timing["draws"]),max(x["commands"] for x in timing["draws"])],"cpu":cpu,"ownerTimingMsPerDraw":owners,"slotCPU":slotCPU,"churn":chs,"ownerChurn":tops,"actualPortalActingDraws":sum(x["portalActing"] for x in timing["draws"]),"distinctPlayerPoints":len({tuple(x["point"]) for x in timing["players"] if x.get("point")})}
print(json.dumps(out,indent=2))
