"""Bounded cache merge: diagnostic only, same exact all-restored c75 art.
Fresh headed ABBA short warm/active, native presentation, deterministic visuals.
No release promotion, no physical-device claim.
"""
import argparse,hashlib,json,os,shutil,subprocess,tempfile
from pathlib import Path
from itertools import pairwise
from PIL import Image
from playwright.sync_api import sync_playwright
from world_active_cpu_diagnostic import generate,blob
from world_fidelity_exact_stages import CAND_STAGE,CAND_JS,CAND_ASSET
from world_noon_stage import verify_stage,manifest_bytes,digest
from world_profile_stamp import stamp_world_profile
from world_fidelity_visual import page,cap,point,STATE,delta,metric
from renderer_acceptance import server_for
from renderer_acceptance_metrics import parse_trace
HERE=Path(__file__).resolve().parent
def exactly(s,a,b):
 assert s.count(a)==1,a
 return s.replace(a,b)
def prepare_runner():
 s=generate()
 s=exactly(s,"import {activeFidelity} from './world_fidelity_active.mjs';","import {activeFidelity,INSTALL} from './_generated_plate_merge_active.mjs';")
 s=exactly(s,"assert(!traceEnabled&&!depthSweep&&process.env.LAB_HEADLESS!=='1');","assert(traceEnabled&&!depthSweep&&process.env.LAB_HEADLESS!=='1');")
 s=exactly(s,"assert.equal(report.bundle,'"+CAND_JS+"');","assert.equal(report.bundle,process.env.REALM_PLATE_MERGE_BUILD);")
 marker=" const before=await Promise.all(tabs.map(t=>state(t)));assert(parked(before));"
 assert s.count(marker)==1
 warm=""" await evalPage(first,INSTALL);
 try{report.warm=await phasePair(first,'single');}
 finally{report.warmRaw=await evalPage(first,'stopFidelityActive()');}
 report.warmMarks=await evalPage(first,"Object.fromEntries(['idle','move'].flatMap(p=>['start','stop'].map(q=>{const k='realm-accept-'+p+'-'+q;return [k,performance.getEntriesByName(k)[0].startTime]})))");
 const warmAfter=await Promise.all(tabs.map(t=>state(t)));
 assert(parked(warmAfter));
 for(let i=1;i<10;i++){assert.equal(before[i].frames,warmAfter[i].frames);assert.equal(before[i].clock,warmAfter[i].clock);}
"""
 s=s.replace(marker,marker+"\n"+warm)
 a=(HERE/'world_fidelity_active.mjs').read_text(encoding='utf8')
 assert blob(a.encode())=='a8ae16595acbd6b956483125753893084f21834f'
 a=exactly(a,'const INSTALL=','export const INSTALL=')
 a=exactly(a,'raw={times:[],work:[],frames:[],events:[]}','raw={times:[],work:[],frames:[],events:[],cacheDraws:[],cachePixels:[]}')
 a=exactly(a,'raw.frames.push(world.frames-n)','raw.frames.push(world.frames-n);raw.cacheDraws.push(world.cacheDraws??-1);raw.cachePixels.push(world.cacheSourcePixels??-1)')
 return s,a
def summarize(raw,ids=None):
 ids=list(range(len(raw['times']))) if ids is None else ids
 assert len(ids)>100 and all(len(raw[k])==len(raw['times']) for k in ('work','frames','cacheDraws','cachePixels'))
 assert all(raw['cacheDraws'][i]>=0 and raw['cachePixels'][i]>=0 for i in ids),'Missing actual cache counters'
 assert sum(raw['frames'][i] for i in ids)>100
 def stats(values):
  a=sorted(values);return {k:a[max(0,__import__('math').ceil(len(a)*p)-1)] for k,p in [('p50',.5),('p95',.95),('p99',.99),('worst',1)]}
 t=[raw['times'][i] for i in ids];work=[raw['work'][i] for i in ids]
 actual=[i for i in ids if raw['frames'][i]>0]
 return {'callbacks':len(ids),'successfulFrames':sum(raw['frames'][i] for i in ids),'work':stats(work),'gap':stats([b-a for a,b in pairwise(t)]),
         'meanCachedDraws':sum(raw['cacheDraws'][i] for i in actual)/len(actual),
         'meanCachedSourcePixels':sum(raw['cachePixels'][i] for i in actual)/len(actual)}
def warm_metrics(raw):
 return {p:summarize(raw['warmRaw'],[i for i,t in enumerate(raw['warmRaw']['times']) if raw['warmMarks'][f'realm-accept-{p}-start']<=t<=raw['warmMarks'][f'realm-accept-{p}-stop']]) for p in ('idle','move')}
