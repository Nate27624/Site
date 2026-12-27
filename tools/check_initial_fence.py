"""Verify hidden first GL validation, native source visibility and safe fallback."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True)
p.add_argument('--chrome-channel');a=p.parse_args()
server=server_for(a.root.resolve())
result={'artifact':artifact(a.root),'softwareGL':True,'samples':[]}
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],**({'channel':a.chrome_channel} if a.chrome_channel else {}))
  for mode in ('actual','delayed','no-fence'):
   page=b.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
   errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
   page.add_init_script("""(()=>{const mode=%s,trace=window.initialFenceProof={fences:[],polls:[],checks:[],forced:0};
    const proto=WebGL2RenderingContext.prototype,fs=proto.fenceSync,wait=proto.clientWaitSync,err=proto.getError;
    const state=gl=>({at:performance.now(),hidden:gl.canvas.hidden,maskCount:document.querySelectorAll('[data-scene-v2-source]').length,state:document.querySelector('#layered-stage')?.dataset.sceneV2??null});
    proto.fenceSync=function(...args){if(this.canvas?.id!=='realm-v2-scene')return fs.apply(this,args);trace.fences.push(state(this));return mode==='no-fence'?null:fs.apply(this,args);};
    proto.clientWaitSync=function(f,flags,timeout){if(this.canvas?.id!=='realm-v2-scene')return wait.call(this,f,flags,timeout);const row=state(this);row.flags=flags;row.timeout=timeout;let status;if(mode==='delayed'&&trace.forced<2){trace.forced++;status=this.TIMEOUT_EXPIRED;}else status=wait.call(this,f,flags,timeout);row.status=status;trace.polls.push(row);return status;};
    proto.getError=function(){const start=performance.now(),code=err.call(this);if(this.canvas?.id==='realm-v2-scene')trace.checks.push({...state(this),ms:performance.now()-start,code});return code;};
   })()"""%json.dumps(mode))
   page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite-lab&canvas2d=scene',wait_until='domcontentloaded',timeout=120000)
   page.wait_for_function("['active','native-fallback'].includes(document.querySelector('#layered-stage')?.dataset.sceneV2)",timeout=120000)
   state=page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),v=s.sceneV2Stats();return {active:v.active,failure:v.failure,phases:v.setupPhases,trace:initialFenceProof,state:s.dataset.sceneV2}}""")
   state.update(mode=mode,errors=errors.copy());result['samples'].append(state);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2));print(state,flush=True)
   assert state['active'] and not state['failure'] and not errors,state
   trace=state['trace'];v=state['phases']['backend']['initialValidation']
   assert v['state']=='ready' and len(trace['fences'])==1 and trace['fences'][0]['hidden'] and trace['fences'][0]['maskCount']==0,state
   if mode=='no-fence':assert v['mode']=='synchronous' and not trace['polls'],state
   else:
    assert v['mode']=='fence' and trace['polls'],state
    assert all(p['hidden'] and p['maskCount']==0 and p['flags']==0 and p['timeout']==0 for p in trace['polls']),state
    if mode=='delayed':assert trace['forced']==2 and v['polls']>=3,state
   r=page.locator('#layered-stage').bounding_box();page.mouse.move(r['x']+r['width']*.51,r['y']+r['height']*.62)
   page.wait_for_function("document.querySelector('#layered-player')&&!document.querySelector('#layered-player').hidden",timeout=15000)
   page.evaluate("document.querySelector('#realm-v2-scene').getContext('webgl2').getExtension('WEBGL_lose_context').loseContext()")
   page.wait_for_function("document.querySelector('#layered-stage').dataset.sceneV2==='native-fallback'",timeout=15000)
   fallback=page.evaluate("()=>({maskCount:document.querySelectorAll('[data-scene-v2-source]').length,target:!!document.querySelector('#realm-v2-scene')})")
   assert fallback=={'maskCount':0,'target':False},fallback
   state['restored']=fallback;a.out.write_text(json.dumps(result,indent=2));page.close()
  b.close()
finally:server.shutdown();server.server_close()
