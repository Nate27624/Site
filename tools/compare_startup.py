"""Alternate isolated startup/input probes without overlapping browsers."""
import argparse,json,statistics,subprocess,sys
from pathlib import Path
from compare_scene import variant,build_digest
HERE=Path(__file__).resolve().parent
def run(variants,output,rounds,resume,latency_ms=0,download_kbps=0,viewport='1366x768',dpr=1):
    output.mkdir(parents=True,exist_ok=True)
    path=output/'startup-comparison.json'
    variants=[dict(v,digest=build_digest(v['root'])) for v in variants]
    identity=lambda vs:[(v['label'],v['digest'],v['query']) for v in vs]
    result={'variants':variants,'rounds_requested':rounds,'profile':'synthetic-windows-headless',
            'results':{v['label']:[] for v in variants},'complete':False,'environments':[],
            'latency_ms':latency_ms,'download_kbps':download_kbps,'viewport':viewport,'dpr':dpr}
    if resume:
        old=json.loads(path.read_text());result['environments']=old.get('environments',[])
        assert identity(old['variants'])==identity(variants) and old['rounds_requested']==rounds and old.get('latency_ms',0)==latency_ms and old.get('download_kbps',0)==download_kbps and old.get('viewport','1366x768')==viewport and old.get('dpr',1)==dpr,'Resume artifact/flags/rounds/network/viewport mismatch'
        for label,rows in old['results'].items():
            valid={r for r in range(1,rounds+1) if {s['cache'] for s in rows if s['round']==r}=={'cold','warm'}}
            result['results'][label]=[s for s in rows if s['round'] in valid]
    def save():
        result['medians']={}
        for label,rows in result['results'].items():
            result['medians'][label]={}
            for cache in ('cold','warm'):
                subset=[s for s in rows if s['cache']==cache]
                if subset:
                    result['medians'][label][cache]={key:statistics.median(nums) if (nums:=[r[key] for r in subset if isinstance(r.get(key),(int,float))]) else None for key in subset[0] if key not in ('trial','round','cache','errors')}
        path.write_text(json.dumps(result,indent=2)+'\n')
    save()
    for r in range(1,rounds+1):
        for v in variants if r%2 else list(reversed(variants)):
            label=v['label']
            if {s['cache'] for s in result['results'][label] if s['round']==r}=={'cold','warm'}:continue
            folder=output/f'round-{r}'/label
            print(f'Round {r}: {label}',flush=True)
            proc=subprocess.run([sys.executable,str(HERE/'profile_startup.py'),'--root',v['root'],'--query',v['query'],'--output',str(folder),'--trials','1','--latency-ms',str(latency_ms),'--download-kbps',str(download_kbps),'--viewport',viewport,'--dpr',str(dpr)])
            metrics=folder/'startup.json'
            if metrics.exists():
                probe=json.loads(metrics.read_text())
                result['results'][label].extend(dict(s,round=r) for s in probe['trials']);result['environments'].append({'round':r,'variant':label,**probe.get('environment',{'chromium':probe.get('chromium')})});save()
            if proc.returncode:raise SystemExit(proc.returncode)
    result['complete']=True;save();print(json.dumps(result['medians'],indent=2))
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--variant',action='append',required=True,type=variant)
    p.add_argument('--output',required=True,type=Path);p.add_argument('--rounds',type=int,default=3);p.add_argument('--resume',action='store_true')
    p.add_argument('--latency-ms',type=int,default=0);p.add_argument('--download-kbps',type=int,default=0)
    p.add_argument('--viewport',default='1366x768');p.add_argument('--dpr',type=float,default=1)
    a=p.parse_args();labels=[v['label'] for v in a.variant]
    if len(labels)<2 or len(set(labels))!=len(labels) or any(not l.replace('-','').replace('_','').isalnum() for l in labels) or a.rounds<1 or a.latency_ms<0 or a.download_kbps<0:p.error('Provide unique simple labels and positive rounds')
    try:w,h=map(int,a.viewport.lower().split('x'))
    except ValueError:p.error('Viewport must be WIDTHxHEIGHT')
    if min(w,h)<1 or not 0<a.dpr<float('inf'):p.error('Positive viewport and finite positive DPR required')
    run(a.variant,a.output,a.rounds,a.resume,a.latency_ms,a.download_kbps,a.viewport,a.dpr)