def pose_run(browser,url,errors,points):
 ctx,q=page(browser,url,errors);states={};images={}
 def step(label,n=1,move=None,click=None,css_move=None):
  if move:q.mouse.move(*point(*move))
  if click:q.mouse.click(*point(*click))
  if css_move:q.mouse.move(*css_move)
  if n:q.evaluate('n=>advanceFrames(n)',n)
  states[label]=q.evaluate(STATE);images[label]=cap(q)
 try:
  step('initial',0);step('idle',30)
  step('wheel',1,move=(650,350));step('roll',8,move=(680,350))
  step('sofa-depth',20,move=(500,380));step('sky',18,move=(1300,170))
  step('wii-approach',1,click=points['console'])
  x,y=point(*points['console']);step('wii-jitter',15,css_move=(x-17,y))
  step('wii-bowling',150);step('wii-depart',3,move=(650,350))
  step('journal-start',3,click=(590,285));step('journal-mid',50);step('journal-complete',65)
  step('shelf-down-live',15,click=(560,232));step('shelf-down',150)
  step('shelf-restore-live',20,click=(605,227));step('shelf-restored',150)
  step('monitor-click',12,click=(997,328));step('monitor-later',30)
  step('dog-click',18,click=(899,634));step('dog-settled',100,move=(55,60))
  step('mug-approach',3,click=(464,448));x,y=point(464,448)
  step('mug-hold',55,css_move=(x+2,y+1));step('mug-finished',75)
 finally:ctx.close()
 return states,images
def visuals(urls,points,out):
 errors=[];rows=[];strict=True;matched=True
 with sync_playwright() as pw:
  browser=pw.chromium.launch(channel='chrome',headless=False)
  arms={}
  try:
   for name,url in urls.items():
    for full in (False,True):
     arms[(name,full)]=pose_run(browser,url+('&full' if full else ''),errors,points)
   labels=list(arms[('old',True)][0]);assert len(labels)==24
   for label in labels:
    ims={k:v[1][label] for k,v in arms.items()}
    states={k:v[0][label] for k,v in arms.items()}
    fidelity={n:metric(delta(ims[(n,False)],ims[(n,True)])) for n in urls}
    strict &= fidelity['on']['peak']<=5
    comparison={f'{n}/{f}':metric(delta(ims[(n,f)],ims[('old',f)])) for n in ('off','on') for f in (False,True)}
    exact=all(r['peak']==0 for r in comparison.values()) and all(s==states[('old',True)] for s in states.values())
    matched &= exact
    rows.append({'label':label,'strict':fidelity,'comparison':comparison,'statesExact':all(s==states[('old',True)] for s in states.values()),'exact':exact})
    if not exact:delta(ims[('old',False)],ims[('on',False)]).save(out/f'{label}-on-old-diff.png')
  finally:
   for _,images in arms.values():
    for im in images.values():im.close()
   browser.close()
 return {'rows':rows,'strictVisualPass':strict,'matchesOriginalAllPixelsAndStates':matched and not errors,'errors':errors,'releaseGatePass':False}
