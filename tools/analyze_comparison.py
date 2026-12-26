"""Summarize paired benchmark observations without treating three trials as proof."""
import argparse,json,math,statistics
from pathlib import Path
METRICS=[('all_ready_ms','startup','all_ready_ms',False),('room_ms','startup','room_ms',False),
         ('fcp_ms','startup','fcp_ms',False),('long_tasks','startup','long_tasks',False),
         ('max_startup_gap_ms','startup','max_gap_ms',False),('transfer_bytes','startup','transfer_bytes',False),
         ('idle_fps','idle','fps',True),('idle_p95_ms','idle','p95_ms',False),
         ('pointer_fps','pointer','fps',True),('pointer_p95_ms','pointer','p95_ms',False),
         ('pointer_under_20ms','pointer','under_20ms_fraction',True),
         ('visible_canvas_count','canvases','count',False),('visible_backing_pixels','canvases','pixels',False)]

def value(row,section,key):
    x=row.get(section,{}).get(key)
    return x if isinstance(x,(int,float)) and math.isfinite(x) else None

def analyze(data,baseline='v249'):
    result={'complete':data.get('complete',False),'baseline':baseline,
            'profile':data.get('profile'),'duration_ms':data.get('duration_ms'),
            'rounds_requested':data.get('rounds_requested'),'comparisons':{}}
    if baseline not in data['results']:raise ValueError('Unknown baseline')
    for name,samples in data['results'].items():
        if name==baseline:continue
        result['comparisons'][name]={}
        for cache in ('cold','warm'):
            a={s['round']:s for s in data['results'][baseline] if s['cache']==cache}
            b={s['round']:s for s in samples if s['cache']==cache}
            rounds=sorted(a.keys()&b.keys())
            checked=[s for r in rounds for s in (a[r],b[r])]
            valid=bool(rounds) and all(not s.get('errors') and s['idle']['sample_ok'] and s['pointer']['sample_ok'] for s in checked)
            enough=valid and len(rounds)>=3
            report={'pairs':len(rounds),'sample_quality_ok':valid,'three_paired_observations':enough,'metrics':{}}
            for label,section,key,higher in METRICS:
                pairs=[(value(a[r],section,key),value(b[r],section,key)) for r in rounds]
                pairs=[(x,y) for x,y in pairs if x is not None and y is not None]
                if not pairs:continue
                x,y=zip(*pairs)
                # A warm asset can be exactly zero bytes; avoid division
                # by zero instead of inventing a percent.
                deltas=[(v-u)/u*100*(1 if higher else -1) for u,v in pairs if u!=0]
                observation=statistics.median(deltas) if deltas else None
                direction='inconclusive'
                favorable=sum(d>0 for d in deltas)
                unfavorable=sum(d<0 for d in deltas)
                if enough and len(deltas)>=3 and observation is not None:
                    if observation>=10 and favorable>=math.ceil(len(deltas)*2/3):direction='observed improvement'
                    elif observation<=-10 and unfavorable>=math.ceil(len(deltas)*2/3):direction='observed regression'
                    else:direction='mixed or small'
                report['metrics'][label]={'baseline_median':statistics.median(x),'candidate_median':statistics.median(y),
                    'baseline_range':[min(x),max(x)],'candidate_range':[min(y),max(y)],
                    'paired_percent_better_median':round(observation,2) if observation is not None else None,
                    'paired_percent_better':list(map(lambda d:round(d,2),deltas)),
                    'direction':direction}
            result['comparisons'][name][cache]=report
    return result

def markdown(result):
    out=['# Comparable browser benchmark observations','',
         'Synthetic profile: '+str(result['profile'])+'. This is not physical Windows hardware.',
         'Positive paired change means better; these are descriptive observations, not significance tests.','']
    for name,caches in result['comparisons'].items():
        out += ['## '+name,'']
        for cache,report in caches.items():
            out += [f"### {cache} ({report['pairs']} pairs; {'valid sample windows' if report['sample_quality_ok'] else 'incomplete or invalid samples'})",'',
                    '| Metric | Baseline median | Candidate median | Paired % better | Observation |',
                    '|---|---:|---:|---:|---|']
            for metric,entry in report['metrics'].items():
                pct=entry['paired_percent_better_median']
                out.append(f"| {metric} | {entry['baseline_median']:.2f} | {entry['candidate_median']:.2f} | {pct if pct is not None else 'n/a'} | {entry['direction']} |")
            out.append('')
    return '\n'.join(out)+'\n'

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('comparison',type=Path)
    p.add_argument('--baseline',default='v249');p.add_argument('--output',type=Path,required=True)
    a=p.parse_args();result=analyze(json.loads(a.comparison.read_text()),a.baseline)
    a.output.mkdir(parents=True,exist_ok=True)
    (a.output/'analysis.json').write_text(json.dumps(result,indent=2)+'\n')
    (a.output/'analysis.md').write_text(markdown(result))
    print(markdown(result))
