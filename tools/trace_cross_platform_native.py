"""Matched *instrumented* Chrome startup/idle/movement attribution.
Run the identical exact build and route on each OS. Separate raw trace,
sampled JS attribution (nearest authored caller for native samples), and
timed canvas operations; distinguish all of those from actual physical
device qualification. Include an uninstrumented callback comparison.
"""
import argparse,bisect,gzip,json,platform,time
from collections import defaultdict,Counter
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for,trace_end,travel
from renderer_acceptance_metrics import parse_trace,percentile
from native_device_gate import QUERY,READY

PIN='66848c480d9c'
JS='0401ca1f30390f5bb2726618bea477d0721f99324eb4b4c9ee97f50a15864c4d'
CSS='b61b47d066da850aec4980037f155f28c3331781a24f90beed7647223b529969'
ALPHABET='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
def vlq(seg):
    result=[];v=shift=0
    for c in seg:
        n=ALPHABET.index(c);v|=(n&31)<<shift
        if n&32:shift+=5
        else:result.append(-(v>>1) if v&1 else v>>1);v=shift=0
    assert shift==0
    return result

def map_rows(m):
    source=line=column=name=0;out=[]
    for segmentline in m['mappings'].split(';'):
        generated=0;cols=[];locs=[]
        for seg in segmentline.split(','):
            if not seg:continue
            v=vlq(seg);generated+=v[0]
            if len(v)>=4:
                source+=v[1];line+=v[2];column+=v[3]
                if len(v)==5:name+=v[4]
                loc=(m['sources'][source],line+1,column)
            else:loc=None
            cols.append(generated);locs.append(loc)
        out.append((cols,locs))
    return out

def mapped(frame,mapping,main):
    if not frame.get('url','').endswith('/'+main):return None
    line,col=frame.get('lineNumber',-1),frame.get('columnNumber',-1)
    if not 0<=line<len(mapping):return None
    cols,locs=mapping[line];i=bisect.bisect_right(cols,col)-1
    return locs[i] if i>=0 else None

def cpu_attribution(cpu,mapping,main):
    # Each sample is allocated once to its closest authored stack frame,
    # not to every ancestor. Never equate sampled CPU time with elapsed GPU time.
    nodes={n['id']:n for n in cpu.get('nodes',[])}
    parent={c:n['id'] for n in nodes.values() for c in n.get('children',[])}
    sums=defaultdict(float);nearest=defaultdict(float);native=defaultdict(float);sites=defaultdict(float)
    for ident,us in zip(cpu.get('samples',[]),cpu.get('timeDeltas',[])):
        node=nodes[ident];f=node['callFrame'];loc=mapped(f,mapping,main)
        if loc:sums[loc[0]]+=us/1000
        else:native[(f.get('functionName') or '(anonymous)',f.get('url') or '(native)')]+=us/1000
        at=ident;seen=set()
        while at is not None and at not in seen:
            seen.add(at);af=nodes[at]['callFrame'];p=mapped(af,mapping,main)
            if p:
                nearest[p[0]]+=us/1000;sites[(p[0],p[1],af.get('functionName') or '(anonymous)')]+=us/1000;break
            at=parent.get(at)
        else:nearest['unattributed']+=us/1000
    return dict(samples=len(cpu.get('samples',[])),sampledMs=round(sum(cpu.get('timeDeltas',[]))/1000,2),
      directSelf=[{'file':x,'ms':round(v,2)} for x,v in sorted(sums.items(),key=lambda p:-p[1])[:40]],
      nearestAuthored=[{'file':x,'ms':round(v,2)} for x,v in sorted(nearest.items(),key=lambda p:-p[1])[:40]],
      locations=[{'file':x,'line':l,'function':f,'ms':round(v,2)} for (x,l,f),v in sorted(sites.items(),key=lambda p:-p[1])[:60]],
      nativeSelf=[{'function':f,'url':u,'ms':round(v,2)} for (f,u),v in sorted(native.items(),key=lambda p:-p[1])[:30]])

