"""Descriptive paired analysis of early-input startup trials, not FPS."""
import argparse,json,math,statistics
from pathlib import Path
METRICS=('all_ready_ms','room_ms','first_content_ms','house_ms','furniture_ms',
         'kitchen_rig_ms','kitchen_ready_ms','probe_delay_ms','max_startup_frame_gap_ms',
         'long_tasks','longest_task_ms','transfer_bytes')
def analyze(data,baseline):
    result={'complete':data['complete'],'profile':data['profile'],'baseline':baseline,'latency_ms':data.get('latency_ms',0),'download_kbps':data.get('download_kbps',0),'comparisons':{}}
    if baseline not in data['results']:raise ValueError('Unknown baseline')
    for name,rows in data['results'].items():
        if name==baseline:continue
        result['comparisons'][name]={}
        for cache in ('cold','warm'):
            a={r['round']:r for r in data['results'][baseline] if r['cache']==cache}
            b={r['round']:r for r in rows if r['cache']==cache}
            rounds=sorted(a.keys()&b.keys())
            eligible=[r for r in rounds if not a[r].get('errors') and not b[r].get('errors')]
            summary={'pairs':len(rounds),'error_free_pairs':len(eligible),'metrics':{}}
            for key in METRICS:
                pairs=[(a[r].get(key),b[r].get(key)) for r in eligible]
                pairs=[(x,y) for x,y in pairs if isinstance(x,(int,float)) and isinstance(y,(int,float)) and math.isfinite(x) and math.isfinite(y)]
                if not pairs:continue
                x,y=zip(*pairs);delta=[(u-v)/u*100 for u,v in pairs if u>0]
                median=statistics.median(delta) if delta else None
                direction='inconclusive'
                if len(delta)>=3 and median is not None:
                    if median>=10 and sum(d>0 for d in delta)>=math.ceil(len(delta)*2/3):direction='observed improvement'
                    elif median<=-10 and sum(d<0 for d in delta)>=math.ceil(len(delta)*2/3):direction='observed regression'
                    else:direction='mixed or small'
                summary['metrics'][key]={'baseline_median':statistics.median(x),'candidate_median':statistics.median(y),
                    'baseline_range':[min(x),max(x)],'candidate_range':[min(y),max(y)],
                    'paired_percent_better_median':round(median,2) if median is not None else None,
                    'paired_percent_better':[round(d,2) for d in delta],'direction':direction}
            result['comparisons'][name][cache]=summary
    return result

def markdown(result):
    lines=['# Early-input startup investigation','',
      'Synthetic Linux headless Chromium with a Windows-selected render profile; not physical Windows GPU/FPS.',
      f"Synthetic network: {result['latency_ms']} ms latency, {result['download_kbps'] or 'unlimited'} kbps.",
      'An early pointer move deliberately occurs during startup. Positive paired change means better; these are descriptive observations.',
      'Host load can vary substantially. A single favorable sample is not a release gate.','']
    for name,caches in result['comparisons'].items():
        lines+=['## '+name,'']
        for cache,d in caches.items():
            lines+=[f"### {cache} ({d['error_free_pairs']} error-free pairs)",'',
              '| Metric | Baseline median | Candidate median | Paired % better | Observation |',
              '|---|---:|---:|---:|---|']
            for key,m in d['metrics'].items():
                delta=m['paired_percent_better_median']
                lines.append(f"| {key} | {m['baseline_median']:.1f} | {m['candidate_median']:.1f} | {delta if delta is not None else 'n/a'} | {m['direction']} |")
            lines.append('')
    return '\n'.join(lines)+'\n'
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('comparison',type=Path)
    p.add_argument('--baseline',default='v249');p.add_argument('--output',type=Path,required=True)
    a=p.parse_args();result=analyze(json.loads(a.comparison.read_text()),a.baseline)
    a.output.mkdir(parents=True,exist_ok=True)
    (a.output/'analysis.json').write_text(json.dumps(result,indent=2)+'\n')
    (a.output/'analysis.md').write_text(markdown(result));print(markdown(result))
