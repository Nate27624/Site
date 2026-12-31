"""Exact c75 short diagnostic. V8 sampling and devtools tracing are mutually exclusive.
This is attribution only, not release qualification or physical-device verification.
"""
import argparse, collections, hashlib, json, os, shutil, subprocess, sys, tempfile
from pathlib import Path
from renderer_acceptance import server_for
from renderer_acceptance_metrics import parse_trace
from world_fidelity_exact_stages import CAND_STAGE, CAND_JS
from world_noon_stage import verify_stage
HERE=Path(__file__).resolve().parent
BASE_HARNESS='d2e0bf62aeba60fd763c5c45171b8645dde10bf7'
BASE_ACTIVE='a8ae16595acbd6b956483125753893084f21834f'
INJECT=r"""
 const cpuMode=process.env.REALM_CPU_DIAGNOSTIC;
 assert(['off','cpu','trace'].includes(cpuMode),'Unexpected diagnostic mode');
 report.workloadKind='short-native-fidelity-cpu-diagnostic';
 report.releaseGatePass=false;
 report.diagnosticMode=cpuMode;
 report.seed=24681357;
 assert(!traceEnabled&&!depthSweep&&process.env.LAB_HEADLESS!=='1');
 // Initialize nine real background documents, visit all, return to first.
 async function ready(t){await waitFor(async()=>{const s=await state(t);return s.ready&&!s.hidden&&s.frames>3&&s.backing>1},'ready');}
 for(let i=1;i<10;i++){
    const t=await create(true);tabs.push(t);await nav(t);await activate(t);
    await waitFor(()=>visibility(i),'native visibility '+i);await ready(t);
 }
 await activate(first);await waitFor(()=>visibility(0),'native visibility return');await ready(first);
 function parked(s){return s.length===10&&s.every((r,i)=>r.canvases===1&&!r.reduced&&r.frames>2&&r.hidden===(i!==0)&&(i===0?r.ready&&!r.parked&&r.backing>1:r.parked&&r.backing===1));}
 await waitFor(async()=>parked(await Promise.all(tabs.map(t=>state(t)))),'parked tabs');
 await sleep(2000);
 const before=await Promise.all(tabs.map(t=>state(t)));assert(parked(before));
 const points=JSON.parse(readFileSync(process.env.REALM_FIDELITY_POINTS,'utf8'));
 const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
 const response=await fetch(new URL('world.js',url));assert(response.ok);
 report.bundle=hash(Buffer.from(await response.arrayBuffer()));
 assert.equal(report.bundle,'d7a2b6f2e157de436f6c8ed95eeffc232a30b79e6a1022f877d803ef2e3098a0');
 report.anchor={};
 if(cpuMode==='cpu'){
   await send('Profiler.enable',{},first.sessionId);
   await send('Profiler.setSamplingInterval',{interval:2000},first.sessionId);
   report.anchor.startBefore=performance.now();
   await send('Profiler.start',{},first.sessionId);
   report.anchor.startAfter=performance.now();
 }else if(cpuMode==='trace'){
   await send('Tracing.start',{categories:'devtools.timeline,blink.user_timing,disabled-by-default-devtools.timeline,disabled-by-default-devtools.timeline.frame',transferMode:'ReturnAsStream'});
   await evalPage(first,"performance.mark('realm-accept-active-start')");
 }
 report.anchor.activeBefore=performance.now();
 try{report.active=await activeFidelity({send,evalPage,target:first,dims,points,candidate:true})}
 catch(e){report.active={pass:false,error:String(e)}}
 finally{
   report.anchor.activeAfter=performance.now();
   if(cpuMode==='cpu'){
     report.anchor.stopBefore=performance.now();
     const {profile}=await send('Profiler.stop',{},first.sessionId);
     report.anchor.stopAfter=performance.now();
     assert(profile.samples?.length>1000&&profile.samples.length===profile.timeDeltas.length);
     writeFileSync(out.replace(/\.json$/,'')+'-cpu.json',JSON.stringify(profile));
     await send('Profiler.disable',{},first.sessionId);
   }else if(cpuMode==='trace'){
     await evalPage(first,"performance.mark('realm-accept-active-stop')");
     let timer,completion;
     const complete=new Promise((resolve,reject)=>{traceComplete=resolve;timer=setTimeout(()=>reject(Error('Tracing completion timed out')),90000)});
     try{await Promise.all([send('Tracing.end'),complete.then(value=>completion=value)])}
     finally{clearTimeout(timer);traceComplete=null;}
     assert(completion?.stream&&!completion.dataLossOccurred);
     const handle=completion.stream,parts=[];
     while(true){const part=await send('IO.read',{handle});parts.push(part.base64Encoded?Buffer.from(part.data,'base64'):Buffer.from(part.data));if(part.eof)break;}
     await send('IO.close',{handle});
     const names=new Set(['AnimationFrame::Presentation','BeginFrame','DrawFrame','DroppedFrame','EventDispatch','RunTask','Commit','Layerize','Layout','UpdateLayoutTree','Paint','Decode Image','FunctionCall','RasterTask']);
     const events=JSON.parse(Buffer.concat(parts).toString('utf8')).traceEvents.filter(e=>names.has(e.name)||e.name?.startsWith('realm-accept-'));
     writeFileSync(out.replace(/\.json$/,'')+'-trace.json',JSON.stringify({traceEvents:events}));
   }
 }
 const after=await Promise.all(tabs.map(t=>state(t)));assert(parked(after));
 for(let i=1;i<10;i++){assert.equal(before[i].frames,after[i].frames);assert.equal(before[i].clock,after[i].clock);}
 report.active.parkedVerified=true;
 report.parking={before,after};
 report.passes=true; // structural only; action/pacing quality in separate active report
"""
SEED_JS="(()=>{let x=24681357;Math.random=()=>{x=(Math.imul(x,1664525)+1013904223)>>>0;return x/4294967296};})()"
def blob(data):
 return hashlib.sha1(f'blob {len(data)}\0'.encode()+data).hexdigest()
