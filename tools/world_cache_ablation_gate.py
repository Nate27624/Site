"""Require actual first-render improvement and no warm tail regression on ablation."""
import json
from pathlib import Path
import statistics
import sys

root = Path(sys.argv[1])
failures = []
details = {}
try:
    startup = json.loads((root / "startup.json").read_text())
    if not startup.get("startupGatePass") or not startup.get("complete"):
        failures.append("incomplete startup or original no-regression gate failure")
    for cache in ("coldProcess", "warmContext"):
        a = startup["medians"]["original"][cache]["firstRenderCallbackDurationMs"]
        b = startup["medians"]["candidate"][cache]["firstRenderCallbackDurationMs"]
        details[cache] = {"baselineFirstWorkMs": a, "candidateFirstWorkMs": b, "fraction": b/a}
        if a-b < max(10, .15*a):
            failures.append(f"{cache}: first render callback savings below 10ms and 15% target")
    for phase in ("idle", "move"):
        details[phase] = {}
        for metric, rel, slack in (("p95_ms",1.10,1.0),("p99_ms",1.15,2.0),("worst_ms",1.15,2.0)):
            vals = {}
            for label in ("original","candidate"):
                vals[label] = [json.loads((root/f"{label}-{i}"/"presentation.json").read_text())["rows"]["warm"][phase]["presentation"][metric] for i in (1,2)]
            a = statistics.median(vals["original"]); b = statistics.median(vals["candidate"])
            details[phase][metric] = {"baseline":a,"candidate":b,"all":vals}
            if b > max(a*rel,a+slack):
                failures.append(f"{phase}/{metric}: warm tail regression {a:.2f}->{b:.2f}ms")
except (OSError, ValueError, TypeError, KeyError, ZeroDivisionError) as exc:
    failures.append(f"missing or invalid evidence: {exc}")
report = {"hostedOnly":True,"physicalDeviceVerified":False,"pass":not failures,"details":details,"failures":failures}
(root/"cache-ablation-gate.json").write_text(json.dumps(report,indent=2)+"\n")
print(json.dumps(report,indent=2))
assert not failures, failures
