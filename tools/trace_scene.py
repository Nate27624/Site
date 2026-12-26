"""Focused Chromium trace: diagnose main-thread, raster and compositor cost.

Trace instrumentation itself adds overhead. Use benchmark_scene.py for
untraced, comparable FPS and startup measurements.
"""
import argparse,base64,gzip,json,time
from collections import Counter,defaultdict
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from benchmark_scene import Quiet,INIT,WINDOW,stats,complete_scene

def trace_summary(data):
    thread_names={}
    process_names={}
    for event in data.get('traceEvents',[]):
        if event.get('ph')!='M':continue
        name=event.get('args',{}).get('name')
        if event.get('name')=='thread_name': thread_names[(event.get('pid'),event.get('tid'))]=name
        if event.get('name')=='process_name': process_names[event.get('pid')]=name
    totals=defaultdict(float);counts=Counter()
    for event in data.get('traceEvents',[]):
        if event.get('ph')!='X' or not isinstance(event.get('dur'),(int,float)):continue
        key=(process_names.get(event.get('pid'),str(event.get('pid'))),
             thread_names.get((event.get('pid'),event.get('tid')),str(event.get('tid'))),
             event.get('name','unknown'))
        totals[key]+=event['dur']/1000
        counts[key]+=1
    # Complete-event durations are inclusive. Nested entries overlap and
    # must not be added together as an exclusive time budget.
    return [{'process':p,'thread':t,'event':event,'inclusive_ms':round(total,2),
             'count':counts[(p,t,event)]}
            for (p,t,event),total in sorted(totals.items(),key=lambda x:-x[1])[:60]]

def cpu_summary(profile):
    nodes={node['id']:node for node in profile.get('nodes',[])}
    cost=defaultdict(float)
    for sample,delta in zip(profile.get('samples',[]),profile.get('timeDeltas',[])):
        node=nodes.get(sample,{}).get('callFrame',{})
        key=(node.get('functionName') or '(anonymous)',node.get('url') or '(native)',node.get('lineNumber'))
        cost[key]+=delta/1000
    return [{'function':f,'url':url,'line':line,'self_ms':round(total,2)}
            for (f,url,line),total in sorted(cost.items(),key=lambda x:-x[1])[:40]]

def startup_phase_summary(marks, tasks, elapsed):
    """Attribute long-task overlap without counting one task twice."""
    boundaries=[(0.0,'navigation')]
    boundaries.extend(sorted((mark['time'],mark['name']) for mark in marks
                             if 0 < mark['time'] < elapsed))
    boundaries.append((elapsed,'sample-end'))
    return [{'from':name,'to':end_name,'start_ms':start,'end_ms':end,
             'duration_ms':round(end-start,2),
             'long_task_overlap_ms':round(sum(max(0,min(end,t['start']+t['duration'])-max(start,t['start'])) for t in tasks),2)}
            for (start,name),(end,end_name) in zip(boundaries,boundaries[1:])]

