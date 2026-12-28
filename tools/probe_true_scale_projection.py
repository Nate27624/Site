"""Compare native static registration under genuine Chromium device scale.
No emulated viewport; private temporary browser profile and test extension.
"""
import argparse,io,json,math,platform,tempfile
from pathlib import Path
from PIL import Image
from playwright.sync_api import sync_playwright
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,diff
from native_device_gate import QUERY,MODE

P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'rows':[]}
READY="""()=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();
return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&o.regions.length===5&&
s.kitchenPresentationProgress?.earlyDirect===35&&o.regions.every(r=>!r.failed)&&(innerWidth>=900?o.regions.every(r=>r.members>0)&&
o.regions.reduce((n,r)=>n+r.atlasViews,0)===39:o.regions.every(r=>r.members===0))}"""
STATE="""()=>{const s=document.querySelector('#layered-stage');return {scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),viewport:[innerWidth,innerHeight,devicePixelRatio],stage:s.getBoundingClientRect().toJSON()}}"""
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2))
def verify(p,profile):
    p.wait_for_function(READY,timeout=90000);x=p.evaluate(STATE);g=x['scene']
    assert g['mode']==profile and g['nativeSelected'] and not g['failure'] and not g['graphPrepares'],g
    return x
def zoom(worker,page,factor,base):
    v=worker.evaluate("""async ({url,factor})=>{const target=(await chrome.tabs.query({})).find(t=>t.url===url);
    if(!target||!url.startsWith('http://127.0.0.1:'))throw Error('No loopback probe tab');
    await chrome.tabs.setZoom(target.id,factor);return await chrome.tabs.getZoom(target.id)}""",{'url':page.url,'factor':factor})
    assert abs(v-factor)<.01,v
    page.wait_for_function("({factor,dpr,width})=>Math.abs(devicePixelRatio-dpr*factor)<.04&&Math.abs(innerWidth*factor-width)<8",
                           arg={'factor':factor,'dpr':base['viewport'][2],'width':base['viewport'][0]},timeout=15000)
def screenshot(p):return Image.open(io.BytesIO(p.screenshot(scale='device',animations='allow',timeout=60000))).convert('RGB')
def measure(p,profile,name,keep):
    before=verify(p,profile)
    r=p.locator('#layered-stage').bounding_box();p.mouse.move(r['x']+r['width']*.48,r['y']+r['height']*.57)
    p.wait_for_function("!document.querySelector('#layered-player').hidden");p.wait_for_timeout(450)
    p.evaluate("document.getAnimations().forEach(a=>a.pause())")
    p.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
    a=screenshot(p)
    for q in before['owners']['regions']:p.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",q['id'])
    p.wait_for_timeout(150);b=screenshot(p)
    full=diff(a,b);rooms={};dpr=before['viewport'][2]
    for q in before['owners']['regions']:
        l,t,r,z=q['bounds'];rect=(max(0,math.floor(l*dpr)),max(0,math.floor(t*dpr)),min(a.width,math.ceil(r*dpr)),min(a.height,math.ceil(z*dpr)))
        rooms[q['id']]=diff(a.crop(rect),b.crop(rect))
    if keep:a.save(A.out/(name+'-presented.png'));b.save(A.out/(name+'-restored.png'))
    return {'state':before,'full':full,'rooms':rooms,'pass':full['mean']<.25 and full['fractionAbove10']<.005 and all(v['mean']<3.5 and v['fractionAbove10']<.15 for v in rooms.values())}
def visit(pw,mode):
    row={'mode':mode,'complete':False,'errors':[]};R['rows'].append(row)
    profile=MODE+('' if mode=='css' else '-'+mode)
    with tempfile.TemporaryDirectory() as d:
        d=Path(d);ext=d/'extension';ext.mkdir()
        (ext/'manifest.json').write_text(json.dumps({'manifest_version':3,'name':'Isolated zoom calibration','version':'1.0','permissions':['tabs'],'background':{'service_worker':'worker.js'}}))
        (ext/'worker.js').write_text('chrome.runtime.onInstalled.addListener(()=>{});')
        c=pw.chromium.launch_persistent_context(str(d/'profile'),channel='chromium',headless=True,no_viewport=True,
             args=[f'--disable-extensions-except={ext}',f'--load-extension={ext}','--window-size=1536,900','--force-device-scale-factor=2.5'])
        try:
            worker=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker',timeout=30000)
            c.add_init_script(GATE)
            for seq in ('fresh','roundtrip'):
                p=c.new_page();p.on('pageerror',lambda e:row['errors'].append(str(e)))
                p.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY.replace(MODE,profile)}',wait_until='domcontentloaded',timeout=120000)
                base=verify(p,profile);assert base['viewport'][0]>=900 and abs(base['viewport'][2]-2.5)<.01,base
                if seq=='roundtrip':
                    row['zoomStates']=[]
                    for factor in [1.25,1.5,2,.8,1]:
                        zoom(worker,p,factor,base);row['zoomStates'].append(verify(p,profile))
                row[seq]=measure(p,profile,mode+'-'+seq,seq=='roundtrip')
                print(mode,seq,row[seq]['pass'],row[seq]['full'],flush=True);p.close();save()
            assert not row['errors'],row['errors'];row['complete']=True
        except Exception as e:row['error']=str(e)[:9000]
        finally:c.close();save()
try:
    with sync_playwright() as pw:
        for mode in ('css','raw','physical'):visit(pw,mode)
finally:S.shutdown();S.server_close()
assert len(R['rows'])==3 and all(r['complete'] for r in R['rows']),[(r['mode'],r.get('error')) for r in R['rows'] if not r['complete']]
