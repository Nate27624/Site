"""Targeted warm compositor trace, independent of the performance gate.

The detailed categories deliberately add instrumentation overhead. This is
a bottleneck study, not an FPS certification or a physical GPU profile.
"""
from argparse import ArgumentParser
from collections import Counter
from pathlib import Path
import gzip,json,platform
from playwright.sync_api import sync_playwright
from renderer_acceptance import INIT,server_for,artifact,travel,trace_end,mark,stats

DETAIL=['devtools.timeline','blink.user_timing','disabled-by-default-devtools.timeline',
        'disabled-by-default-devtools.timeline.frame','cc','gpu','viz','skia',
        'disabled-by-default-cc.debug','disabled-by-default-skia']

def inspect(events):
    marks={e['name']:e for e in events if e.get('ph')=='I' and e.get('name','').startswith('realm-idle-detail-')}
    a,b=marks['realm-idle-detail-start'],marks['realm-idle-detail-stop']
    pid,tid=a['pid'],a['tid']
    start,stop=a['ts'],b['ts']
    xs=[e for e in events if e.get('ph')=='X' and e.get('dur',0)>0 and
        e['ts']<stop and e['ts']+e['dur']>start]
    def inclusive(x,lo,hi):
        return max(0,min(hi,x['ts']+x['dur'])-max(lo,x['ts']))/1000
    main=Counter()
    for e in xs:
        if e.get('pid')==pid and e.get('tid')==tid:
            main[e['name']]+=inclusive(e,start,stop)
    commits=[e for e in xs if e.get('pid')==pid and e.get('tid')==tid and e.get('name')=='Commit']
    longest=[]
    for c in sorted(commits,key=lambda e:e['dur'],reverse=True)[:8]:
        lo,hi=c['ts'],c['ts']+c['dur']
        nested=Counter()
        for e in xs:
            if e is c or e.get('pid')!=pid or e.get('tid')!=tid:continue
            if lo<=e['ts'] and e['ts']+e['dur']<=hi:
                nested[e['name']]+=e['dur']/1000
        longest.append({'commit_ms':round(c['dur']/1000,2),'thread_ms':round(c.get('tdur',0)/1000,2),
                        'nested_inclusive_ms':{k:round(v,2) for k,v in nested.most_common(20)}})
    threads=Counter()
    for e in xs:
        key=(e.get('pid'),e.get('tid'),e.get('name'))
        if any(q in e.get('name','').lower() for q in ('canvas','commit','raster','layer','transfer','image','skia','draw')):
            threads[key]+=inclusive(e,start,stop)
    return {'duration_ms':round((stop-start)/1000,2),
        'main_inclusive_ms':{k:round(v,2) for k,v in main.most_common(35)},
        'commits':len(commits),'longest_commits':longest,
        'thread_activity_inclusive_ms':[{'pid':k[0],'tid':k[1],'event':k[2],'ms':round(v,2)} for k,v in threads.most_common(40)],
        'note':'Inclusive nested durations overlap; do not sum them as exclusive CPU time.'}

def run(root,out,duration):
    server=server_for(root);out.mkdir(parents=True,exist_ok=True)
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch();context=browser.new_context(viewport={'width':1536,'height':791},device_scale_factor=2.5)
            context.add_init_script(INIT);page=context.new_page()
            errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            url=f'http://127.0.0.1:{server.server_port}/try/'
            for cache in ('cold','warm'):
                page.goto(url,wait_until='domcontentloaded')
                page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=60000)
                rect=page.locator('#layered-stage').bounding_box()
                travel(page,rect,[(.18,.72),(.44,.61),(.68,.54),(.83,.73),(.52,.76),(.23,.42),(.50,.54)],5)
                page.wait_for_timeout(1000)
                if cache=='cold':page.wait_for_timeout(2000)
            cdp=page.context.new_cdp_session(page);available=set(cdp.send('Tracing.getCategories')['categories'])
            selected=[x for x in DETAIL if x in {part for item in available for part in item.split(',')}]
            # Some headless shells report an empty category inventory even
            # though tracing supports the explicit category filter.
            if not selected:selected=DETAIL.copy()
            done=[];cdp.on('Tracing.tracingComplete',lambda e:done.append(e['stream']))
            before=stats(page)
            cdp.send('Tracing.start',{'categories':','.join(selected),'transferMode':'ReturnAsStream'})
            page.evaluate("performance.mark('realm-idle-detail-start')");page.wait_for_timeout(int(duration*1000))
            page.evaluate("performance.mark('realm-idle-detail-stop')")
            raw=trace_end(cdp,done,page);after=stats(page)
            with gzip.open(out/'trace.json.gz','wt') as f:f.write(raw)
            result={'artifact':artifact(root),'browser':browser.version,'os':platform.platform(),'categories':selected,'before':before,'after':after,
                    'errors':errors,'profile':inspect(json.loads(raw)['traceEvents'])}
            (out/'summary.json').write_text(json.dumps(result,indent=2)+'\n')
            print(json.dumps(result['profile'],indent=2))
            context.close();browser.close()
    finally:server.shutdown();server.server_close()

if __name__=='__main__':
    p=ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True)
    p.add_argument('--output',type=Path,required=True);p.add_argument('--duration',type=float,default=4)
    a=p.parse_args();run(a.root.resolve(),a.output,a.duration)
