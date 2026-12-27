"""Read exact CI evidence into a transparent pre-physical-test decision.

This never publishes a candidate or claims hardware FPS. Missing/invalid
records remain explicit. Performance margins are conservative flags for
hosted comparisons, not a release or hardware acceptance substitute.
"""
import argparse
import ast
import json
import statistics
from pathlib import Path

def load(root,name):
    p=root/name
    return json.loads(p.read_text()) if p.is_file() else None

def artifact_matches(info,revision,digest):
    return bool(info and info.get('revision')==revision and info.get('main_sha256')==digest)

def med(rows,key):
    values=[row.get(key) for row in rows]
    return statistics.median(values) if values and all(isinstance(x,(int,float)) for x in values) else None

def paired(rows,metric,*,higher=False):
    by_round={}
    for row in rows:by_round.setdefault(row.get('round'),{})[row['artifact']]=row
    pairs=[]
    for n,arms in sorted(by_round.items()):
        if {'baseline','candidate'}<=arms.keys():
            x,y=arms['baseline'].get(metric),arms['candidate'].get(metric)
            if isinstance(x,(int,float)) and isinstance(y,(int,float)):
                pairs.append({'round':n,'baseline':x,'candidate':y,'improved':y>x if higher else y<x})
    return pairs

def review(perf,qual,revision,digest):
    result={'candidate':{'revision':revision,'mainSha256':digest},'gates':{},'metrics':{},
            'physicalDeviceVerified':False,'publicDeploymentAuthorized':False}
    g=result['gates']
    pixels=load(perf,'pixels.json')
    if pixels:
        g['exactUploadPixels']=bool(artifact_matches(pixels['artifacts']['candidate'],revision,digest) and
          pixels.get('frames',0)==40 and not pixels.get('errors') and
          pixels.get('transfer',{}).get('baseline')==pixels.get('transfer',{}).get('candidate') and
          pixels.get('fallbacks')=={'baseline':1,'candidate':1})
        result['metrics']['uploadStateCalls']=pixels.get('unpackCalls')
    else:g['exactUploadPixels']=False
    for name,phase,metrics in [('workload.json','moving',('drawsPerSecond','inputP95Ms','callbackP95Ms')),
                               ('fixed-input.json',None,('drainWorldDraws','coalescedSourceDelayP95Ms','scheduledCallbackP95Ms','inputDelayP95Ms'))]:
        data=load(perf,name)
        tag=name.removesuffix('.json')
        if not data or not artifact_matches(data['artifacts']['candidate'],revision,digest):
            g[tag+'Complete']=False;continue
        rows=[r for r in data['samples'] if phase is None or r.get('phase')==phase]
        arms={a:[r for r in rows if r['artifact']==a] for a in ('baseline','candidate')}
        expected=3 if phase else 2
        g[tag+'Complete']=all(len(q)==expected and all(r.get('active') and not r.get('errors') for r in q) for q in arms.values())
        if not phase:g[tag+'Complete'] &= all(r['scheduled']==r['coalescedSourceCount'] for r in rows)
        result['metrics'][tag]={k:{'baseline':med(arms['baseline'],k),'candidate':med(arms['candidate'],k),
                              'pairs':paired(rows,k,higher=k in ('drawsPerSecond','drainWorldDraws'))} for k in metrics}
    # Hosted metrics flag material regressions, but a mixed pair is still
    # reported even when aggregate means pass these narrow margins.
    metrics=result['metrics'];wo=metrics.get('workload',{}); fi=metrics.get('fixed-input',{})
    def margin(m,key,ratio,higher=False):
        row=m.get(key,{})
        b,c=row.get('baseline'),row.get('candidate')
        if not isinstance(b,(int,float)) or not isinstance(c,(int,float)) or b<=0:return False
        return c>=b*ratio if higher else c<=b*ratio
    g['noMaterialHostedMedianRegression']=all((
        margin(wo,'drawsPerSecond',.90,True),margin(wo,'inputP95Ms',1.05),
        margin(wo,'callbackP95Ms',1.10),margin(fi,'drainWorldDraws',.90,True),
        margin(fi,'coalescedSourceDelayP95Ms',1.05),margin(fi,'scheduledCallbackP95Ms',1.10),
        margin(fi,'inputDelayP95Ms',1.10)))
    u=load(qual,'units.json')
    g['units']=bool(u and u.get('complete') and u.get('passed',0)>=73 and u.get('failed')==[] and
        len(u.get('planned',[]))==u['passed']==len(u.get('tests',[])) and
        {t.get('file') for t in u['tests']}==set(u['planned']) and
        all(t.get('status')=='pass' and t.get('returncode')==0 for t in u['tests']))
    result['metrics']['unitCount']=u.get('passed') if u else None
    i=load(qual,'interactions.json')
    g['interactions']=bool(i and artifact_matches(i.get('artifact'),revision,digest) and
        len(i.get('steps',[]))==17 and not i.get('errors') and not i.get('failure') and
        all(s['stats']['active'] and not s.get('fallbacks') and s.get('visiblePlayer') for s in i['steps']))
    result['metrics']['interactionCount']=len(i.get('steps',[])) if i else 0
    v=[]
    if (qual/'viewports.log').is_file():
        for line in (qual/'viewports.log').read_text().splitlines():
            if line.startswith("{'viewport'"):
                try:v.append(ast.literal_eval(line))
                except (ValueError,SyntaxError):pass
    shapes={tuple(s['viewport']) for s in v if s.get('nativeRestored') and s.get('turtle')=='posed'}
    g['fourViewportNativeRestorations']=shapes=={(1366,768),(1536,791),(1920,720),(390,844)}
    n=load(qual,'nested.json')
    g['nestedRoute']=bool(n and artifact_matches(n.get('artifact'),revision,digest) and
        len(n.get('samples',[]))==2 and all(not s.get('errors') and s['state']['revision']==revision for s in n['samples']) and
        any(s['lab'] and s['state']['scene']=='active' and s['state']['stats']=='webgl2' for s in n['samples']) and
        any(not s['lab'] and s['state'].get('pondFeed') and s['state']['scene'] in ('active','native-fallback') for s in n['samples']))
    vis=load(qual,'visual/results.json');vs={}
    if vis and artifact_matches(vis.get('artifacts',{}).get('candidate'),revision,digest):
        for s in vis.get('samples',[]):
            match=s.get('mean',999)<=.25 and s.get('fractionAbove10',999)<=.005
            bothFallback=(s.get('baseline',{}).get('state')==s.get('candidate',{}).get('state')=='native-fallback')
            vs[s['shape']]={'retainedPair':s.get('retainedPair',False),'bothNativeFallback':bothFallback,
                            'mean':s.get('mean'),'fractionAbove10':s.get('fractionAbove10'),'withinCandidateMargin':match}
    result['metrics']['visual']=vs
    g['windowsAndCompactRetainedVisuals']=all(vs.get(s,{}).get('retainedPair') and vs[s]['withinCandidateMargin'] for s in ('windows','compact'))
    d=vs.get('detail',{})
    g['detailRetainedOrSameNativeFallback']=bool(d.get('withinCandidateMargin') and (d.get('retainedPair') or d.get('bothNativeFallback')))
    result['prePhysicalReviewStatus']='eligible-for-ordinary-use-review' if all(g.values()) else 'hold'
    result['note']='This is hosted candidate-to-baseline qualification only. Native-vs-retained strict fidelity and physical laptop feedback remain independent requirements; no deployment.'
    return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--performance-dir',type=Path,required=True);p.add_argument('--qualification-dir',type=Path,required=True)
    p.add_argument('--revision',required=True);p.add_argument('--main-sha256',required=True);p.add_argument('--out',type=Path,required=True)
    a=p.parse_args();r=review(a.performance_dir,a.qualification_dir,a.revision,a.main_sha256)
    a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(r,indent=2)+'\n');print(json.dumps({'status':r['prePhysicalReviewStatus'],'gates':r['gates']},indent=2))
