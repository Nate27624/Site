"""Startup trace for the exact staged static-native runtime.

Measure actual hosted Chrome cold/warm readiness, frame gap timestamps,
network, long tasks and inclusive Chrome trace events. The diagnostic
source map must match exact generated JS bytes; no modified build is run.
Trace overhead means timing is not comparable to uninstrumented acceptance.
"""
import argparse,bisect,gzip,json,platform
from collections import defaultdict
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for,trace_end
from trace_scene import trace_summary,cpu_summary,startup_phase_summary
from benchmark_scene import INIT,stats
P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'instrumented':True,'samples':[]}
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects&measure=static-atlas-early-world&kitchenPresent=early-native-source&batch=scene-v2-static-native&debug=1'
READY="""()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.staticEffectCoordinatorStats?.()?.regions.every(r=>r.members>0)&&s.kitchenPresentationProgress?.earlyDirect===35}"""
TIMELINE="""()=>{window.startupFrameTimes=[];let previous=null;function loop(now){if(previous!==null)window.startupFrameTimes.push([previous,now]);previous=now;requestAnimationFrame(loop)}requestAnimationFrame(loop)}"""
m=json.loads((A.out/'production.js.map').read_text());proof=json.loads((A.out/'source-map-proof.json').read_text());assert proof['main']==R['artifact']['main'] and proof['sha256']==R['artifact']['main_sha256']
MAP='ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/'
def vlq(segment):
 values=[];v=shift=0
 for c in segment:
  n=MAP.index(c);v|=(n&31)<<shift
  if n&32:shift+=5
  else:values.append(-(v>>1) if v&1 else v>>1);v=shift=0
 assert shift==0
 return values
def mappings():
 source=line=col=name=0;out=[]
 for segmentline in m['mappings'].split(';'):
  generated=0;cols=[];locations=[]
  for seg in segmentline.split(','):
   if not seg:continue
   v=vlq(seg);generated+=v[0]
   if len(v)>=4:
    source+=v[1];line+=v[2];col+=v[3]
    if len(v)==5:name+=v[4]
    location=(m['sources'][source],line+1,col)
   else:location=None
   cols.append(generated);locations.append(location)
  out.append((cols,locations))
 return out
mapping=mappings()
def source_location(frame):
 url=frame.get('url','')
 if not url.endswith('/'+proof['main']):return None
 line,col=frame.get('lineNumber',-1),frame.get('columnNumber',-1)
 if not 0<=line<len(mapping):return None
 cols,locations=mapping[line];i=bisect.bisect_right(cols,col)-1
 return locations[i] if i>=0 else None
def authored_cpu(profile):
 nodes={n['id']:n for n in profile.get('nodes',[])};totals=defaultdict(float);places=defaultdict(float)
 for i,us in zip(profile.get('samples',[]),profile.get('timeDeltas',[])):
  f=nodes[i]['callFrame'];l=source_location(f)
  source,lineno,col=l or (f.get('url') or '(native)',f.get('lineNumber',-1)+1,f.get('columnNumber',-1))
  totals[source]+=us/1000;places[(source,lineno,f.get('functionName') or '(anonymous)')]+=us/1000
 return {'files':[{'file':s,'self_ms':round(v,2)} for s,v in sorted(totals.items(),key=lambda x:-x[1])[:30]],
 'locations':[{'file':s,'line':line,'function':f,'self_ms':round(v,2)} for (s,line,f),v in sorted(places.items(),key=lambda x:-x[1])[:40]]}
def sample(page,shape,cache,mode):
 cdp=page.context.new_cdp_session(page);done=[];cdp.on('Tracing.tracingComplete',lambda e:done.append(e['stream']))
 cdp.send('Profiler.enable');cdp.send('Profiler.start')
 cdp.send('Tracing.start',{'categories':'devtools.timeline,blink.user_timing,cc,gpu,viz,disabled-by-default-devtools.timeline.frame','transferMode':'ReturnAsStream'})
 try:
  if cache=='cold':page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY.replace('batch=scene-v2-static-native&', 'batch=scene-v2-static-native-atlas-view&') if mode=='view' else QUERY}',wait_until='domcontentloaded',timeout=120000)
  else:page.reload(wait_until='domcontentloaded',timeout=120000)
  page.wait_for_function(READY,timeout=90000)
  d=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),t=window.__realmTrace;return {elapsed:performance.now(),gaps:t.gaps.slice(),tasks:t.long.slice(),frames:window.startupFrameTimes.slice(),
   marks:performance.getEntriesByType('mark').filter(e=>e.name.startsWith('realm-')).map(e=>({name:e.name,time:e.startTime})),
   resources:performance.getEntriesByType('resource').map(e=>({name:new URL(e.name).pathname,start:e.startTime,end:e.responseEnd,transfer:e.transferSize,encoded:e.encodedBodySize})),
   scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),kitchen:s.kitchenPresentationProgress,room:s.roomProfile,stage:{...s.dataset}}}""")
  assert d['scene']['nativeSelected'] and not d['scene']['failure'] and d['scene']['graphPrepares']==0 and d['owners']['sourceOwners']==52 and d['kitchen']['earlyDirect']==35
  assert sum(r['atlasViews'] for r in d['owners']['regions'])==(39 if mode=='view' else 0),d['owners']
  assert R['artifact']['revision'] in page.locator('script[type=module]').last.get_attribute('src')
 finally:
  cpu=cdp.send('Profiler.stop')['profile'];raw=trace_end(cdp,done,page);cdp.detach()
  stem=f'{shape}-{mode}-{cache}';(A.out/f'{stem}.trace.json.gz').write_bytes(gzip.compress(raw.encode(),mtime=0));(A.out/f'{stem}.cpuprofile.json').write_text(json.dumps(cpu))
 row={'shape':shape,'mode':mode,'cache':cache,'state':d,'frameStats':stats(d['gaps'],d['elapsed']),'phaseTasks':startup_phase_summary(d['marks'],d['tasks'],d['elapsed']),'largestGaps':sorted(d['frames'],key=lambda x:x[0]-x[1])[:12],
 'topInclusive':trace_summary(json.loads(raw)),'jsSelf':cpu_summary(cpu),'authoredSelf':authored_cpu(cpu)}
 R['samples'].append(row);(A.out/'results.json').write_text(json.dumps(R,indent=2)+'\n')
 print(shape,mode,cache,'ready',d['elapsed'],'gaps',row['largestGaps'][:4],'tasks',d['tasks'],'authored',row['authoredSelf']['files'][:8],flush=True)
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome');R['chrome']=b.version;R['gpu']=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
  for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
   for mode in (('bitmap','view') if shape=='high' else ('view','bitmap')):
    page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script('('+INIT+')()');page.add_init_script('('+TIMELINE+')()')
    sample(page,shape,'cold',mode);page.wait_for_timeout(1000);sample(page,shape,'warm',mode);assert not errors,errors;page.close()
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['samples'])==8
