"""Experimental parked image eviction: actual per-browser memory and revisit latency."""
import json,statistics,sys
from pathlib import Path
root,out=map(Path,sys.argv[1:3]);data={}
for p in sorted(root.glob('*/ten-tabs.json')):
 d=json.loads(p.read_text());label=p.parent.name
 assert d['passes'] and len(d['reactivation'])==9
 mem=d['memory']['warmDwell'];r=d['reactivation']
 phase={'privateResidentBytes':statistics.median(s['totals']['uss']for s in mem['samples']) if all(s['totals']['uss']is not None for s in mem['samples'])else None,
 'residentSourceBytes':mem['residentSourceBytes'],'visibleMedianMs':statistics.median(x['visibleMs']for x in r),'visibleWorstMs':max(x['visibleMs']for x in r),
 'inputMedianMs':statistics.median(x['inputMs']for x in r),'inputWorstMs':max(x['inputMs']for x in r),
 'snapshotsSeen':sum(x['snapshotSeen']for x in r),'assetRestoreMs':[x['afterTexture']['restoreMs']for x in r if x['afterTexture']],
 'evictedTabs':sum(1 for x in r if x['beforeTexture']and x['beforeTexture']['state']=='evicted')}
 data[label]=phase
assert len(data)==4
def med(kind,k):
 v=[x[k]for n,x in data.items()if n.startswith(kind)]
 return (max(v) if "Worst" in k else statistics.median(v)) if all(x is not None for x in v) else None
summary={kind:{k:med(kind,k)for k in ('privateResidentBytes','residentSourceBytes','visibleMedianMs','visibleWorstMs','inputMedianMs','inputWorstMs')}for kind in ('original','merged')}
baseline=summary['original'];evict=summary['merged']
gate=evict['privateResidentBytes'] is not None and baseline['privateResidentBytes'] is not None and evict['privateResidentBytes']<baseline['privateResidentBytes']*.9 and evict['visibleWorstMs']<=150 and evict['visibleMedianMs']<=baseline['visibleMedianMs']+50 and evict['inputWorstMs']<=150
report={'physicalDeviceVerified':False,'experimentalOnly':True,'trials':data,'median':summary,'provisionalGate':gate}
out.write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
