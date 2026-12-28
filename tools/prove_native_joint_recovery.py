"""Integrated native-static network failure gate: kitchen and two rooms.

Healthy requests are untouched. Inject only exact local immutable assets,
verify bounded attempts and independent restoration through real interaction.
"""
import argparse,io,json,platform
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,diff
from native_device_gate import QUERY
P=argparse.ArgumentParser()
P.add_argument('--root',type=Path,required=True)
P.add_argument('--out',type=Path,required=True)
A=P.parse_args();A.out.mkdir(parents=True,exist_ok=True)
S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'rows':[]}
ROOMS=('library','study')
KITCHEN=('kitchen-present.json','kitchen-present.pack')
IDS=[x['id'] for x in json.loads((Path(__file__).resolve().parents[1]/'assets/layered/static-body-atlas/library.json').read_text())['sourceGeometry']]
STATE="""()=>{const s=document.querySelector('#layered-stage'),rig=window.kitchenRig;return {dataset:{...s.dataset},scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),early:s.kitchenEarlyPrepared,progress:s.kitchenPresentationProgress,foundation:s.foundationLoadStats(),furniture:s.furnitureLoadStats(),images:rig.parts.filter(p=>p.visible&&p.sprite instanceof HTMLImageElement).length,ivyCanvas:rig.byId.get('right-ivy')?.sprite instanceof HTMLCanvasElement}}"""
READY="""terminal=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();
return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&s.kitchenPresentationProgress?.earlyDirect===35&&o?.sourceOwners===52&&o.regions.length===5&&
o.regions.every(r=>terminal&&r.id==='library'?r.members===0&&r.failed&&r.atlasLoad?.status==='failed':r.members>0&&!r.failed&&r.atlasLoad?.status==='ready')}"""
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2))
def shot(p):return Image.open(io.BytesIO(p.screenshot(scale='device',animations='allow',timeout=60000))).convert('RGB')
def run(browser,terminal,w,h,dpr):
    p=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr);p.add_init_script(GATE)
    errors=[];failed=[];counts={k:0 for k in [*KITCHEN,*[r+'.webp' for r in ROOMS]]}
    row={'terminalLibrary':terminal,'shape':[w,h,dpr],'errors':errors,'requestsFailed':failed,'counts':counts,'valid':False};R['rows'].append(row)
    p.on('pageerror',lambda e:errors.append(str(e)))
    p.on('requestfailed',lambda r:failed.append({'url':r.url,'failure':r.failure}))
    try:
        def handle(route):
            name=route.request.url.split('?')[0].rsplit('/',1)[-1]
            counts[name]+=1
            if counts[name]==1 or terminal and name=='library.webp':route.abort('connectionfailed')
            else:route.continue_()
        for name in KITCHEN:p.route('**/'+name+'*',handle)
        for room in ROOMS:p.route('**/static-body-atlas/'+room+'.webp*',handle)
        p.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
        p.wait_for_function(READY,arg=terminal,timeout=60000)
        x=p.evaluate(STATE);row['ready']=x
        assert x['scene']['nativeSelected'] and not x['scene']['failure'] and not x['scene']['graphPrepares'],x
        assert x['images']==35 and x['ivyCanvas'] and x['progress']['encoded']==0 and x['early']['decoded']==35 and not x['dataset'].get('kitchenPreparedFallback'),x
        assert all(t==2 for t in counts.values()),counts
        for q in x['owners']['regions']:
            assert q['atlasLoad']['attempts']==(2 if q['id'] in ROOMS else 1),q
        if terminal:
            assert p.evaluate("""ids=>ids.every(id=>{const e=document.getElementById('layered-'+id);return e&&!e.hidden&&getComputedStyle(e).visibility==='visible'&&e.getBoundingClientRect().width>0})&&!document.querySelector('#offline-library-static-base')""",IDS)
        el=p.locator('#layered-open-journal');rect=el.bounding_box()
        p.mouse.click(rect['x']+rect['width']*.5,rect['y']+rect['height']*.35)
        p.wait_for_function("""()=>{const s=document.querySelector('#layered-stage');return s.staticAtlasLastInteraction?.id==='open-journal'&&performance.now()-s.staticAtlasLastInteraction.time<2000}""",timeout=12000)
        stage=p.locator('#layered-stage');b=stage.bounding_box();anchor=stage.evaluate('s=>s.kitchenStoolSeat(0)')
        p.mouse.click(b['x']+anchor['x']*b['width']/1344,b['y']+anchor['y']*b['height']/756)
        expect(p.locator('#layered-player')).to_have_attribute('data-seat','seated',timeout=10000)
        p.mouse.move(b['x']+480*b['width']/1344,b['y']+382*b['height']/756)
        expect(p.locator('#layered-player')).not_to_have_attribute('data-seat','seated',timeout=10000)
        p.mouse.move(30,30);p.wait_for_timeout(350)
        p.evaluate("document.getAnimations().forEach(a=>a.pause())")
        p.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
        a=shot(p)
        for q in x['owners']['regions']:
            if q['members']:p.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",q['id'])
        p.wait_for_timeout(150);z=shot(p);row['restore']=diff(a,z)
        assert row['restore']['mean']<.25 and row['restore']['fractionAbove10']<.005,row['restore']
        # Expected failures only; don't count socket pressure as success.
        allowed=[*KITCHEN,*[r+'.webp' for r in ROOMS]]
        assert len(failed)==(5 if terminal else 4),failed
        assert all(r['url'].split('?')[0].rsplit('/',1)[-1] in allowed and r['failure']=='net::ERR_CONNECTION_FAILED' for r in failed),failed
        assert not errors,errors
        row['valid']=True
    except Exception as exc:
        row['error']=str(exc)[:6000]
        try:
            row['end']=p.evaluate(STATE)
            p.screenshot(path=str(A.out/f'{w}-{terminal}-failure.png'))
        except Exception:pass
    finally:
        save();print(w,terminal,row['valid'],counts,row.get('restore'),row.get('error','')[:1000],flush=True);p.close()
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(channel='chrome')
        for w,h,dpr in [(1536,791,2.5),(1280,720,2)]:
            for terminal in (False,True):run(b,terminal,w,h,dpr)
        b.close()
finally:S.shutdown();S.server_close()
assert len(R['rows'])==4 and all(q['valid'] for q in R['rows'])
