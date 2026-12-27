"""Compare exact artifacts by equal presented draw counts, not simulator FPS claims."""
import argparse,json,math,statistics,time,platform
from pathlib import Path
from playwright.sync_api import sync_playwright,TimeoutError as BrowserTimeout
from renderer_acceptance import server_for,artifact
p=argparse.ArgumentParser();p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True);p.add_argument('--out',type=Path,required=True);p.add_argument('--rounds',type=int,default=2);p.add_argument('--draws',type=int,default=40);p.add_argument('--seconds',type=float,help='Use matched wall-time windows instead of equal GPU draw counts');p.add_argument('--baseline-mode',default='scene-v2-sharp-gpu-composite-lab');p.add_argument('--candidate-mode',default='scene-v2-sharp-gpu-composite-lab');p.add_argument('--baseline-query',default='');p.add_argument('--candidate-query',default='');p.add_argument('--candidate-hide-native-flow',action='store_true',help='Diagnostic only: isolate native CSS overlay compositor cost; never a release variant');p.add_argument('--viewport',nargs=2,type=int,default=[1536,791]);p.add_argument('--dpr',type=float,default=2.5);p.add_argument('--chrome-channel',help='Explicit installed browser channel, e.g. chrome');p.add_argument('--room-counts',action='store_true',help='Record independent source-paint cadence under matched debug routes');p.add_argument('--candidate-context-role',choices=('scene','bistro'),help='Test-only actual Canvas2D backing override on the unselected scene/bistro role; not a runtime change');a=p.parse_args();servers={k:server_for(v.resolve()) for k,v in [('baseline',a.baseline),('candidate',a.candidate)]};result={'artifacts':{'baseline':artifact(a.baseline),'candidate':artifact(a.candidate)},'softwareGL':True,'viewport':a.viewport,'dpr':a.dpr,'drawsTarget':None if a.seconds else a.draws,'seconds':a.seconds,'modes':{'baseline':a.baseline_mode,'candidate':a.candidate_mode},'extraQueries':{'baseline':a.baseline_query,'candidate':a.candidate_query},'candidateHideNativeFlowDiagnostic':a.candidate_hide_native_flow,'candidateContextRoleDiagnostic':a.candidate_context_role,'samples':[],'host':{'platform':platform.platform(),'machine':platform.machine(),'browserChannel':a.chrome_channel},'browserSamples':[]}
init='''(()=>{window.__workloadFrames={gaps:[],last:0,input:[]};window.addEventListener('pointermove',e=>{if(e.isTrusted)__workloadFrames.input.push(Math.max(0,performance.now()-e.timeStamp));},true);requestAnimationFrame(function tick(t){if(__workloadFrames.last)__workloadFrames.gaps.push(t-__workloadFrames.last);__workloadFrames.last=t;requestAnimationFrame(tick)});})()'''
def state(page):return page.evaluate("document.querySelector('#layered-stage').sceneV2Stats()")
def room_state(page):
 return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),paint=Object.fromEntries(Object.entries(s.roomProfile??{}).map(([id,v])=>[id,{native:v.n||0,direct:0}]));for(const [i,c] of [...s.querySelectorAll('canvas')].entries()){if(!c.retainedMotionStats)continue;const id=c.id?.replace(/^layered-/,'')||c.dataset.motion||'canvas-'+i,v=c.retainedMotionStats();const row=paint[id]??={native:0,direct:0};row.direct=v.directFrames||0;}return {paint,scheduler:s.roomScheduler??{}}}""")

def run_phase(page,phase):
 page.evaluate('__workloadFrames.gaps=[];__workloadFrames.input=[];__workloadFrames.last=0');before=state(page);room_before=room_state(page) if a.room_counts else None;started=time.monotonic();sent=0
 if phase=='parked' and a.seconds:page.wait_for_timeout(a.seconds*1000)
 elif phase=='parked':page.wait_for_function('n=>document.querySelector(\'#layered-stage\').sceneV2Stats().drawCalls>=n',arg=before['drawCalls']+a.draws,timeout=90000,polling=100)
 else:
  r=page.locator('#layered-stage').bounding_box();end=before['drawCalls'];deadline=started+(a.seconds or 90)
  while (a.seconds or end<before['drawCalls']+a.draws) and time.monotonic()<deadline:
   t=time.monotonic()-started;page.mouse.move(r['x']+r['width']*(.48+.13*math.sin(t*2.6)),r['y']+r['height']*(.63+.05*math.sin(t*3.7)));sent+=1
   if sent%5==0:end=state(page)['drawCalls']
   time.sleep(.016)
 after=state(page);elapsed=(time.monotonic()-started)*1000;room_after=room_state(page) if a.room_counts else None;trace=page.evaluate('__workloadFrames');gaps=trace['gaps'];inputs=trace['input'];draws=after['drawCalls']-before['drawCalls'];delta=lambda k:after[k]-before[k];reg_delta=lambda k:after['registry'].get(k,0)-before['registry'].get(k,0);ret_delta=lambda k:after['retained'].get(k,0)-before['retained'].get(k,0)
 pace=after.get('pacing') or {};prev=before.get('pacing') or {};pdelta=lambda k:pace.get(k,0)-prev.get(k,0)
 world=after.get('worldDamage') or {};prior_world=before.get('worldDamage') or {};wdelta=lambda k:world.get(k,0)-prior_world.get(k,0)
 row={'phase':phase,'draws':draws,'drawsPerSecond':draws*1000/elapsed,'callbackCount':len(gaps),'elapsedMs':elapsed,'hostMoves':sent,'inputCount':len(inputs),'inputP95Ms':sorted(inputs)[math.ceil(len(inputs)*.95)-1] if inputs else None,'gpuBusySkips':pdelta('gpuBusySkips'),'gpuFencesCompleted':pdelta('fencesCompleted'),'worldDamagePixelsPerDraw':wdelta('damagePixels')/draws if world.get('enabled') else None,'worldScissorsPerDraw':wdelta('scissorDraws')/draws if world.get('enabled') else None,'worldDamageClearsPerDraw':wdelta('damageClears')/draws if world.get('enabled') else None,'partialWorldDraws':wdelta('partialFrames'),'worldBlits':wdelta('blits'),'callbackMedianMs':statistics.median(gaps) if gaps else None,'callbackP95Ms':sorted(gaps)[math.ceil(len(gaps)*.95)-1] if gaps else None,'uploadPixelsPerDraw':delta('uploadPixels')/draws,'uploadsPerDraw':delta('uploads')/draws,'layoutReadsPerDraw':reg_delta('layoutReads')/draws,'geometryReadsPerDraw':reg_delta('reads')/draws,'vertexBytesPerDraw':ret_delta('vertexBytes')/draws,'partialRegionsPerDraw':ret_delta('partialUploads')/draws,'textureCommandsPerDraw':ret_delta('textureCommands')/draws if 'textureCommands' in after['retained'] else None,'uploadSubmitMsPerDraw':ret_delta('uploadSubmitMs')/draws if 'uploadSubmitMs' in after['retained'] else None,'backendSubmitMsPerDraw':(after['meanMs']*after['frames']-before['meanMs']*before['frames'])/draws,'active':after['active'],'fallback':after['failure'],'graphPrepares':after['graphPrepares'],'atlasPixels':after['atlasPixels'],'cropCount':after.get('cropCount',0),'croppedPixels':after.get('croppedPixels',0),'alphaClipped':after['registry'].get('alphaClipped',[]),'worldEnvelope':after.get('worldEnvelope'),'worldEnvelopeGuardFallbacks':after.get('worldEnvelopeGuardFallbacks')}
 if room_before is not None:
  row['roomRates']={id:(sum(v.values())-sum(room_before['paint'].get(id,{}).values()))*1000/elapsed for id,v in room_after['paint'].items()};row['roomScheduler']=room_after['scheduler']
 return row
try:
 with sync_playwright() as pw:
  for round_ in range(a.rounds):
   for name in (['baseline','candidate'] if round_%2==0 else ['candidate','baseline']):
    b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],**({'channel':a.chrome_channel} if a.chrome_channel else {}));info={'round':round_+1,'artifact':name,'version':b.version}
    try:
     g=b.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu'];info.update(renderer=g.get('auxAttributes',{}).get('glRenderer'),features=g.get('featureStatus'),devices=g.get('devices'))
    except Exception as e:info['metadataError']=str(e)
    result['browserSamples'].append(info);page=b.new_page(viewport={'width':a.viewport[0],'height':a.viewport[1]},device_scale_factor=a.dpr);page.add_init_script(init);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    if name=='candidate' and a.candidate_context_role:
     # Preserve staged bytes and all authoring provenance; emulate the
     # unselected scene/bistro backing on first context acquisition only.
     # Detached explicit CPU/readback callers are not changed.
     page.add_init_script('''(()=>{const selected=%s,old=HTMLCanvasElement.prototype.getContext,seen=new WeakSet(),overrides=window.roleContextOverride={selected,changed:0};
       HTMLCanvasElement.prototype.getContext=function(kind,options){
        if(kind==='2d'&&!seen.has(this)){
         seen.add(this);
         const role=this.id?.startsWith('layered-')||this.classList?.contains('realm-sprite')?'scene':Object.hasOwn(this.dataset||{},'kitchenPart')||this.atlasBox?'bistro':'detached';
         if(role!=='detached'&&role!==selected&&options?.willReadFrequently===true){overrides.changed++;return old.call(this,kind,{...options,willReadFrequently:false});}
        }
        return old.call(this,kind,options);
       };
      })()''' % json.dumps(a.candidate_context_role))
    mode=a.baseline_mode if name=='baseline' else a.candidate_mode;query=a.baseline_query if name=='baseline' else a.candidate_query;query+=('&' if query else '')+'debug=1' if a.room_counts else ''
    console=[];failed=[]
    page.on('console',lambda m:console.append({'type':m.type,'text':m.text[:1000]}) if m.type in ('error','warning') and len(console)<30 else None)
    page.on('requestfailed',lambda r:failed.append({'url':r.url,'failure':r.failure}) if len(failed)<30 else None)
    try:
     page.goto(f'http://127.0.0.1:{servers[name].server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={mode}'+('&'+query.lstrip('&?') if query else ''),wait_until='domcontentloaded',timeout=120000)
     page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
    except BrowserTimeout as exc:
     # Preserve failure evidence, never count this as a measured arm.
     failure={'round':round_+1,'artifact':name,'error':str(exc),'pageErrors':errors.copy(),'console':console.copy(),'failedRequests':failed.copy(),'url':page.url}
     result.setdefault('startupFailures',[]).append(failure)
     a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2))
     try:
      failure['state']=page.locator('#layered-stage').evaluate("""s=>({dataset:{...s.dataset},stats:s.sceneV2Stats?.()??null,now:performance.now(),marks:performance.getEntriesByType('mark').map(m=>[m.name,m.startTime]),readyState:document.readyState})""",timeout=2500)
     except Exception as state_error:failure['stateError']=str(state_error)
     a.out.write_text(json.dumps(result,indent=2));print(failure,flush=True)
     raise
    if name=='candidate' and a.candidate_hide_native_flow:page.evaluate("document.querySelector('#layered-water-flow').style.visibility='hidden'")
    startup=page.evaluate("()=>{const s=document.querySelector('#layered-stage'),mark=n=>performance.getEntriesByName(n).at(-1)?.startTime??null;return {gpuReady:s.sceneV2Stats().readyAt,scenePainted:mark('realm-scene-painted'),kitchenPresented:mark('realm-kitchen-presented'),kitchenState:s.dataset.kitchenPresentation,setupPhases:s.sceneV2Stats().setupPhases??null,contexts:s.canvasContextStats?.()??null,roleOverride:window.roleContextOverride??null}}");r=page.locator('#layered-stage').bounding_box();page.mouse.move(r['x']+r['width']*.59,r['y']+r['height']*.64);page.wait_for_timeout(500)
    for phase in ('parked','moving'):
     row={'round':round_+1,'artifact':name,'startup':startup,**run_phase(page,phase),'errors':errors.copy()};result['samples'].append(row);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2));print(row,flush=True);assert row['draws']>=(1 if a.seconds else a.draws) and row['active'] and not row['fallback'] and not errors,row
    b.close()
finally:
 for s in servers.values():s.shutdown();s.server_close()
 for name in ('baseline','candidate'):
  for phase in ('parked','moving'):
   rows=[r for r in result['samples'] if r['artifact']==name and r['phase']==phase];print(name,phase,{k:round(statistics.median(r[k] for r in rows),2) for k in ['uploadPixelsPerDraw','layoutReadsPerDraw','vertexBytesPerDraw','callbackMedianMs','callbackP95Ms']} if rows else 'empty',flush=True)
