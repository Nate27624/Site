"""Assess actual browser presentation traces from the headed ten-tab test.

Frame callbacks and underlying hardware display scanout are distinct.
Missing trace data fails closed. Keep all measured failures visible.
"""
import json,sys
from pathlib import Path
from renderer_acceptance_metrics import parse_trace
path=Path(sys.argv[1]);out=Path(sys.argv[2])
d=json.loads(path.read_text());assert d['passes'] and not d['physicalDeviceVerified']
assert not d['headless'], 'Headed real browser required'
rows={};failures=[]
for kind,key in [('single','single'),('cold','coldPacing'),('warm','loadedPacing')]:
 row=d[key];trace=Path(row['trace'])
 try:
  parsed=parse_trace(json.loads(trace.read_text())['traceEvents'],('idle','move'))
 except Exception as e:
  failures.append(f'{kind}: presentation evidence unavailable: {e}');continue
 rows[kind]=parsed
 for phase in ('idle','move'):
  a=parsed[phase]['presentation']
  # The game should present near 60 Hz and not hide rare freezes in an average.
  for metric,pred,limit in [('fps',lambda x,l:x>=l,55 if phase=='idle' else 58),('p95_ms',lambda x,l:x<=l,20),('p99_ms',lambda x,l:x<=l,33.4),('worst_ms',lambda x,l:x<=l,100),('phase_edge_worst_ms',lambda x,l:x<=l,100)]:
   value=a.get(metric)
   if value is None or not pred(value,limit):failures.append(f'{kind}/{phase}: {metric} {value}, target {limit}')
  if a['frames']==0:failures.append(f'{kind}/{phase}: no presentations')
  if phase=='move':
   workload=row.get('moving',{});scheduled=workload.get('scheduled');sent=workload.get('sent');received=workload.get('trustedMoves')
   if scheduled!=300 or not isinstance(sent,int) or not isinstance(received,int) or not 0<=received<=sent<=scheduled or sent<.8*scheduled or received<.8*scheduled:
    failures.append(f'{kind}: fixed movement workload incomplete: {received}/{sent}/{scheduled}')
   v=parsed[phase]['input_next_presentation_proxy']
   if v['samples']<50 or v['p95_ms'] is None or v['p95_ms']>50:failures.append(f'{kind}: input presentation proxy {v}')
if len(rows)==3:
 for kind in ('cold','warm'):
  if rows[kind]['move']['presentation']['fps']<.95*rows['single']['move']['presentation']['fps']:
   failures.append(f'{kind}: more than 5% movement regression with ten tabs')
report={'host':d['host'],'physicalDeviceVerified':False,'structuralPass':d['passes'],'presentedGatePass':not failures and len(rows)==3,'rows':rows,'failures':failures}
out.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
assert report['presentedGatePass'],failures