def generate():
 p=HERE/'world_fidelity_ten_tabs.mjs'
 raw=p.read_bytes().replace(b'\r\n',b'\n')
 assert blob(raw)==BASE_HARNESS and blob((HERE/'world_fidelity_active.mjs').read_bytes().replace(b'\r\n',b'\n'))==BASE_ACTIVE,'test harness mismatch'
 s=raw.decode('utf8')
 point="   await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]},sessionId);"
 assert s.count(point)==1
 s=s.replace(point,point+"\n   await send('Page.addScriptToEvaluateOnNewDocument',{source:"+json.dumps(SEED_JS)+"},sessionId);")
 # Only diagnostic path remains in ephemeral runner. Exact activeFidelity helper stays untouched.
 cut=' report.single=await phasePair(first,\'single\');'
 tail='}finally{\n writeFileSync(out,'
 assert s.count(cut)==1 and s.count(tail)==1
 s=s[:s.index(cut)]+INJECT+s[s.index(tail):]
 return s
def summarize_profile(raw,source,active,anchor):
 # V8 CDP timeDeltas are sample elapsed time, not exclusive CPU counters;
 # samples may include native waits or idle. Keep raw nodes and timestamps.
 nodes={n['id']:n for n in raw['nodes']}; parent={}
 for n in nodes.values():
  for child in n.get('children',[]):parent[child]=n['id']
 assert len(raw['samples'])==len(raw['timeDeltas']) and len(raw['samples'])>1000
 sections=[]; lines=source.splitlines()
 for i,l in enumerate(lines):
  if l.startswith('// labs/world/') or l.startswith('// src/'):sections.append((i,l[3:]))
 def section(i):
  return next((n for j,n in reversed(sections) if j<=i),'')
 def category(f):
  name=f.get('functionName','');url=f.get('url','');ln=f.get('lineNumber',-1)
  if not url or not url.endswith('/test/world.js') or ln<0:return None
  sec=section(ln); base=sec.rsplit('/',1)[-1]
  if base=='monitor-motion.js':
   return 'monitor-update' if name in ('update','chart','terminal','mascot','paintSurface','rect2') else 'monitor-submit' if name=='paint' else 'monitor-other'
  if base=='native-small-motion.js':
   if 'puppy' in name.lower() or 377<=ln<=422:return 'dog'
   if 'rocket' in name.lower() or 291<=ln<=314:return 'rocket'
   return 'small-motion-shared'
  if base in ('plate-subrect.js','viewport-plate-cache.js') or name in ('plate','layer'):return 'plate-cache-crop-submit'
  if base in ('depth-occlusion.js','player-drive.js','retained-avatar.js','player-atlas.js') or name in ('drawPlayer','avatarLocator','avatar'):return 'avatar-depth'
  if sec.startswith('src/ui/') or base in ('daily-dive.js','mailbox.js'):return 'UI-mailbox-dive'
  if 'lounge-media' in sec or sec.endswith('/lounge/media.js') or base in ('wii-props.js','wii-motion.js'):return 'Wii-media'
  if 'library' in sec or 'shelf' in sec or 'journal' in sec:return 'library-shelves-journal'
  if 'pond' in sec or name in ('paintTree','waterfall','pondPetals','lantern'):return 'pond-tree-light'
  if base in ('desk-motion.js','mug-motion.js','mugs.js','lounge-cat.js','kitchen-actors.js','orrery-atlas.js','wall-clock.js','printer.js','tab-lifecycle.js','frame-queue.js'):return 'controller-other'
  if name in ('paintBand','render','tick','present'):return 'renderer-general'
  return 'other-world'
 byleaf=collections.Counter(); bystack=collections.Counter(); byexclusive=collections.Counter(); world_samples=0; weight=collections.Counter(); coarse=collections.defaultdict(collections.Counter)
 phases=[(0,1,'normal'),(1,4,'Wii'),(4,5,'depart'),(5,6.8,'journal'),(6.8,9.2,'shelves-down'),(9.2,11,'shelves-restore'),(11,12,'monitor'),(12,13.2,'dog'),(13.2,14.2,'depth'),(14.2,17.7,'mug'),(17.7,19,'mailbox-first'),(19,22,'mailbox-reopen'),(22,24,'Dive'),(24,27,'Dive-close'),(27,35,'movement')]
 # Approximate host-relative phase bins; report bracket and exclude 250ms around boundaries.
 start_est=(anchor['startBefore']+anchor['startAfter'])/2
 active_est=anchor['activeAfter']-active['elapsedMs']
 offset=active_est-start_est
 elapsed=0
 for node_id,delta in zip(raw['samples'],raw['timeDeltas']):
  assert node_id in nodes and isinstance(delta,(int,float)) and delta>=0
  elapsed+=delta; stack=[]; cur=node_id
  while cur in nodes:
   f=nodes[cur]['callFrame'];stack.append(f);cur=parent.get(cur,-1)
  leaf=stack[0]
  identity=f"{leaf.get('functionName','') or '(anonymous)'}@{leaf.get('url','')}:{leaf.get('lineNumber',-1)+1}"
  byleaf[identity]+=delta
  cats=[c for f in stack if (c:=category(f)) is not None]
  if cats:world_samples+=1
  # Prefer most-specific source attribution over generic render wrappers.
  cat=next((c for c in cats if c not in ('other-world','renderer-general','small-motion-shared')),cats[0] if cats else (leaf.get('functionName') or '(unknown native)'))
  byexclusive[cat]+=delta;weight[cat]+=1
  for c in set(cats):bystack[c]+=delta
  t=(elapsed/1000-offset)/1000
  region=next((label for a,b,label in phases if a+.25<t<b-.25),'edge-or-outside')
  coarse[region][cat]+=delta
 assert world_samples>100,'CPU profile lacks exact bundle stack samples'
 return {'samples':len(raw['samples']),'worldSamples':world_samples,'elapsedSampleUs':elapsed,'profileDurationUs':raw['endTime']-raw['startTime'],
         'exclusiveBucketSampleUs':dict(byexclusive.most_common()),'exclusiveBucketCounts':dict(weight),
         'inclusiveStackSampleUs':dict(bystack.most_common()),'topLeafSampleUs':byleaf.most_common(70),
         'positionTicks':[{ 'function':n['callFrame'].get('functionName'), 'lineNumber':n['callFrame'].get('lineNumber'), 'ticks':n.get('positionTicks')} for n in nodes.values() if n.get('positionTicks') and n['callFrame'].get('url','').endswith('/test/world.js')],
         'coarseActionPhaseSampleUs':{k:dict(v.most_common()) for k,v in coarse.items()},
         'approxPhaseAnchor':{'profileStartHostBracketMs':[anchor['startBefore'],anchor['startAfter']],'activeHostBracketMs':[anchor['activeBefore'],anchor['activeAfter']],'estimatedActiveOffsetMs':offset,'excludedBoundaryMs':250},
         'notes':'Stack buckets are elapsed sample weights, not measured exclusive CPU; inclusive stacks overlap; native/GPU work may not be represented. Approximate phase bins are diagnostic only.'}