def main(root,out):
 root=root.resolve();out=out.resolve();out.mkdir(parents=True,exist_ok=True)
 base=verify_stage(root/'candidate',CAND_STAGE);assert base['stage/test/world.js']==CAND_JS
 points=json.loads((root/'points.json').read_text())
 trial=root/'merge-trial';shutil.copytree(root/'candidate'/'stage',trial/'stage')
 bundle=trial/'stage/test/world.js'
 subprocess.run(['node','node_modules/esbuild/bin/esbuild','labs/world/world.js','--bundle','--format=esm','--outfile='+str(bundle)],check=True)
 build,assets=stamp_world_profile(trial/'stage');assert build!=CAND_JS and assets==CAND_ASSET
 (trial/'stage.sha256').write_bytes(manifest_bytes(trial));new=verify_stage(trial)
 assert set(new)==set(base) and {k for k in base if base[k]!=new[k]}=={'stage/test/world.js','stage/test/index.html'}
 stageHash=digest((trial/'stage.sha256').read_bytes())
 report={'stage':{'originalManifest':CAND_STAGE,'originalBuild':CAND_JS,'trialBuild':build,'trialManifest':stageHash,'assets':assets,'files':len(new)},'diagnosticOnly':True,'releaseGatePass':False,'physicalDeviceVerified':False,'order':['off','on','on','off'],'arms':[],'failures':[]}
 def save():(out/'summary.json').write_text(json.dumps(report,indent=2)+'\n')
 runners=[HERE/'_generated_plate_merge_runner.mjs',HERE/'_generated_plate_merge_active.mjs'];assert not any(p.exists() for p in runners)
 try:
  for p,s in zip(runners,prepare_runner()):p.write_bytes(s.encode('utf8'));subprocess.run(['node','--check',str(p)],check=True)
  with tempfile.TemporaryDirectory() as td:
   tmp=Path(td);servers={}
   for name,stage in [('old',root/'candidate'/'stage'),('trial',trial/'stage')]:
    folder=tmp/name;shutil.copytree(stage,folder/'Site'/'p2');servers[name]=server_for(folder)
   urls={'old':f"http://127.0.0.1:{servers['old'].server_port}/Site/p2/test/?",
         'off':f"http://127.0.0.1:{servers['trial'].server_port}/Site/p2/test/?",
         'on':f"http://127.0.0.1:{servers['trial'].server_port}/Site/p2/test/?cache-plate-merge=1"}
   try:
    for i,mode in enumerate(report['order'],1):
     dest=out/f'{i}-{mode}';dest.mkdir();data=dest/'native.json'
     env={**os.environ,'REALM_CPU_DIAGNOSTIC':'trace','REALM_PLATE_MERGE_BUILD':build,'REALM_FIDELITY_POINTS':str(root/'points.json'),'REALM_VIEWPORT':'1536,791,2.5','REALM_TEN_TAB_PROFILE':'long-warm','REALM_PRESENTATION_TRACE':'1','LAB_HEADLESS':'0'}
     for key in ('REALM_DEPTH_PROBES','LAB_NO_SANDBOX'):env.pop(key,None)
     try:
      rc=subprocess.run(['node',str(runners[0]),urls[mode],str(data)],env=env,timeout=180).returncode;assert rc==0 and data.exists()
      raw=json.loads(data.read_text());a=raw['active'];assert raw['passes'] and a['parkedVerified'] and raw['bundle']==build and not raw['headless']
      r={'arm':i,'mode':mode,'active':{k:v for k,v in a.items() if k!='raw'},'warm':warm_metrics(raw),'activeCounters':summarize(a['raw']),'browser':raw['browserMetadata']}
      report['arms'].append(r)
      r['presentation']={}
      for kind,phases in [('single',('idle','move')),('active',('active',))]:
       trace=json.loads((dest/f'native-{kind}-trace.json').read_text())['traceEvents']
       result=parse_trace(trace,phases,primary_phase=phases[0])
       for p in phases:r['presentation'][p]=result[p]
      if not a.get('pass'):report['failures'].append(f'{i}-{mode} active strict callback/interaction failed')
      if any(raw['warm'][p]['sent']<270 for p in ('moving',)):report['failures'].append(f'{i}-{mode} warm motion coverage failed')
      for p,v in r['presentation'].items():
       q=v['presentation'];strict=q['fps']>=58 and q['p95_ms']<=20 and q['p99_ms']<=33.4 and q['worst_ms']<=100 and q['phase_edge_worst_ms']<=100
       if p!='idle':
        inp=v['input_next_presentation_proxy'];strict &= inp.get('samples',0)>=80 and inp.get('p95_ms') is not None and inp['p95_ms']<=50
       if not strict:report['failures'].append(f'{i}-{mode} {p} presentation/input strict failed')
      save()
     except Exception as e:report['failures'].append(f'{i}-{mode}: {e}');save()
    try:
     report['visual']=visuals(urls,points,out)
     if not report['visual']['matchesOriginalAllPixelsAndStates']:report['failures'].append('New visual or state differences')
     if not report['visual']['strictVisualPass']:report['failures'].append('Existing or new strict full-vs-dirty visual failures; no waiver')
    except Exception as e:report['failures'].append('visual exception: '+str(e))
    save()
   finally:
    for server in servers.values():server.shutdown();server.server_close()
 finally:
  for p in runners:p.unlink(missing_ok=True)
 # Pair comparison remains independent of inherited strict red. Require both
 # adjacent pair successes, not average masking. No claim from counters alone.
 pairs=[]
 if len(report['arms'])==4 and all(set(r.get('presentation',{}))=={'idle','move','active'} for r in report['arms']):
  for a,b in ((report['arms'][0],report['arms'][1]),(report['arms'][3],report['arms'][2])):
   pair={}
   for p in ['idle','move','active']:
    x=a['activeCounters'] if p=='active' else a['warm'][p]
    y=b['activeCounters'] if p=='active' else b['warm'][p]
    px=a['presentation'][p]['presentation'];py=b['presentation'][p]['presentation']
    pair[p]={'cachedDrawRatio':y['meanCachedDraws']/max(x['meanCachedDraws'],1e-9),'extraPixelsPerFrame':y['meanCachedSourcePixels']-x['meanCachedSourcePixels'],
             'workP95DeltaMs':y['work']['p95']-x['work']['p95'],'workP99DeltaMs':y['work']['p99']-x['work']['p99'],
             'presentP95DeltaMs':py['p95_ms']-px['p95_ms'],'presentP99DeltaMs':py['p99_ms']-px['p99_ms']}
   pairs.append(pair)
 report['matchedPairs']=pairs
 report['measuredBenefit']=len(pairs)==2 and all(p['move']['cachedDrawRatio']<=.97 and p['move']['workP95DeltaMs']<=-.4 and p['active']['workP95DeltaMs']<=0 and all(v['extraPixelsPerFrame']<=120000 and v['workP99DeltaMs']<=.5 and v['presentP95DeltaMs']<=.5 and v['presentP99DeltaMs']<=1 for v in p.values()) for p in pairs)
 if not report['measuredBenefit']:report['failures'].append('No paired measured render-work benefit or tail/pixel budget regression')
 report['diagnosticPass']=not report['failures'] and len(report['arms'])==4
 save();return 0 if report['diagnosticPass'] else 1
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);a=p.parse_args();raise SystemExit(main(a.root,a.out))