def run(root,output,query,profile,scenario,duration,cache='cold',viewport=None,dpr=None):
    output.mkdir(parents=True,exist_ok=True)
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch()
            info=browser.new_browser_cdp_session().send('SystemInfo.getInfo')
            mobile=profile=='phone'
            viewport=viewport or ({'width':390,'height':844} if mobile else {'width':1366,'height':768})
            dpr=dpr if dpr is not None else (2 if mobile else 1)
            context=browser.new_context(viewport=viewport,
                                        is_mobile=mobile,has_touch=mobile,device_scale_factor=dpr)
            if profile=='windows':context.add_init_script("Object.defineProperty(navigator,'platform',{value:'Win32'})")
            context.add_init_script('('+INIT+')()')
            page=context.new_page();errors=[]
            page.on('pageerror',lambda e:errors.append(str(e)))
            cdp=context.new_cdp_session(page)
            completed={}
            cdp.on('Tracing.tracingComplete',lambda event:completed.update(event))
            def begin_trace():
                cdp.send('Performance.enable')
                cdp.send('Profiler.enable');cdp.send('Profiler.start')
                cdp.send('Tracing.start',{'categories':'devtools.timeline,blink,cc,gpu,viz,disabled-by-default-devtools.timeline.frame','transferMode':'ReturnAsStream'})
                return cdp.send('Performance.getMetrics')
            url=f'http://127.0.0.1:{server.server_port}/?view=full&debug=1'+('&'+query.lstrip('&?') if query else '')
            def navigate_ready():
                page.goto(url,wait_until='domcontentloaded',timeout=90000)
                page.wait_for_function("document.querySelector('#layered-stage')?.dataset.roomPainted==='true' && !!document.querySelector('#arched-kitchen [data-kitchen-part=gateway-stonework]')",timeout=120000)
                page.wait_for_function("""()=>document.querySelector('#layered-stage')?.dataset.furnitureReady==='true'||
                    (document.querySelector('#layered-status')?.textContent||'').includes('14/14 scene object layers')""",timeout=120000)
                complete_scene(page)
            if cache=='warm':
                navigate_ready()
                page.goto('about:blank')
            if scenario=='startup':before=begin_trace()
            navigate_ready()
            if scenario=='startup':
                sample=page.evaluate("""()=>({gaps:window.__realmTrace.gaps.slice(),elapsed:performance.now(),
                    tasks:window.__realmTrace.long.slice(),
                    marks:performance.getEntriesByType('mark').filter(m=>m.name.startsWith('realm-')).map(m=>({name:m.name,time:m.startTime})),
                    resources:performance.getEntriesByType('resource').map(r=>({name:new URL(r.name).pathname,initiator:r.initiatorType,
                        start:r.startTime,end:r.responseEnd,transfer:r.transferSize,encoded:r.encodedBodySize,decoded:r.decodedBodySize}))})""")
            else:
                page.wait_for_timeout(1000)
                page.evaluate("()=>{const profile=document.querySelector('#layered-stage')?.roomProfile;if(profile)Object.keys(profile).forEach(k=>delete profile[k])}")
                before=begin_trace()
                sample=page.evaluate(WINDOW,{'duration':duration,'move':scenario=='movement'})
            metrics=cdp.send('Performance.getMetrics')
            cpu=cdp.send('Profiler.stop')['profile']
            cdp.send('Tracing.end')
            deadline=time.monotonic()+30
            while not completed and time.monotonic()<deadline:page.wait_for_timeout(50)
            stream=completed.get('stream')
            if not stream:raise RuntimeError('Chromium trace did not return a stream')
            chunks=[]
            while True:
                part=cdp.send('IO.read',{'handle':stream})
                chunks.append(base64.b64decode(part['data']) if part.get('base64Encoded') else part['data'].encode())
                if part.get('eof'):break
            cdp.send('IO.close',{'handle':stream})
            trace=b''.join(chunks)
            (output/'chromium.trace.json.gz').write_bytes(gzip.compress(trace,mtime=0))
            (output/'javascript.cpuprofile.json').write_text(json.dumps(cpu))
            detail=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');
                const cs=[...s.querySelectorAll('canvas')].filter(c=>!c.hidden&&getComputedStyle(c).visibility!=='hidden');
                return {profile:s.roomProfile,roomScheduler:s.roomScheduler,player:s.playerPerformance?.(),
                    kitchenEffectsMs:document.querySelector('#kitchen-sprites')?.dataset.effectMs,
                    kitchenPaintMs:document.querySelector('#kitchen-sprites')?.dataset.paintMs,
                    canvases:cs.length,pixels:cs.reduce((n,c)=>n+c.width*c.height,0)};}""")
            prior={m['name']:m['value'] for m in before['metrics']}
            report={'revision_root':str(root),'profile':profile,'query':query,'scenario':scenario,'cache':cache,'viewport':viewport,'dpr':dpr,'physical_pixels':round(viewport['width']*viewport['height']*dpr*dpr),'duration_ms':sample['elapsed'] if scenario=='startup' else duration,
                    'chromium':browser.version,'gpu':info.get('gpu',{}).get('featureStatus'),
                    'instrumented_frame_stats':stats(sample['gaps'],sample['elapsed']),
                    'details':detail,'metrics_delta':None if scenario=='startup' else {m['name']:m['value']-prior.get(m['name'],0) for m in metrics['metrics']},
                    'startup_metrics':{m['name']:m['value'] for m in metrics['metrics']} if scenario=='startup' else None,
                    'trace_top_inclusive':trace_summary(json.loads(trace)),'javascript_top_self':cpu_summary(cpu),'errors':errors}
            if scenario=='startup':
                report['startup_marks']=sample['marks'];report['startup_long_tasks']=sample['tasks'];report['startup_resources']=sample['resources']
                report['startup_phases']=startup_phase_summary(sample['marks'],sample['tasks'],sample['elapsed'])
            (output/'report.json').write_text(json.dumps(report,indent=2)+'\n')
            print(json.dumps(report,indent=2))
            assert not errors,errors
            browser.close()
    finally:
        server.shutdown();server.server_close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('--root',type=Path,required=True);p.add_argument('--output',type=Path,required=True)
    p.add_argument('--profile',choices=['desktop','windows','phone'],default='windows')
    p.add_argument('--scenario',choices=['idle','movement','startup'],default='movement')
    p.add_argument('--duration-ms',type=int,default=6000);p.add_argument('--query',default='')
    p.add_argument('--cache',choices=['cold','warm'],default='cold',help='Warm primes the exact same URL in the same context first')
    p.add_argument('--viewport',help='CSS WIDTHxHEIGHT to match a device report')
    p.add_argument('--dpr',type=float,help='Device pixel ratio for synthetic reproduction')
    a=p.parse_args();viewport=None
    if a.viewport:
        try:width,height=map(int,a.viewport.lower().split('x'))
        except ValueError:p.error('Viewport must be WIDTHxHEIGHT')
        if min(width,height)<1:p.error('Viewport dimensions must be positive')
        viewport={'width':width,'height':height}
    if a.dpr is not None and (not a.dpr>0 or a.dpr==float('inf')):p.error('DPR must be finite and positive')
    run(a.root.resolve(),a.output,a.query,a.profile,a.scenario,a.duration_ms,a.cache,viewport,a.dpr)
