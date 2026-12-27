"""Diagnostic WebGL command submission and optional nonblocking GPU timer.

Use the exact retained runtime, sampling a bounded number of clear/draw
queries. Never call finish/readPixels, never wait synchronously for query
results, and never equate host submission time with physical scanout.
An unavailable/disjoint GPU timer is reported, not treated as zero.
"""
import argparse,json,math,time,statistics
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True)
p.add_argument('--out',type=Path,required=True);p.add_argument('--seconds',type=float,default=8)
p.add_argument('--chrome-channel')
p.add_argument('--baseline-mode',default='scene-v2-sharp-gpu-composite-lab')
p.add_argument('--candidate-mode',default='scene-v2-sharp-gpu-composite-lab')
p.add_argument('--baseline-query',default='canvas2d=scene');p.add_argument('--candidate-query',default='canvas2d=scene')
a=p.parse_args();assert a.seconds>0
servers={n:server_for(r.resolve()) for n,r in [('baseline',a.baseline),('candidate',a.candidate)]}
result={'artifacts':{n:artifact(r) for n,r in [('baseline',a.baseline),('candidate',a.candidate)]},'softwareGL':True,'diagnosticOnly':True,'samples':[],'browserSamples':[]}
TRACE="""(()=>{const proto=WebGL2RenderingContext.prototype,
 tex=proto.texSubImage2D,clear=proto.clear,draw=proto.drawArraysInstanced,error=proto.getError;
 const states=new WeakMap();let current=null,enabled=false,records=[],errorChecks=[];
 function state(gl){
  if(gl.canvas?.id!=='realm-v2-scene')return null;
  let s=states.get(gl);
  if(!s&&enabled){const ext=gl.getExtension('EXT_disjoint_timer_query_webgl2');s={gl,ext,frame:0,uploadMs:0,uploadCalls:0,clearMs:0,pending:[],active:null,disjoint:0,queryErrors:[]};states.set(gl,s);current=s;}
  return s;
 }
 function poll(s){
  if(!s.ext||!s.pending.length)return;
  const gl=s.gl;
  try{
   const ready=s.pending.filter(p=>gl.getQueryParameter(p.q,gl.QUERY_RESULT_AVAILABLE));
   if(!ready.length)return;
   if(gl.getParameter(s.ext.GPU_DISJOINT_EXT)){
    s.disjoint++;for(const p of s.pending){p.row.gpuDisjoint=true;gl.deleteQuery(p.q);}s.pending=[];return;
   }
   for(const p of ready){p.row.gpuClearDrawMs=gl.getQueryParameter(p.q,gl.QUERY_RESULT)/1e6;gl.deleteQuery(p.q);}
   s.pending=s.pending.filter(p=>!ready.includes(p));
  }catch(e){s.queryErrors.push(String(e));for(const p of s.pending)gl.deleteQuery(p.q);s.pending=[];s.ext=null;}
 }
 proto.getError=function(){
  if(this.canvas?.id!=='realm-v2-scene')return error.call(this);
  const at=performance.now(),code=error.call(this);
  errorChecks.push({at,ms:performance.now()-at,code,active:document.querySelector('#layered-stage')?.dataset.sceneV2==='active',sampling:enabled,frame:states.get(this)?.frame??null});
  return code;
 };
 proto.texSubImage2D=function(...args){
  const s=state(this);if(!enabled||!s)return tex.apply(this,args);
  const start=performance.now(),r=tex.apply(this,args);s.uploadMs+=performance.now()-start;s.uploadCalls++;return r;
 };
 proto.clear=function(...args){
  const s=state(this);if(s)poll(s);
  if(!enabled||!s)return clear.apply(this,args);
  if(s.ext&&s.frame%8===0&&s.pending.length<4&&!s.active){
   try{const q=this.createQuery();if(q){this.beginQuery(s.ext.TIME_ELAPSED_EXT,q);s.active=q;}}catch(e){s.queryErrors.push(String(e));s.ext=null;}
  }
  const start=performance.now(),r=clear.apply(this,args);s.clearMs=performance.now()-start;return r;
 };
 proto.drawArraysInstanced=function(...args){
  const s=state(this);if(!enabled||!s)return draw.apply(this,args);
  const start=performance.now(),r=draw.apply(this,args);
  const row={frame:s.frame++,uploadSubmitMs:s.uploadMs,uploadCalls:s.uploadCalls,clearSubmitMs:s.clearMs,drawSubmitMs:performance.now()-start,instances:args[3],gpuClearDrawMs:null};
  records.push(row);s.uploadMs=s.uploadCalls=s.clearMs=0;
  if(s.active){
   try{this.endQuery(s.ext.TIME_ELAPSED_EXT);s.pending.push({q:s.active,row});}
   catch(e){s.queryErrors.push(String(e));this.deleteQuery(s.active);s.ext=null;}
   s.active=null;
  }
  return r;
 };
 window.startGpuCommandTrace=()=>{records=[];enabled=true;if(current){current.frame=0;current.uploadMs=current.uploadCalls=current.clearMs=0;current.disjoint=0;current.queryErrors=[];}};
 window.endGpuCommandTrace=()=>{enabled=false;};
 window.readGpuCommandTrace=()=>({rows:records,timerAvailable:!!current?.ext,disjoint:current?.disjoint??0,pending:current?.pending.length??0,queryErrors:current?.queryErrors??[],errorChecks:errorChecks.slice()});
})()"""
def p95(seq):return sorted(seq)[math.ceil(len(seq)*.95)-1] if seq else None
try:
 with sync_playwright() as pw:
  for name in ('baseline','candidate'):
   browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],**({'channel':a.chrome_channel} if a.chrome_channel else {}))
   info={'artifact':name,'version':browser.version}
   try:
    gpu=browser.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu'];info.update(renderer=gpu.get('auxAttributes',{}).get('glRenderer'),features=gpu.get('featureStatus'),devices=gpu.get('devices'))
   except Exception as e:info['metadataError']=str(e)
   result['browserSamples'].append(info)
   page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
   page.add_init_script(TRACE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   mode=a.baseline_mode if name=='baseline' else a.candidate_mode
   query=a.baseline_query if name=='baseline' else a.candidate_query
   page.goto(f'http://127.0.0.1:{servers[name].server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={mode}&'+query,wait_until='domcontentloaded',timeout=120000)
   page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=120000)
   rect=page.locator('#layered-stage').bounding_box()
   for phase in ('parked','moving'):
    page.evaluate('startGpuCommandTrace()')
    start=time.monotonic()
    if phase=='parked':page.wait_for_timeout(a.seconds*1000)
    else:
     while time.monotonic()-start<a.seconds:
      t=time.monotonic()-start;page.mouse.move(rect['x']+rect['width']*(.48+.13*math.sin(t*2.6)),rect['y']+rect['height']*(.63+.05*math.sin(t*3.7)));time.sleep(.016)
    page.evaluate('endGpuCommandTrace()');page.wait_for_timeout(1200)
    row=page.evaluate('readGpuCommandTrace()');row.update(artifact=name,phase=phase,errors=errors.copy(),active=page.evaluate("document.querySelector('#layered-stage').sceneV2Stats().active"))
    rows=row['rows'];gpu=[x['gpuClearDrawMs'] for x in rows if x['gpuClearDrawMs'] is not None and not x.get('gpuDisjoint')]
    row.update(summary={'frames':len(rows),'gpuSamples':len(gpu),'gpuMedianMs':statistics.median(gpu) if gpu else None,'gpuP95Ms':p95(gpu),'uploadSubmitP95Ms':p95([x['uploadSubmitMs'] for x in rows]),'drawSubmitP95Ms':p95([x['drawSubmitMs'] for x in rows])})
    result['samples'].append(row);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2));print({k:v for k,v in row.items() if k!='rows'},flush=True)
    assert row['active'] and rows and not errors,row
   browser.close()
finally:
 for s in servers.values():s.shutdown();s.server_close()
