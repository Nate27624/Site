"""Read exact CI evidence into a transparent pre-physical-test decision.

This never publishes a candidate or claims hardware FPS. Missing/invalid
records remain explicit. Performance margins are conservative flags for
hosted comparisons, not a release or hardware acceptance substitute.
"""
import argparse
import ast
import json
import math
import statistics
from pathlib import Path

def load(root,name):
    p=root/name
    return json.loads(p.read_text()) if p.is_file() else None

def artifact_matches(info,revision,digest):
    return bool(info and info.get('revision')==revision and info.get('main_sha256')==digest)

def finite_metric(value):
    return type(value) in (int,float) and math.isfinite(value) and value>=0

def artifacts_match(data,baseline_revision,baseline_digest,revision,digest):
    artifacts=data.get('artifacts',{}) if data else {}
    return (artifact_matches(artifacts.get('baseline'),baseline_revision,baseline_digest)
            and artifact_matches(artifacts.get('candidate'),revision,digest))

def complete_pairs(rows,expected,metrics):
    expected_keys={(n,a) for n in range(1,expected+1) for a in ('baseline','candidate')}
    actual=[(r.get('round'),r.get('artifact')) for r in rows]
    return (len(actual)==len(expected_keys) and set(actual)==expected_keys
            and all(r.get('active') is True and r.get('errors')==[] and not r.get('fallback')
                    and all(finite_metric(r.get(k)) for k in metrics) for r in rows))

def unique_source_cadence(row,target,hz):
    # New results carry the original producer epoch in the browser timebase.
    # Historical results can still prove unique evenly scheduled timestamps
    # from the preserved raw coalesced events, without inventing an epoch.
    step=1000/hz;tolerance=min(4,step*.2)
    timestamps=[t for e in row.get('events',[]) for t in (e.get('coalescedTimestamps') or [e.get('timestamp')])]
    if len(timestamps)!=target or not all(finite_metric(t) for t in timestamps) or len(set(timestamps))!=target:
        return False
    timestamps.sort()
    start=row.get('scheduledSourceStartMs',timestamps[0])
    if not finite_metric(start) or not all(abs(t-(start+i*step))<=tolerance for i,t in enumerate(timestamps)):
        return False
    if 'scheduledSourceStartMs' in row:
        return (row.get('matchedSourceCount')==target and row.get('missingSourceCount')==0 and
            row.get('duplicateSourceCount')==0 and row.get('unmatchedSourceCount')==0)
    trace_start=row.get('startedAt')
    return finite_metric(trace_start) and -tolerance<=timestamps[0]-trace_start<=2*step

def med(rows,key):
    values=[row.get(key) for row in rows]
    return statistics.median(values) if values and all(finite_metric(x) for x in values) else None

def paired(rows,metric,*,higher=False):
    by_round={}
    for row in rows:by_round.setdefault(row.get('round'),{})[row['artifact']]=row
    pairs=[]
    for n,arms in sorted(by_round.items()):
        if {'baseline','candidate'}<=arms.keys():
            x,y=arms['baseline'].get(metric),arms['candidate'].get(metric)
            if finite_metric(x) and finite_metric(y):
                pairs.append({'round':n,'baseline':x,'candidate':y,'improved':y>x if higher else y<x})
    return pairs