INIT="""(() => {
 performance.mark('realm-accept-startup-start');
 const q=window.__crossPlatform={frames:[],moves:0,hidden:false,tasks:[],longFrames:[],ops:{},slow:[],phase:'startup'};
 document.addEventListener('visibilitychange',()=>{if(document.hidden)q.hidden=true});
 addEventListener('pointermove',e=>{if(e.isTrusted)q.moves++},{passive:true});
 let last=performance.now();function frame(t){q.frames.push([t,t-last]);last=t;requestAnimationFrame(frame);}requestAnimationFrame(frame);
 for(const [type,key] of [['longtask','tasks'],['long-animation-frame','longFrames']]){
  if(!PerformanceObserver.supportedEntryTypes.includes(type))continue;
  new PerformanceObserver(l=>{for(const e of l.getEntries())q[key].push({t:e.startTime,duration:e.duration,blocking:e.blockingDuration??null,scripts:[...(e.scripts||[])].map(s=>({duration:s.duration,forced:s.forcedStyleAndLayoutDuration,source:s.sourceURL,invoker:s.invokerType}))})}).observe({type,buffered:true});
 }
})()"""
OPS=r"""(() => {
 const q=window.__crossPlatform;
 const lab=(c)=>!c?'unknown':c.id||((c.width===96&&c.height===112)?'player-depth-stencil':(c.width===96&&c.height===136)?'rail-window':(c.width===1&&c.height===1)?'hit-pixel':c.tagName||'detached');
 function hook(proto,name,detail) {
  const orig=proto[name];if(typeof orig!=='function')return;
  proto[name]=function(...a){const start=performance.now();try{return orig.apply(this,a)}finally{
   const dt=performance.now()-start,tag=detail(this,a),key=q.phase+'|'+name+'|'+tag;
   const e=q.ops[key]??={count:0,totalMs:0,maxMs:0,over8:0};e.count++;e.totalMs+=dt;e.maxMs=Math.max(e.maxMs,dt);
   if(dt>8){e.over8++;if(q.slow.length<100)q.slow.push({phase:q.phase,operation:name,tag,ms:dt,stack:new Error().stack?.split('\n').slice(2,8)})}
  }}
 }
 hook(CanvasRenderingContext2D.prototype,'getImageData',(ctx,a)=>lab(ctx.canvas)+':'+a[2]+'x'+a[3]);
 hook(CanvasRenderingContext2D.prototype,'drawImage',(ctx,a)=>lab(a[0])+'->'+lab(ctx.canvas));
 hook(HTMLCanvasElement.prototype,'toDataURL',c=>lab(c));
 hook(HTMLCanvasElement.prototype,'toBlob',c=>lab(c));
 hook(Element.prototype,'getBoundingClientRect',e=>e.id||e.tagName);
})()"""
STATE="""()=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.(),g=s?.sceneV2Stats?.(),q=window.__crossPlatform;
 const p=document.querySelector('#layered-player');return {now:performance.now(),moveCount:q.moves,hidden:q.hidden||document.hidden,revision:document.documentElement.dataset.realmBuild,
  stage:{...s.dataset},scene:g,owners:o,kitchen:s.kitchenPresentationProgress,dimensions:[innerWidth,innerHeight,devicePixelRatio],
  pointer:!!p&&!p.hidden,canvases:s.querySelectorAll('canvas').length}}"""
POINTS=[(.09,.52),(.48,.59),(.42,.78),(.66,.52),(.82,.64),(.78,.25),(.54,.31),(.21,.51),(.48,.59)]
def frames_report(q,start,end):
    gaps=[r[1] for r in q['frames'] if start<=r[0]<end and r[1]>0];tasks=[r for r in q['tasks'] if start<=r['t']<end]
    return dict(durationMs=end-start,callbackFps=round(1000*len(gaps)/(end-start),2),p95=percentile(gaps,.95),worst=max(gaps,default=None),
          longTaskCount=len(tasks),longTaskMs=round(sum(r['duration'] for r in tasks),2))

def trace_costs(events,phases):
    names={(e.get('pid'),e.get('tid')):e.get('args',{}).get('name') for e in events if e.get('ph')=='M' and e.get('name')=='thread_name'}
    processes={e.get('pid'):e.get('args',{}).get('name') for e in events if e.get('ph')=='M' and e.get('name')=='process_name'}
    marks={e['name']:e for e in events if e.get('name','').startswith('realm-accept-') and e.get('ph')=='I'}
    out={}
    for p in phases:
        a=marks['realm-accept-'+p+'-start']['ts'];b=marks['realm-accept-'+p+'-stop']['ts'];sums=defaultdict(float)
        for e in events:
            if e.get('ph')!='X' or not isinstance(e.get('dur'),(int,float)):continue
            t=e['ts'];dt=max(0,min(t+e['dur'],b)-max(t,a))
            if dt:sums[(processes.get(e['pid'],str(e['pid'])),names.get((e['pid'],e['tid']),str(e['tid'])),e['name'])]+=dt/1000
        out[p]=[{'process':x,'thread':y,'event':z,'inclusiveMs':round(v,2)} for (x,y,z),v in sorted(sums.items(),key=lambda r:-r[1])[:60]]
    return out

