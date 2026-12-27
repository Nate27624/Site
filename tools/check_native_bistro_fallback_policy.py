"""Verify single presentation ownership across actual GL failure on Windows."""
import argparse,json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
a.out.parent.mkdir(parents=True,exist_ok=True);server=server_for(a.root.resolve())
out={'artifact':artifact(a.root),'physicalDeviceVerified':False,'samples':[]}
STATE="""()=>{const s=document.querySelector('#layered-stage'),k=document.querySelector('#arched-kitchen');return {mode:s?.dataset.sceneV2,kitchen:s?.dataset.kitchenPresentation,failure:s?.sceneV2Stats?.().failure??null,retainedHidden:s?.querySelectorAll('[data-scene-v2-source]').length,world:!!document.querySelector('#realm-v2-scene'),bistro:k?.bistroCompositeStats?.()??null,bistroSurface:!!k?.querySelector('[data-bistro-composite]'),bistroInlineHidden:k?[...k.querySelectorAll('canvas[data-kitchen-part]')].filter(c=>c.style.visibility==='hidden').length:0}}"""
def snap(page,label,row):s=page.evaluate(STATE);row[label]=s;print(label,s,flush=True);return s
def check_flat(s):
    assert s['mode']=='native-fallback' and s['failure'] and s['retainedHidden']==0 and not s['world'] and s['bistro']['members']==s['bistroInlineHidden']==20 and s['bistroSurface'] and not s['bistro']['failed'],s
def check_clear(s):
    assert not s['bistroSurface'] and s['bistroInlineHidden']==0 and s['bistro']['members']==0,s
try:
 with sync_playwright() as pw:
  for label,gl,reduced in [('native',False,'no-preference'),('retained-loss',True,'no-preference'),('native-reduced',False,'reduce')]:
   row={'label':label,'errors':[]};out['samples'].append(row)
   browser=pw.chromium.launch(channel='chrome',**({'args':['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader']} if gl else {}))
   try:
    page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5,reduced_motion=reduced)
    page.on('pageerror',lambda e:row['errors'].append(str(e)))
    mode='scene-v2-sharp-gpu-composite'+('-lab' if gl else '')
    page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render=light&input=frame&kitchenMasonry=baked&batch={mode}&canvas2d=scene&kitchenComposite=flat',wait_until='domcontentloaded',timeout=120000)
    if gl:
     page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='active'",timeout=120000)
     active=snap(page,'active',row);assert active['world'] and active['retainedHidden']>0 and not active['failure'],active;check_clear(active)
     # Real context-loss extension, not a synthetic JavaScript state mutation.
     assert page.evaluate("()=>{const gl=document.querySelector('#realm-v2-scene')?.getContext('webgl2'),ext=gl?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true}")
    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'&&document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'",timeout=120000)
    if reduced=='reduce':
     page.wait_for_timeout(1500);s=snap(page,'reduced',row)
     assert s['retainedHidden']==0 and not s['world'] and s['failure'],s
     if s['bistroSurface']:check_flat(s)
     else:check_clear(s)
    else:
     page.wait_for_function("document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20",timeout=45000)
     check_flat(snap(page,'fallbackFlat',row))
     page.evaluate("document.querySelector('#layered-stage').classList.add('layout-editing')")
     page.wait_for_function("!document.querySelector('#arched-kitchen [data-bistro-composite]')",timeout=10000);check_clear(snap(page,'editor',row))
     page.evaluate("document.querySelector('#layered-stage').classList.remove('layout-editing')")
     page.wait_for_function("document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20",timeout=45000)
     check_flat(snap(page,'editorExited',row))
    assert not row['errors'],row
   except Exception:
    try:snap(page,'failureState',row)
    except Exception:pass
    raise
   finally:browser.close();a.out.write_text(json.dumps(out,indent=2)+'\n')
finally:server.shutdown();server.server_close()
