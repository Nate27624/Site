"""Actual native-size presentation traces, independent of the ten-tab gate."""
import json,statistics,sys
from pathlib import Path
from renderer_acceptance_metrics import parse_trace
root,out=map(Path,sys.argv[1:3]);rows={}
for p in sorted(root.glob('*/single.json')):
 d=json.loads(p.read_text());label=p.parent.name;assert d['passes'] and not d['physicalDeviceVerified'] and d['nativeDimensions']['canvases']==1
 raw=json.loads(p.with_name('single-single-trace.json').read_text())
 phases=parse_trace(raw['traceEvents'],('idle','move'));dim=d['nativeDimensions']['dimensions']
 rows[label]={'dimensions':dim,**{name:{'presented':x['presentation'],'mainBusyMs':x['main_busy_ms']}for name,x in phases.items()}}
assert len(rows)==6 and len({tuple(v['dimensions'])for v in rows.values()})==1,rows
summary={}
for kind in ('control','original','optimized'):
 a=[v for k,v in rows.items()if k.startswith(kind)]
 summary[kind]={name:{'fps':statistics.median(x[name]['presented']['fps']for x in a),'worstMs':statistics.median(x[name]['presented']['worst_ms']for x in a),'mainBusyMs':statistics.median(x[name]['mainBusyMs']for x in a),'p95':statistics.median(x[name]['presented']['p95_ms']for x in a)}for name in ('idle','move')}
out.write_text(json.dumps({'physicalDeviceVerified':False,'trials':rows,'median':summary},indent=2)+'\n');print(json.dumps(summary,indent=2))