def run(args):
    args.out.mkdir(parents=True,exist_ok=True);art=artifact(args.root)
    assert (art['revision'],art['main_sha256'],art['style_sha256'])==(PIN,JS,CSS),art
    proof=json.loads((args.out/'source-map-proof.json').read_text());assert proof['sha256']==JS
    mapping=map_rows(json.loads((args.out/'production.js.map').read_text()))
    server=server_for(args.root.resolve());report={'artifact':art,'host':platform.platform(),'physicalDeviceVerified':False,'rows':[]}
    try:
        with sync_playwright() as p:
            for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
                # Reverse instrumentation order by shape. Never compare
                # instrumented absolute FPS with an untraced release gate.
                for instrument in ([False,True] if shape=='high' else [True,False]):
                    b=p.chromium.launch(channel='chrome')
                    try:
                        signature={'chrome':b.version,'gpu':b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']}
                        ctx=b.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr)
                        ctx.add_init_script(INIT+(';'+OPS if instrument else ''))
                        for cache in ('cold','warm'):
                            page=ctx.new_page();errors=[];marks={};cpu={};sent=0
                            page.on('pageerror',lambda e:errors.append(str(e)))
                            page.on('requestfailed',lambda r:errors.append(str(r.failure)+' '+r.url))
                            cdp=ctx.new_cdp_session(page);done=[]
                            cdp.on('Tracing.tracingComplete',lambda e:done.append(e['stream']))
                            stem=f'{shape}-{cache}-'+('attribution' if instrument else 'reference')
                            def begin(phase):
                                if instrument:cdp.send('Profiler.start')
                                if phase!='startup':marks[phase+'-start']=page.evaluate("(p)=>{window.__crossPlatform.phase=p;performance.mark('realm-accept-'+p+'-start');return performance.now()}",phase)
                            def stop(phase):
                                marks[phase+'-stop']=page.evaluate("(p)=>{performance.mark('realm-accept-'+p+'-stop');return performance.now()}",phase)
                                if instrument:
                                    data=cdp.send('Profiler.stop')['profile'];cpu[phase]=cpu_attribution(data,mapping,art['main'])
                                    (args.out/f'{stem}-{phase}.cpuprofile.json').write_text(json.dumps(data))
                            try:
                                if instrument:
                                    cdp.send('Profiler.enable')
                                    cdp.send('Tracing.start',{'categories':'devtools.timeline,blink.user_timing,cc,gpu,viz,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame','transferMode':'ReturnAsStream'})
                                begin('startup');marks['startup-start']=0
                                page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
                                page.wait_for_function(READY,timeout=90000);stop('startup')
                                rect=page.locator('#layered-stage').bounding_box()
                                page.mouse.move(rect['x']+.48*rect['width'],rect['y']+.63*rect['height'])
                                page.wait_for_function("!document.querySelector('#layered-player').hidden")
                                page.wait_for_timeout(1000)
                                begin('idle');page.wait_for_timeout(8000);stop('idle')
                                begin('move');sent=travel(page,rect,POINTS*3,12);stop('move')
                                state=page.evaluate(STATE);q=page.evaluate('window.__crossPlatform')
                                row={'shape':shape,'cache':cache,'instrumented':instrument,'browser':signature,'sent':sent,'state':state,'errors':errors,'cpu':cpu,
                                      'frames':{p:frames_report(q,marks[p+'-start'],marks[p+'-stop']) for p in ('startup','idle','move')},
                                      'observations':q}
                                if instrument:
                                    raw=trace_end(cdp,done,page);events=json.loads(raw)['traceEvents']
                                    (args.out/f'{stem}.trace.json.gz').write_bytes(gzip.compress(raw.encode(),mtime=0))
                                    try:row['presentation']=parse_trace(events,('startup','idle','move'))
                                    except ValueError as err:row['traceError']=str(err)
                                    row['threadCosts']=trace_costs(events,('startup','idle','move'))
                                report['rows'].append(row)
                                print(stem,row['frames'], 'CPU movement',cpu.get('move',{}).get('nearestAuthored',[])[:6],flush=True)
                                assert state['revision']==PIN and state['dimensions']==[w,h,dpr] and not state['hidden'] and state['pointer'] and state['owners']['sourceOwners']==52 and state['scene']['nativeSelected']
                                assert sent>=120 and q['moves']>=100 and not errors,(sent,q['moves'],errors)
                            finally:
                                (args.out/'report.json').write_text(json.dumps(report,indent=2))
                                page.close()
                    finally:b.close()
    finally:server.shutdown();server.server_close()
    assert len(report['rows'])==8,len(report['rows'])
if __name__=='__main__':
    ap=argparse.ArgumentParser(description=__doc__);ap.add_argument('--root',type=Path,required=True);ap.add_argument('--out',type=Path,required=True);run(ap.parse_args())
