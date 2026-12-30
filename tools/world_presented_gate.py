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
parser.add_argument('--workload',choices=('standard','native-depth-probe-sweep'),default='standard')
args=parser.parse_args()
d=json.loads(args.path.read_text());assert d['passes'] and not d['physicalDeviceVerified']
assert not d['headless'], 'Headed real browser required'
assert d.get('workloadKind','standard')==args.workload,'A supplemental depth diagnostic cannot qualify the standard route'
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
if args.workload=='native-depth-probe-sweep':
 info=d.get('depthProbeWorkload') or {}
 if args.profile!='long-warm' or info.get('sha256')!='4b98ced8c6d367a5edeef97dc465dc7bc6ff2245127cd37191ba3b60cbaf44f3' or len(info.get('centers') or [])!=12 or type(info.get('depthEnabled')) is not bool or (info.get('stageHashes') or {}).get('world-depth-alpha.bin')!='86c5357a47123dcaf132b53c50d663650f62072191b44ccd94bed19064578e25' or info.get('viewport')!=d.get('viewport'):
  failures.append('Missing exact native depth diagnostic workload/identity')
 else:
  for kind,key in [('single','single'),('cold','coldPacing'),('warm','loadedPacing')]:
   for mode in ('idle','moving'):
    v=(d.get(key) or {}).get(mode,{}).get('depthProbe') or {}
    n,masked,rolling=(v.get(k) for k in ('frames','maskedFrames','rollingMaskedFrames'))
    if any(type(c) is not int for c in (n,masked,rolling)) or not 0<=rolling<=masked<=n or n<=0:
     failures.append(f'{kind}/{mode}: invalid real depth paint coverage {v}');continue
    if not info['depthEnabled'] and masked:
     failures.append(f'{kind}/{mode}: disabled depth still masked frames')
    if info['depthEnabled'] and mode=='idle' and (masked<.9*n or rolling<.9*masked):
     failures.append(f'{kind}/{mode}: did not exercise stationary masked rolling pose {v}')
    if info['depthEnabled'] and mode=='moving' and (masked<.05*n or rolling<max(5,.01*n)):
     failures.append(f'{kind}/{mode}: did not exercise moving masked multipart pose {v}')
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
if args.workload=='native-depth-probe-sweep':
 report['workloadKind']=args.workload
 report['depthProbeWorkload']=d.get('depthProbeWorkload')
 report['depthProbeEvidence']={k:{p:d[k][p].get('depthProbe') for p in ('idle','moving')} for k in ('single','coldPacing','loadedPacing')}
args.out.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps(report,indent=2))
assert report['presentedGatePass'],failures
