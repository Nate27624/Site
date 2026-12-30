"""Strict per-run diagnostic gate; hosted only. Do not promote."""
import json, statistics, math, sys
from pathlib import Path
p=Path(sys.argv[1]);fails=[];rows={}
def require(condition,message):
    if not condition:fails.append(message)
def pct(v,q):
    return sorted(v)[max(0,math.ceil(len(v)*q)-1)]
for label in ['baseline-1','candidate-1','candidate-2','baseline-2']:
    try:
        r=json.loads((p/label/'ten-tabs.json').read_text())
        g=json.loads((p/label/'presentation.json').read_text())
        require(r['passes'] and r['host']=='win32' and r['headless'] is False,label+' native structural')
        probe=r['parkedPlateDiagnostic']; on=label.startswith('candidate')
        require(probe['limitPixelsPerHiddenTab']==(3000000 if on else 0),label+' exact arm')
        for k in ['loadedMemory','afterDwellMemory','finalMemory']:
            require(probe[k]['pixels']<=(27000000 if on else 0),label+' parked memory cap')
        a=r['rapidSwitches']
        require(len(a)==18,label+' return coverage')
        long=[x for x in a if x['lifecycle']['targetOrdinal']!=0]
        draws=[x['lifecycle']['row']['drawCompletedMs']-x['lifecycle']['row']['visibilityHandlerMs'] for x in long]
        cache=[x['lifecycle']['row']['cacheBuildInclusiveMs'] for x in long]
        counts=[x['lifecycle']['row']['cacheBuildAttempts'] for x in long]
        nextg=[n for x in long for n in x['plateCache']['gapsMs']]
        rows[label]={'draws':draws,'drawMedian':statistics.median(draws),'cacheMedian':statistics.median(cache),'attemptMedian':statistics.median(counts),'nextFramesPerReturn':[len(x['plateCache']['nextFrames']) for x in long],'nextGapP95':pct(nextg,.95) if nextg else None,'coldStartup':probe['coldStartup'],'warm':g['rows']['warm'],'memory':{k:probe[k] for k in ['loadedMemory','afterDwellMemory','finalMemory']}}
        if on:
            require(g['presentedGatePass'],label+' absolute presentation/return gate')
            require(all(len(x['plateCache']['nextFrames'])>=2 for x in long),label+' incomplete subsequent frame evidence')
    except Exception as e:fails.append(label+' malformed '+str(e))
if len(rows)==4:
    bs=[rows['baseline-'+str(i)] for i in [1,2]]
    bm=statistics.mean(x['drawMedian'] for x in bs)
    for i in [1,2]:
        c=rows['candidate-'+str(i)]
        require(c['drawMedian']<=bm-max(20,.15*bm),f'candidate-{i} no material draw savings')
        require(c['cacheMedian']<statistics.mean(x['cacheMedian'] for x in bs) and c['attemptMedian']<statistics.mean(x['attemptMedian'] for x in bs),f'candidate-{i} cache work not reduced')
        baseCold=max(x['coldStartup']['hostNavigationToReadyMs'] for x in bs)
        require(c['coldStartup']['hostNavigationToReadyMs']<=baseCold*1.1,f'candidate-{i} cold startup regression')
        for phase in ['idle','move']:
            for k,mult,add in [('p95_ms',1.10,0),('p99_ms',1.15,2),('worst_ms',1.15,2)]:
                b=max(x['warm'][phase]['presentation'][k] for x in bs)
                require(c['warm'][phase]['presentation'][k]<=max(mult*b,b+add),f'candidate-{i} {phase} {k} warm regression')
out={'hostedOnly':True,'physicalDeviceVerified':False,'releaseGatePass':False,'experimentGatePass':not fails and len(rows)==4,'failures':fails,'rows':rows,'reason':'Cross-platform, actual resume visual and physical memory/presentation remain unqualified'}
(p/'retention-experiment-gate.json').write_text(json.dumps(out,indent=2)+'\n')
print(json.dumps({'failures':fails,'experimentGatePass':out['experimentGatePass']}))
sys.exit(not out['experimentGatePass'])
