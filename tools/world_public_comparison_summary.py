"""Equal-host comparison: previous published test/static vs upcoming single renderer."""
import json,statistics,sys
from pathlib import Path
from renderer_acceptance_metrics import parse_trace
root,out=map(Path,sys.argv[1:3]);rows={}
for file in sorted(root.glob('*/route.json')):
    d=json.loads(file.read_text());label=file.parent.name
    assert d['passes'] and not d['physicalDeviceVerified'],(label,d)
    phases=parse_trace(json.loads(file.with_name('route-trace.json').read_text())['traceEvents'],('idle','move'))
    rows[label]={'kind':d['kind'],'startup':d['startup'],'motion':d['motion'],
                 **{k:{'presentation':v['presentation'],'mainBusyMs':v['main_busy_ms']}for k,v in phases.items()}}
assert len(rows)==6
summary={}
for kind in ('test','static','world'):
    trials=[r for r in rows.values()if r['kind']==kind]
    summary[kind]={'readyMs':statistics.median(r['startup']['observedFromNavigateMs']for r in trials),
                   'visibleCanvas':statistics.median(r['startup']['visibleCanvas']for r in trials),
                   'visibleImages':statistics.median(r['startup']['visibleImages']for r in trials),
                   'modes':[r['startup']['mode']for r in trials],
                   **{phase:{'fps':statistics.median(r[phase]['presentation']['fps']for r in trials),'p95':statistics.median(r[phase]['presentation']['p95_ms']for r in trials),'worst':max(r[phase]['presentation']['worst_ms']for r in trials),'mainBusyMs':statistics.median(r[phase]['mainBusyMs']for r in trials)}for phase in ('idle','move')}}
out.write_text(json.dumps({'physicalDeviceVerified':False,'trials':rows,'median':summary},indent=2)+'\n');print(json.dumps(summary,indent=2))
