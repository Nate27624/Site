"""Separate matched input evidence from producer/host scheduling confounds.

No physical FPS claim. Every pair is preserved; partial or confounded arms are
not quietly dropped. A comparable subset is explicitly reported alongside all
matched-source observations, and only with at least three comparable pairs can
it be treated as independent robust hosted timing evidence.
"""
import argparse
import json
import statistics
from pathlib import Path
from review_candidate_evidence import artifacts_match,finite_metric,unique_source_cadence

METRICS=('coalescedSourceDelayP95Ms','inputDelayP95Ms','scheduledCallbackP95Ms','drainWorldDraws')

def summarize(data,expected_rounds,baseline_revision,baseline_digest,revision,digest,expected_modes=None,expected_queries=None):
    result={'artifacts':data.get('artifacts'),'expectedRounds':expected_rounds,'softwareGL':data.get('softwareGL'),
            'physicalDeviceVerified':False,'pairs':[],'allMatchedMedians':{},'comparableMedians':{}}
    hz=data.get('scheduledHz');seconds=data.get('scheduledSeconds')
    if not finite_metric(hz) or hz<=0 or not finite_metric(seconds) or seconds<=0:
        result['gate']='invalid-schedule';return result
    step=1000/hz;target=round(hz*seconds)
    expected={(i,a) for i in range(1,expected_rounds+1) for a in ('baseline','candidate')}
    rows=data.get('samples',[])
    keys=[(r.get('round'),r.get('artifact')) for r in rows]
    result['completeRoundSet']=len(keys)==len(expected) and set(keys)==expected
    result['exactArtifacts']=artifacts_match(data,baseline_revision,baseline_digest,revision,digest)
    def settings_match(key,expected):
        actual=data.get(key)
        if expected is not None:return actual==expected
        return isinstance(actual,dict) and set(actual)=={'baseline','candidate'} and actual['baseline']==actual['candidate']
    result['verifiedRenderSettings']=settings_match('modes',expected_modes) and settings_match('extraQueries',expected_queries)
    result['profile']= {'viewport':data.get('viewport'),'dpr':data.get('dpr'),'host':data.get('host'),
                       'modes':data.get('modes'),'extraQueries':data.get('extraQueries')}
    for i in range(1,expected_rounds+1):
        pair={a:[r for r in rows if r.get('round')==i and r.get('artifact')==a] for a in ('baseline','candidate')}
        reasons=[]
        if any(len(v)!=1 for v in pair.values()):
            result['pairs'].append({'round':i,'uniqueSources':False,'comparable':False,'reasons':['missing or duplicate arm']})
            continue
        b,c=pair['baseline'][0],pair['candidate'][0]
        unique=all(r.get('scheduled')==target==r.get('coalescedSourceCount') and unique_source_cadence(r,target,hz) for r in (b,c))
        if not unique:reasons.append('missing, duplicate or irregular scheduled source inputs')
        if not all(r.get('active') is True and r.get('errors')==[] and all(finite_metric(r.get(k)) for k in METRICS) for r in (b,c)):
            reasons.append('inactive or incomplete measurement')
        bd,cd=b.get('sendDriftP95Ms'),c.get('sendDriftP95Ms')
        if not finite_metric(bd) or not finite_metric(cd) or max(bd,cd)>2*step or abs(bd-cd)>step:
            reasons.append('producer scheduling drift exceeds matched interval limits')
        bn,cn=b.get('browser',{}),c.get('browser',{})
        if not bn.get('version') or not bn.get('renderer') or bn.get('version')!=cn.get('version') or bn.get('renderer')!=cn.get('renderer'):
            reasons.append('browser or renderer metadata mismatch')
        result['pairs'].append({'round':i,'uniqueSources':unique,'comparable':not reasons,
            'producerDriftMs':{'baseline':bd,'candidate':cd},'reasons':reasons,
            'metrics':{k:{'baseline':b.get(k),'candidate':c.get(k)} for k in METRICS}})
    for key,pairs in [('allMatchedMedians',[p for p in result['pairs'] if p.get('uniqueSources')]),('comparableMedians',[p for p in result['pairs'] if p.get('comparable')])]:
        eligible=[p for p in pairs if all(finite_metric(p.get('metrics',{}).get(k,{}).get(a)) for k in METRICS for a in ('baseline','candidate'))]
        result[key]={'count':len(eligible),'metrics':{k:{a:statistics.median([p['metrics'][k][a] for p in eligible]) for a in ('baseline','candidate')} for k in METRICS} if eligible else {}}
    result['gate']='robust-hosted-comparison' if (result['completeRoundSet'] and result['exactArtifacts'] and result['verifiedRenderSettings'] and data.get('softwareGL') is True and result['comparableMedians']['count']>=3) else 'insufficient-comparable-pairs'
    return result

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--input',required=True,type=Path);p.add_argument('--out',required=True,type=Path);p.add_argument('--rounds',required=True,type=int)
    p.add_argument('--baseline-revision',required=True);p.add_argument('--baseline-main-sha256',required=True)
    p.add_argument('--revision',required=True);p.add_argument('--main-sha256',required=True)
    p.add_argument('--baseline-mode');p.add_argument('--candidate-mode');p.add_argument('--baseline-query');p.add_argument('--candidate-query')
    a=p.parse_args()
    expected_modes={'baseline':a.baseline_mode,'candidate':a.candidate_mode} if a.baseline_mode is not None and a.candidate_mode is not None else None
    expected_queries={'baseline':a.baseline_query,'candidate':a.candidate_query} if a.baseline_query is not None and a.candidate_query is not None else None
    if (a.baseline_mode is None)!=(a.candidate_mode is None) or (a.baseline_query is None)!=(a.candidate_query is None):p.error('Specify both expected arms')
    r=summarize(json.loads(a.input.read_text()),a.rounds,a.baseline_revision,a.baseline_main_sha256,a.revision,a.main_sha256,expected_modes,expected_queries)
    a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(r,indent=2)+'\n');print(json.dumps(r,indent=2))
