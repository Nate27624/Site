"""Assess actual browser presentation traces from the headed ten-tab test.

Frame callbacks and underlying hardware display scanout are distinct.
Missing trace data fails closed. Keep all measured failures visible.
"""
import argparse,json
from pathlib import Path
from renderer_acceptance_metrics import parse_trace
from world_tab_profiles import PROFILES, expected_workload, workload_errors, lifecycle_errors, resume_latency
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('path',type=Path)
parser.add_argument('out',type=Path)
parser.add_argument('--profile',choices=PROFILES,default='short')
args=parser.parse_args()
d=json.loads(args.path.read_text());assert d['passes'] and not d['physicalDeviceVerified']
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
   v=parsed[phase]['input_next_presentation_proxy']
   minimum=(expected_workload(args.profile,kind)+5)//6
   if v['samples']<minimum or v['p95_ms'] is None or v['p95_ms']>50:failures.append(f'{kind}: input presentation proxy {v}')
failures+=workload_errors(d,rows,args.profile)
failures+=lifecycle_errors(d,args.profile)
latency=resume_latency(d,args.profile)
if latency and latency['p95_ms']>latency['limit_p95_ms']:
 failures.append(f"rapid switch return-to-ready proxy p95 {latency['p95_ms']}ms exceeds {latency['limit_p95_ms']}ms")
if len(rows)==3:
 for kind in ('cold','warm'):
  if rows[kind]['move']['presentation']['fps']<.95*rows['single']['move']['presentation']['fps']:
   failures.append(f'{kind}: more than 5% movement regression with ten tabs')
report={'host':d['host'],'physicalDeviceVerified':False,'qualificationProfile':args.profile,'structuralPass':d['passes'],'presentedGatePass':not failures and len(rows)==3,'rows':rows,'returnLatencyProxy':latency,'failures':failures}
args.out.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
assert report['presentedGatePass'],failures
