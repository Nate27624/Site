"""Alternate comparable cold/warm Chromium trials across build variants.

One browser process at a time. Reversing order every round reduces warm-host
bias. Store raw gaps summaries and partial results after every trial; do not
manufacture a median or a performance claim from an interrupted comparison.
"""
import argparse,hashlib,json,statistics,subprocess,sys
from pathlib import Path

TOOLS=Path(__file__).resolve().parent

def variant(text):
    label,sep,path=text.partition('=')
    if not sep or not label or not path:raise argparse.ArgumentTypeError('Use LABEL=/absolute/dist?query=value')
    root,_,query=path.partition('?')
    return {'label':label,'root':str(Path(root).resolve()),'query':query}

def build_digest(root):
    root=Path(root)
    h=hashlib.sha256()
    for p in sorted(root.rglob('*')):
        if p.is_file():
            h.update(p.relative_to(root).as_posix().encode()+b"\0")
            h.update(p.read_bytes()+b"\0")
    return h.hexdigest()

def summarize(results):
    def median_values(v):
        return statistics.median(v) if v else None
    groups={}
    for label,samples in results.items():
        groups[label]={}
        for cache in ('cold','warm'):
            rows=[r for r in samples if r['cache']==cache]
            if not rows:continue
            def values(section,key):
                return [r[section][key] for r in rows if isinstance(r.get(section,{}).get(key),(int,float))]
            def median(section,key):
                return median_values(values(section,key))
            groups[label][cache]={'trials':len(rows),'room_ms':median('startup','room_ms'),
                'all_ready_ms':median('startup','all_ready_ms'),'scene_painted_ms':median('startup','scene_painted_ms'),'fcp_ms':median('startup','fcp_ms'),
                'kitchen_rig_ms':median('startup','kitchen_rig_ms'),'kitchen_ready_ms':median('startup','kitchen_ready_ms'),
                'furniture_ready_ms':median('startup','furniture_ready_ms'),
                'resources':median('startup','resources'),'transfer_bytes':median('startup','transfer_bytes'),
                'idle_fps':median('idle','fps'),'idle_p95_ms':median('idle','p95_ms'),
                'pointer_fps':median('pointer','fps'),'pointer_p95_ms':median('pointer','p95_ms'),
                'idle_max_ms':median('idle','max_ms'),'pointer_max_ms':median('pointer','max_ms'),
                'startup_max_gap_ms':median('startup','max_gap_ms'),
                'pointer_events':median_values([r['pointer_events'] for r in rows if 'pointer_events' in r]),
                'pointer_issued':median_values([r['pointer_issued'] for r in rows if isinstance(r.get('pointer_issued'),(int,float))]),
                'pointer_untrusted':median_values([r['pointer_untrusted'] for r in rows if isinstance(r.get('pointer_untrusted'),(int,float))]),
                'scene_check_ms':median_values([r['startup']['scene_check']['check_ms'] for r in rows if r.get('startup',{}).get('scene_check')]),
                'scene_check_max_gap_ms':median_values([r['startup']['scene_check']['max_gap_ms'] for r in rows if r.get('startup',{}).get('scene_check')]),
                'scene_check_long_tasks':median_values([r['startup']['scene_check']['long_tasks'] for r in rows if r.get('startup',{}).get('scene_check')]),
                'scene_check_longest_task_ms':median_values([r['startup']['scene_check']['longest_task_ms'] for r in rows if r.get('startup',{}).get('scene_check')]),
                'settle_check_ms':median_values([r['settled']['check']['check_ms'] for r in rows if r.get('settled',{}).get('check')]),
                'settle_check_max_gap_ms':median_values([r['settled']['check']['max_gap_ms'] for r in rows if r.get('settled',{}).get('check')]),
                'idle_long_tasks':median_values([len(r['idle_long_tasks']) for r in rows if 'idle_long_tasks' in r]),
                'pointer_long_tasks':median_values([len(r['pointer_long_tasks']) for r in rows if 'pointer_long_tasks' in r]),
                'kitchen_presented_ms':median_values(values('settled','kitchen_presented_ms')),
                'canvas_count':median('canvases','count'),'visible_pixels':median('canvases','pixels'),
                'visible_images':median('canvases','images'),'static_snapshots':median('canvases','static_snapshots'),
                'live_batch_members':median('canvases','live_batch_members'),
                'presentation_states':[r.get('canvases',{}).get('kitchen_presentation') for r in rows],
                'parked_pointer_states':[r.get('settled',{}).get('parked_pointer') for r in rows],
                'all_samples_ok':all(r['idle']['sample_ok'] and r['pointer']['sample_ok'] and r.get('pointer_input_ok',True) for r in rows),
                'all_error_free':all(not r['errors'] for r in rows)}
    return groups

