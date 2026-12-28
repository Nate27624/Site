"""Compare explicit plate registration strategies within the same engine.
Diagnostic only. Never use a variant merely because its mean is lower.
"""
import argparse,json,math,platform
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,capture,diff
from native_device_gate import QUERY,MODE

P=argparse.ArgumentParser()
P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True)
P.add_argument('--engine',choices=['chromium','firefox','webkit'],required=True)
A=P.parse_args();A.out.mkdir(parents=True,exist_ok=True)
S=server_for(A.root.resolve());R={'artifact':artifact(A.root),'engine':A.engine,'host':platform.platform(),'physicalDeviceVerified':False,'rows':[]}
READY="""()=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();
return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&
o.regions.length===5&&s.kitchenPresentationProgress?.earlyDirect===35&&o.regions.every(r=>!r.failed&&r.members>0)&&
o.regions.reduce((n,r)=>n+r.atlasViews,0)===39}"""
STATE="""()=>{const s=document.querySelector('#layered-stage');return {scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),stage:s.getBoundingClientRect().toJSON(),
viewport:[innerWidth,innerHeight,devicePixelRatio],early:s.kitchenPresentationProgress}}"""
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2))
def visit(b,shape,w,h,dpr,mode):
    page=b.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);page.add_init_script(GATE)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    row={'shape':shape,'mode':mode,'errors':errors,'complete':False}
    try:
        profile=MODE+('' if mode=='css' else '-'+mode)
        page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY.replace(MODE,profile)}',wait_until='domcontentloaded',timeout=120000)
        page.wait_for_function(READY,timeout=90000)
        row['before']=page.evaluate(STATE);g=row['before']['scene']
        assert g['mode']==profile and g['nativeSelected'] and not g['failure'] and g['graphPrepares']==0,g
        r=page.locator('#layered-stage').bounding_box()
        page.mouse.move(r['x']+r['width']*.48,r['y']+r['height']*.56)
        page.wait_for_function("!document.querySelector('#layered-player').hidden")
        page.wait_for_timeout(500)
        page.evaluate("document.getAnimations().forEach(a=>a.pause())")
        page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
        stem=shape+'-'+mode
        a=capture(page,A.out,stem+'-presented')
        # All five native source restores, same authored-frame freeze.
        for region in row['before']['owners']['regions']:
            page.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",region['id'])
        page.wait_for_timeout(150)
        z=capture(page,A.out,stem+'-restored')
        row['full']=diff(a,z);row['rooms']={}
        for region in row['before']['owners']['regions']:
            l,t,r,b=region['bounds'];rect=(max(0,math.floor(l*dpr)),max(0,math.floor(t*dpr)),min(a.width,math.ceil(r*dpr)),min(a.height,math.ceil(b*dpr)))
            row['rooms'][region['id']]=diff(a.crop(rect),z.crop(rect))
        row['pass']=row['full']['mean']<.25 and row['full']['fractionAbove10']<.005 and all(x['mean']<3.5 and x['fractionAbove10']<.15 for x in row['rooms'].values())
        assert not errors,errors
        row['complete']=True
    except Exception as e:
        row['error']=str(e)[:8000]
        try:row['end']=page.evaluate(STATE)
        except Exception:pass
    finally:
        R['rows'].append(row);save();page.close()
        print(A.engine,shape,mode,row['complete'],row.get('pass'),row.get('full'),row.get('error'),flush=True)
try:
    with sync_playwright() as pw:
        b=getattr(pw,A.engine).launch();R['browser']=b.version
        for shape,w,h,dpr in [('high',1536,791,2.5),('compact',1280,720,2)]:
            for mode in ('css','raw','physical'):visit(b,shape,w,h,dpr,mode)
        b.close()
finally:S.shutdown();S.server_close()
# Completing a failed visual sample is valuable diagnostic evidence, not a pass.
assert len(R['rows'])==6 and all(r['complete'] for r in R['rows']),[(r['shape'],r['mode'],r.get('error')) for r in R['rows'] if not r['complete']]
