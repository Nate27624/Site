"""Paired startup test for parser-time immutable native atlas preloading.

This isolates request scheduling, not animation or renderer differences.
Uses genuine hosted Chrome; network conditions are deliberately controlled.
"""
import argparse,json,platform,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from benchmark_scene import INIT
from native_device_gate import QUERY

P=argparse.ArgumentParser()
P.add_argument('--root',type=Path,required=True)
P.add_argument('--out',type=Path,required=True)
P.add_argument('--latency',type=int,default=0)
A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True)
S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'latency':A.latency,'physicalDeviceVerified':False,'visits':[]}
READY="""()=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&o.regions.length===5&&o.regions.every(r=>r.members>0&&!r.failed)&&o.regions.reduce((n,r)=>n+r.atlasViews,0)===39&&s.kitchenPresentationProgress?.earlyDirect===35}"""
STATE="""()=>{const s=document.querySelector('#layered-stage'),t=window.__realmTrace,mark=name=>performance.getEntriesByName(name)[0]?.startTime??null;
const sheets=performance.getEntriesByType('resource').filter(e=>e.name.includes('/static-body-atlas/')&&e.name.includes('.webp')).map(e=>({name:e.name,initiator:e.initiatorType,start:e.startTime,end:e.responseEnd,transfer:e.transferSize}));
return {dataset:{...s.dataset},foundation:s.foundationLoadStats?.(),furniture:s.furnitureLoadStats?.(),elapsed:performance.now(),scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),early:s.kitchenPresentationProgress,house:mark('realm-house-ready'),room:mark('realm-room-painted'),kitchen:mark('realm-kitchen-ready'),gaps:t.gaps.slice(),long:t.long.slice(),sheets,preloads:[...document.querySelectorAll('link[rel=preload]')].filter(e=>e.href.includes('/static-body-atlas/')).map(e=>e.href),fcp:performance.getEntriesByName('first-contentful-paint')[0]?.startTime??null};}"""
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2))
def visit(b,preload,index):
 c=b.new_context(viewport={'width':1536,'height':791},device_scale_factor=2.5)
 p=c.new_page();p.add_init_script('('+INIT+')()')
 errors=[];failed=[];p.on('pageerror',lambda e:errors.append(str(e)));p.on('requestfailed',lambda r:failed.append({'url':r.url,'failure':r.failure}))
 cdp=c.new_cdp_session(p);cdp.send('Network.enable')
 if A.latency:cdp.send('Network.emulateNetworkConditions',{'offline':False,'latency':A.latency,'downloadThroughput':2500000,'uploadThroughput':1250000})
 row={'preload':preload,'index':index,'valid':False,'startups':[],'errors':errors,'failedRequests':failed};R['visits'].append(row)
 try:
  for cache in ('cold','warm'):
   if cache=='cold':p.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}'+('&preload=static-atlas' if preload else ''),wait_until='domcontentloaded',timeout=120000)
   else:p.reload(wait_until='domcontentloaded',timeout=120000)
   p.wait_for_function(READY,timeout=30000)
   x=p.evaluate(STATE);x['cache']=cache
   assert x['scene']['nativeSelected'] and not x['scene']['failure'] and not x['scene']['graphPrepares'],x
   assert len(x['preloads'])==(5 if preload else 0),x
   assert len({e['name'] for e in x['sheets']})==5,x
   # No duplicate downloads: one resource entry for each immutable sheet.
   assert len(x['sheets'])==5,x
   assert x['house'] is not None,x
   x['maxGap']=max(x['gaps'],default=0);x['maxTask']=max([t['duration'] for t in x['long']]+[0])
   row['startups'].append(x)
   print(index,preload,cache,'house',x['house'],'ready',x['elapsed'],'gap',x['maxGap'],'sheetStart',min(e['start'] for e in x['sheets']),'sheetEnd',max(e['end'] for e in x['sheets']),flush=True)
   save()
  assert not errors,errors
  assert not failed,failed
  row['valid']=True
 except Exception as e:
  row['error']=str(e)[:6000]
  try:row['end']=p.evaluate(STATE)
  except Exception:pass
 finally:save();c.close()
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(channel='chrome')
  for i,mode in enumerate([False,True,True,False]):visit(b,mode,i)
  b.close()
finally:S.shutdown();S.server_close()
assert len(R['visits'])==4 and all(r['valid'] for r in R['visits']),[(r['index'],r.get('error')) for r in R['visits'] if not r['valid']]
for cache in ('cold','warm'):
 for mode in (False,True):
  rows=[s for r in R['visits'] if r['preload']==mode for s in r['startups'] if s['cache']==cache]
  print('median',cache,mode,{k:statistics.median(x[k] for x in rows if x[k] is not None) for k in ('elapsed','house','maxGap','maxTask')},flush=True)