def review(perf,qual,revision,digest,baseline_revision,baseline_digest):
    result={'baseline':{'revision':baseline_revision,'mainSha256':baseline_digest},'candidate':{'revision':revision,'mainSha256':digest},'gates':{},'metrics':{},
            'physicalDeviceVerified':False,'publicDeploymentAuthorized':False}
    g=result['gates'];g['fixedInputProducerComparable']=False;g['fixedInputUniqueOriginalCadence']=False
    pixels=load(perf,'pixels.json')
    if pixels:
        transfer=pixels.get('transfer',{})
        g['exactUploadPixels']=bool(artifacts_match(pixels,baseline_revision,baseline_digest,revision,digest) and
          pixels.get('frames',0)==40 and pixels.get('errors')==[] and
          transfer.get('baseline') and transfer.get('baseline')==transfer.get('candidate') and
          pixels.get('fallbacks')=={'baseline':1,'candidate':1})
        result['metrics']['uploadStateCalls']=pixels.get('unpackCalls')
    else:g['exactUploadPixels']=False
    for name,phase,metrics in [('workload.json','moving',('drawsPerSecond','inputP95Ms','callbackP95Ms')),
                               ('fixed-input.json',None,('drainWorldDraws','coalescedSourceDelayP95Ms','scheduledCallbackP95Ms','inputDelayP95Ms'))]:
        data=load(perf,name)
        tag=name.removesuffix('.json')
        if not artifacts_match(data,baseline_revision,baseline_digest,revision,digest):
            g[tag+'Complete']=False;continue
        rows=[r for r in data['samples'] if phase is None or r.get('phase')==phase]
        arms={a:[r for r in rows if r['artifact']==a] for a in ('baseline','candidate')}
        expected=3 if phase else 2
        g[tag+'Complete']=complete_pairs(rows,expected,metrics)
        g[tag+'MatchedWindowsProfile']=bool(data.get('softwareGL') is True and data.get('viewport')==[1536,791] and data.get('dpr')==2.5 and
            data.get('host',{}).get('platform','').startswith('Windows') and data.get('host',{}).get('browserChannel')=='chrome')
        if phase:
            g[tag+'MatchedWindowsProfile'] &= (data.get('modes')=={'baseline':'scene-v2-sharp-gpu-composite-lab','candidate':'scene-v2-sharp-gpu-composite-lab'}
                and data.get('extraQueries')=={'baseline':'canvas2d=scene','candidate':'canvas2d=scene'}
                and not data.get('candidateHideNativeFlowDiagnostic') and not data.get('candidateContextRoleDiagnostic'))
        else:
            period=1000/data['scheduledHz'] if finite_metric(data.get('scheduledHz')) and data['scheduledHz']>0 else None
            target=round(data['scheduledHz']*data['scheduledSeconds']) if period and finite_metric(data.get('scheduledSeconds')) else None
            g[tag+'Complete'] &= bool(target and all(r.get('scheduled')==target==r.get('coalescedSourceCount') and r.get('delivered',0)>0 for r in rows))
            g['fixedInputUniqueOriginalCadence']=bool(target and rows and all(unique_source_cadence(r,target,data['scheduledHz']) for r in rows))
            if 'modes' in data or 'extraQueries' in data:
                g[tag+'MatchedWindowsProfile'] &= (data.get('modes')=={'baseline':'scene-v2-sharp-gpu-composite-lab','candidate':'scene-v2-sharp-gpu-composite-lab'}
                    and data.get('extraQueries')=={'baseline':'canvas2d=scene','candidate':'canvas2d=scene'})
            drift=paired(rows,'sendDriftP95Ms')
            # If the producer could not schedule comparable inputs, the
            # apparent latency win is not a matched timing observation.
            g['fixedInputProducerComparable']=bool(period and len(drift)==expected and all(
                max(d['baseline'],d['candidate'])<=2*period and abs(d['baseline']-d['candidate'])<=period for d in drift))
            result['metrics']['producerDriftPairs']=drift
        result['metrics'][tag]={k:{'baseline':med(arms['baseline'],k),'candidate':med(arms['candidate'],k),
                              'pairs':paired(rows,k,higher=k in ('drawsPerSecond','drainWorldDraws'))} for k in metrics}
    # Hosted metrics flag material regressions, but a mixed pair is still
    # reported even when aggregate means pass these narrow margins.
    metrics=result['metrics'];wo=metrics.get('workload',{}); fi=metrics.get('fixed-input',{})
    def margin(m,key,ratio,higher=False):
        row=m.get(key,{})
        b,c=row.get('baseline'),row.get('candidate')
        if not finite_metric(b) or not finite_metric(c) or b<=0:return False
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
    shapes={(tuple(s['viewport']),s.get('dpr'),s.get('touch')) for s in v if s.get('nativeRestored') is True and s.get('turtle')=='posed'}
    g['fourViewportNativeRestorations']=len(v)==4 and shapes=={((1366,768),1,False),((1536,791),2.5,False),((1920,720),1,False),((390,844),3,True)}
    n=load(qual,'nested.json')
    g['nestedRoute']=bool(n and artifact_matches(n.get('artifact'),revision,digest) and
        len(n.get('samples',[]))==2 and all(not s.get('errors') and s['state']['revision']==revision for s in n['samples']) and
        any(s['lab'] and s['state']['scene']=='active' and s['state']['stats']=='webgl2' for s in n['samples']) and
        any(not s['lab'] and s['state'].get('pondFeed') and s['state']['scene'] in ('active','native-fallback') for s in n['samples']))
    vis=load(qual,'visual/results.json');vs={}
    if artifacts_match(vis,baseline_revision,baseline_digest,revision,digest) and len(vis.get('samples',[]))==3 and {s['shape'] for s in vis['samples']}=={'windows','compact','detail'}:
        for s in vis.get('samples',[]):
            base=s.get('baseline',{});candidate=s.get('candidate',{})
            match=(finite_metric(s.get('mean')) and finite_metric(s.get('fractionAbove10')) and s['mean']<=.25 and s['fractionAbove10']<=.005
                and base.get('errors')==[] and candidate.get('errors')==[])
            bothFallback=(base.get('state')==candidate.get('state')=='native-fallback' and bool(base.get('failure')) and base.get('failure')==candidate.get('failure'))
            retained=(s.get('retainedPair') is True and base.get('active') is True and candidate.get('active') is True)
            vs[s['shape']]={'retainedPair':retained,'bothNativeFallback':bothFallback,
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
    p.add_argument('--revision',required=True);p.add_argument('--main-sha256',required=True);p.add_argument('--baseline-revision',required=True);p.add_argument('--baseline-main-sha256',required=True);p.add_argument('--out',type=Path,required=True)
    a=p.parse_args();r=review(a.performance_dir,a.qualification_dir,a.revision,a.main_sha256,a.baseline_revision,a.baseline_main_sha256)
    a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(r,indent=2)+'\n');print(json.dumps({'status':r['prePhysicalReviewStatus'],'gates':r['gates']},indent=2))
