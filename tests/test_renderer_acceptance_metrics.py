"""The release gate must reject incomplete and tail-regressing measurements."""
import sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/"tools"))
from renderer_acceptance_metrics import frame_metrics,parse_trace,lab_checks,aggregate,interval_union_ms

def event(name,t,**kwargs):return {"name":name,"ts":t,"pid":7,"tid":8,**kwargs}
phases=("startup","move","quiet","idle","overlap")
trace=[]
for i,phase in enumerate(phases):
    start=i*1000000
    trace.extend([event(f"realm-accept-{phase}-start",start,ph="I"),event(f"realm-accept-{phase}-stop",start+1000000,ph="I")])
    for j in range(60):
        t=start+j*16666
        trace.append(event("AnimationFrame::Presentation",t))
        trace.append(event("DrawFrame",t,args={"layerTreeId":4}))
        if j<59:
            trace.append(event("EventDispatch",t+1000,args={"data":{"type":"pointermove"}}))
        # Unrelated renderer events cannot inflate the sample.
        trace.append(dict(event("AnimationFrame::Presentation",t+7000),pid=9))
trace.extend([event("RunTask",1_000_000,ph="X",dur=200_000),event("RunTask",1_050_000,ph="X",dur=100_000),
              event("RunTask",1_150_000,ph="X",dur=200_000),event("FunctionCall",1_000_000,ph="X",dur=200_000),
              event("Commit",1_150_000,ph="X",dur=200_000),dict(event("RunTask",1_000_000,ph="X",dur=500_000),tid=9)])
assert interval_union_ms([(0,1000),(200,2000),(3500,4500)],500,4000)==2
parsed=parse_trace(trace)
assert parsed["move"]["main_busy_ms"]==350 and parsed["move"]["main_busy_fraction"]==.35
assert parsed["move"]["function_commit_union_ms"]==350
assert parsed["move"]["presentation"]["fps"]==60
assert parse_trace(trace,phases,primary_phase="idle")["idle"]["presentation"]["fps"]==60
assert parsed["move"]["input_next_presentation_proxy"]["p95_ms"]==15.67
assert frame_metrics([0,16666,16666,33000,200000],0,250000)["over_100ms"]==1
row={"trial":0,"cache":"cold","errors":[],"candidate_active":True,"fallbacks":[],
     "interactions":dict.fromkeys(("trusted_motion","pond_feed","menu_open","menu_close","mug_lift","mug_return"),True),"startup":{"ready_ms":900,"first_pointer_ms":45},"trace":parsed}
row["lab_failures"]=lab_checks(row)
assert not row["lab_failures"]
assert not aggregate([row],5)["lab_gate_pass"]
rows=[dict(row,trial=i,cache=c) for i in range(5) for c in ("cold","warm")]
assert aggregate(rows,5)["lab_gate_pass"]
assert not aggregate([row]*10,5)["lab_gate_pass"]
assert lab_checks(dict(row,interactions={}))
rows[3]=dict(rows[3],lab_failures=["move: worst gap"])
assert not aggregate(rows,5)["lab_gate_pass"]
row["trace"]["move"]["presentation"]["worst_ms"]=180
assert any("move: worst" in s for s in lab_checks(row))
print("Actual presentation accounting and strict fail-closed release criteria passed.")
