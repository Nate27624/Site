"""Summarize paired ABBA observed browser memory; preserve all raw samples."""
import json,statistics,sys
from pathlib import Path
root,out=map(Path,sys.argv[1:3]);data={}
def median(v):
 return statistics.median(v) if v and all(x is not None for x in v) else None
for p in sorted(root.glob('*/ten-tabs.json')):
 d=json.loads(p.read_text());assert d['passes'] and not d['physicalDeviceVerified']
 label=p.parent.name;r={}
 for phase in ('single','cold','warm','warmDwell'):
  m=d['memory'][phase];samples=m['samples'];tabs=m['tabs'];assert len(samples)==3
  expected=1 if phase=='single' else 10;assert len(tabs)==expected
  assert not tabs[0]['hidden'] and tabs[0]['ready']
  if phase=='cold':assert all(t['hidden'] and not t['ready'] and not t['decodedSourcePixels'] for t in tabs[1:])
  if phase.startswith('warm'):assert all(t['hidden'] and t['parked'] and t['backing']==1 for t in tabs[1:])
  r[phase]={'decodedSourceBytes':m['decodedSourceBytes'],'residentSourceBytes':m.get('residentSourceBytes'),'tabs':expected,
    **{group+'_'+k:median([s[group][k]for s in samples])for group in ('totals','renderer','gpu')for k in ('rss','uss','pss')}}
  assert r[phase]['totals_rss'] is not None,(label,phase)
 data[label]=r
assert set(data)=={'original-1','original-2','merged-1','merged-2'}
summary={}
for kind in ('original','merged'):
 a,b=data[kind+'-1'],data[kind+'-2']
 summary[kind]={phase:{k:median([a[phase][k],b[phase][k]])for k in a[phase]}for phase in a}
report={'physicalDeviceVerified':False,'trials':data,'median':summary,'note':'Decoded source bytes are theoretical allocations; process RSS may double-count shared pages, USS/PSS are more informative when available.'}
out.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report['median'],indent=2))
