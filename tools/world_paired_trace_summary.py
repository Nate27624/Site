"""Report actual presented FPS and nonoverlapping renderer-main busy time."""
import json,statistics,sys
from pathlib import Path
from renderer_acceptance_metrics import parse_trace
root,out=map(Path,sys.argv[1:3]);rows={}
for p in sorted(root.glob('*/ten-tabs-warm-trace.json')):
 d=json.loads(p.read_text());r=parse_trace(d['traceEvents'],('idle','move'))['move'];label=p.parent.name
 rows[label]={'presentedFPS':r['presentation']['fps'],'p95ms':r['presentation']['p95_ms'],'worstMs':r['presentation']['worst_ms'],'mainBusyMs':r['main_busy_ms'],'mainBusyFraction':r['main_busy_fraction'],'functionCommitUnionMs':r['function_commit_union_ms']}
assert len(rows)>=2 and all(r['mainBusyMs'] is not None for r in rows.values())
groups={}
for kind in set(n.rsplit('-',1)[0] for n in rows):
 trials=[r for n,r in rows.items() if n.rsplit('-',1)[0]==kind]
 groups[kind]={k:statistics.median(v[k] for v in trials) for k in trials[0]}
report={'physicalDeviceVerified':False,'trials':rows,'median':groups}
out.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
