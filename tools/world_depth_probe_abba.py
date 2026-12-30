"""Compare actual headed warm ten-tab depth A/B/B/A presentation runs.

A=depth on, B=depth off; use the same candidate, asset fingerprint,
viewport and trace workload. No physical scanout/FPS claim.
"""
import argparse,json,statistics
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('reports',nargs=4,type=Path);p.add_argument('out',type=Path)
a=p.parse_args();reports=[json.loads(f.read_text()) for f in a.reports]
failures=[]
if not all(r.get('presentedGatePass') and r.get('workloadKind')=='native-depth-probe-sweep' and
           not r.get('physicalDeviceVerified') for r in reports):failures.append('Every diagnostic presentation gate must pass')
if [r.get('depthProbeWorkload',{}).get('depthEnabled') for r in reports]!=[True,False,False,True]:
 failures.append('Expected depth ON/OFF/OFF/ON order')
workloads=[{k:v for k,v in r.get('depthProbeWorkload',{}).items() if k!='depthEnabled'} for r in reports]
if any(w!=workloads[0] for w in workloads[1:]) or len(set(r.get('host') for r in reports))!=1:
 failures.append('ABBA host/route evidence does not match')
metrics={}
if not failures:
 for phase in ('idle','move'):
  vals=[r['rows']['warm'][phase]['presentation'] for r in reports]
  metrics[phase]={}
  for k in ('fps','p95_ms','p99_ms','worst_ms'):
   on=statistics.mean([vals[0][k],vals[3][k]]);off=statistics.mean([vals[1][k],vals[2][k]])
   metrics[phase][k]={'onMean':on,'offMean':off,'delta':on-off,'samples':[v[k] for v in vals]}
  if metrics[phase]['fps']['onMean']<.95*metrics[phase]['fps']['offMean']:failures.append(f'{phase}: depth exceeded 5% matched presentation FPS budget')
  if metrics[phase]['p95_ms']['delta']>2:failures.append(f'{phase}: depth exceeded 2ms matched p95 budget')
report={'pass':not failures,'failures':failures,'metrics':metrics,'meaning':'Hosted headed browser presentation, not physical Windows display scanout'}
a.out.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2));assert not failures,failures