def compare(variants,output,profile,rounds,duration,latency_ms=0,download_kbps=0,resume=False,viewport=None,dpr=None,settle_ms=0,settle_kitchen=False,cpu_throttle=1.0,pointer_mode="synthetic",idle_pointer="hidden"):
    from benchmark_scene import cpu_rate,validate_input_protocol
    cpu_throttle=cpu_rate(cpu_throttle)
    validate_input_protocol(pointer_mode,idle_pointer,[profile])
    output.mkdir(parents=True,exist_ok=True)
    variants=[dict(v,digest=build_digest(v['root'])) for v in variants]
    report={'profile':profile,'rounds_requested':rounds,'duration_ms':duration,'latency_ms':latency_ms,'download_kbps':download_kbps,'viewport':viewport,'dpr':dpr,'settle_ms':settle_ms,'settle_kitchen':settle_kitchen,'cpu_throttle':cpu_throttle,'pointer_mode':pointer_mode,'idle_pointer':idle_pointer,'variants':variants,
            'results':{v['label']:[] for v in variants},'complete':False}
    path=output/'comparison.json'
    if resume:
        old=json.loads(path.read_text())
        for key in ('profile','rounds_requested','duration_ms','latency_ms','download_kbps','viewport','dpr','settle_ms','settle_kitchen','cpu_throttle','pointer_mode','idle_pointer'):
            if old.get(key,{'settle_ms':0,'settle_kitchen':False,'cpu_throttle':1.0,'pointer_mode':'synthetic','idle_pointer':'hidden'}.get(key))!=report[key]:raise ValueError(f'Cannot resume: {key} changed')
        def identity(v):return (v['label'],v['query'],v['digest'])
        if [identity(v) for v in old['variants']]!=[identity(v) for v in variants]:
            raise ValueError('Cannot resume: artifact or query changed')
        report['results']=old['results']
        report['environments']=old.get('environments',[])
        # A cold-alone interrupted pair is not comparable to a later machine's warm sample.
        for samples in report['results'].values():
            complete_rounds={r for r in range(1,rounds+1) if {s['cache'] for s in samples if s['round']==r}=={'cold','warm'}}
            samples[:]=[s for s in samples if s['round'] in complete_rounds]
    for round_index in range(rounds):
        ordering=variants if round_index%2==0 else list(reversed(variants))
        for v in ordering:
            if {s['cache'] for s in report['results'][v['label']] if s['round']==round_index+1}=={'cold','warm'}:
                print(f"Round {round_index+1}: {v['label']} already complete",flush=True)
                continue
            folder=output/f"round-{round_index+1}"/v['label']
            command=[sys.executable,str(TOOLS/'benchmark_scene.py'),'--root',v['root'],'--output',str(folder),
                     '--profile',profile,'--trials','1','--duration-ms',str(duration),'--query',v['query'],
                     '--latency-ms',str(latency_ms),'--download-kbps',str(download_kbps),'--settle-ms',str(settle_ms),'--cpu-throttle',str(cpu_throttle),'--pointer-mode',pointer_mode,'--idle-pointer',idle_pointer]
            if settle_kitchen:command.append('--settle-kitchen')
            if viewport:command.extend(['--viewport',viewport])
            if dpr is not None:command.extend(['--dpr',str(dpr)])
            print(f"Round {round_index+1}: {v['label']}",flush=True)
            result=subprocess.run(command,check=False)
            raw=folder/'metrics.json'
            if raw.exists():
                data=json.loads(raw.read_text())
                for sample in data['profiles'].get(profile,[]):
                    report['results'][v['label']].append({'round':round_index+1,**sample})
            if raw.exists():
                report.setdefault('environments',[]).append({'round':round_index+1,'variant':v['label'],**data['environment']})
            report['medians']=summarize(report['results'])
            path.write_text(json.dumps(report,indent=2)+'\n')
            if result.returncode:raise SystemExit(result.returncode)
    report['medians']=summarize(report['results'])
    report['complete']=True
    path.write_text(json.dumps(report,indent=2)+'\n')
    print(json.dumps(report['medians'],indent=2))

if __name__=='__main__':
    from benchmark_scene import cpu_rate
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--variant',action='append',required=True,type=variant)
    p.add_argument('--output',type=Path,required=True)
    p.add_argument('--profile',choices=['windows','desktop','phone'],default='windows')
    p.add_argument('--rounds',type=int,default=3)
    p.add_argument('--duration-ms',type=int,default=15000)
    p.add_argument("--latency-ms",type=int,default=0)
    p.add_argument("--download-kbps",type=int,default=0)
    p.add_argument("--resume",action="store_true")
    p.add_argument("--viewport")
    p.add_argument("--dpr",type=float)
    p.add_argument("--settle-ms",type=int,default=0)
    p.add_argument("--settle-kitchen",action="store_true",help="Compare only fully settled kitchen presentations")
    p.add_argument("--cpu-throttle",type=cpu_rate,default=1.0,help="Synthetic CDP CPU slowdown; not physical-device emulation")
    p.add_argument("--pointer-mode",choices=["synthetic","trusted"],default="synthetic")
    p.add_argument("--idle-pointer",choices=["hidden","parked"],default="hidden")
    args=p.parse_args()
    labels=[v['label'] for v in args.variant]
    if len(labels)<2 or len(labels)!=len(set(labels)) or any(not l.replace('-','').replace('_','').isalnum() for l in labels):
        p.error('Use at least two unique simple variant labels')
    if args.rounds<1 or args.duration_ms<1000 or args.settle_ms<0:p.error('Positive rounds and duration >= 1000ms required')
    from benchmark_scene import validate_input_protocol
    try:validate_input_protocol(args.pointer_mode,args.idle_pointer,[args.profile])
    except ValueError as exc:p.error(str(exc))
    compare(args.variant,args.output,args.profile,args.rounds,args.duration_ms,args.latency_ms,args.download_kbps,args.resume,args.viewport,args.dpr,args.settle_ms,args.settle_kitchen,args.cpu_throttle,args.pointer_mode,args.idle_pointer)