def main(root,out):
 root=root.resolve();out=out.resolve();out.mkdir(parents=True,exist_ok=True)
 manifest=verify_stage(root/'candidate',CAND_STAGE);assert manifest['stage/test/world.js']==CAND_JS
 provenance=json.loads((root/'provenance.json').read_text())
 assert provenance['candidate']=='c75cf3221d10c9365889d8c5d1638bd71c513ec4' and provenance['candidateBuild']==CAND_JS
 src=(root/'candidate/stage/test/world.js').read_text(encoding='utf8')
 results={'provenance':provenance,'diagnosticOnly':True,'releaseGatePass':False,'physicalDeviceVerified':False,'order':['off','cpu','trace','trace','cpu','off'],'arms':[],'failures':[]}
 def save():(out/'summary.json').write_text(json.dumps(results,indent=2)+'\n')
 # Same directory retains existing relative imports; disposable source outside tracked runtime.
 runner=HERE/'_generated_active_cpu_diagnostic.mjs'
 assert not runner.exists()
 runner.write_bytes(generate().encode('utf8'))
 try:
  subprocess.run(['node','--check',str(runner)],check=True)
  with tempfile.TemporaryDirectory() as td:
   path=Path(td);shutil.copytree(root/'candidate/stage',path/'Site'/'p2');server=server_for(path)
   try:
    url=f'http://127.0.0.1:{server.server_port}/Site/p2/test/?'
    for i,mode in enumerate(results['order'],1):
     dest=out/f'{i}-{mode}';dest.mkdir();data=dest/'native.json'
     env={**os.environ,'REALM_CPU_DIAGNOSTIC':mode,'REALM_FIDELITY_POINTS':str(root/'points.json'),'REALM_VIEWPORT':'1536,791,2.5','REALM_TEN_TAB_PROFILE':'long-warm','REALM_PRESENTATION_TRACE':'0','LAB_HEADLESS':'0'}
     for key in ('REALM_DEPTH_PROBES','LAB_NO_SANDBOX'):env.pop(key,None)
     try:
      rc=subprocess.run(['node',str(runner),url,str(data)],env=env,timeout=150).returncode
      assert rc==0 and data.exists()
      raw=json.loads(data.read_text());a=raw['active']
      assert raw['passes'] and not raw['headless'] and raw['bundle']==CAND_JS and a.get('parkedVerified')
      # Distinguish profiler/pacing overhead from actual missing interactions.
      valid=all(row['pass'] for row in a.get('rows',[])) and len(a.get('rows',[]))==16 and a.get('motion',{}).get('sent',0)>=432 and all(e['trusted'] for e in a['raw']['events']) and sum(e['type']=='pointerdown' for e in a['raw']['events'])>=8 and all(x['lateMs']<=250 for x in a['actions'])
      r={'arm':i,'mode':mode,'validActionEvidence':valid,'browserMetadata':raw['browserMetadata'],'active':{k:v for k,v in a.items() if k!='raw'}}
      results['arms'].append(r)
      if not valid:results['failures'].append(f'{i}-{mode} interaction coverage failed')
      if mode=='cpu':
       prof=json.loads((dest/'native-cpu.json').read_text());r['profile']=summarize_profile(prof,src,a,raw['anchor'])
      elif mode=='trace':
       tr=json.loads((dest/'native-trace.json').read_text())
       r['presentation']=parse_trace(tr['traceEvents'],('active',),primary_phase='active')['active']
      save()
     except Exception as e:
      results['failures'].append(f'{i}-{mode}: {e}');save()
   finally:server.shutdown();server.server_close()
 finally:runner.unlink(missing_ok=True)
 results['diagnosticComplete']=len(results['arms'])==6 and not results['failures']
 save()
 return 0 if results['diagnosticComplete'] else 1
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('root',type=Path);p.add_argument('out',type=Path);a=p.parse_args();raise SystemExit(main(a.root,a.out))
