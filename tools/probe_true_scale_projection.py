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

P=argparse.ArgumentParser();P.add_argument('--root',type=Path,required=True);P.add_argument('--out',type=Path,required=True);P.add_argument('--scale',type=float,default=2.5);A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True);S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'rows':[]}
READY="""()=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();
return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&o.regions.length===5&&
s.kitchenPresentationProgress?.earlyDirect===35&&o.regions.every(r=>!r.failed)}"""
STATE="""()=>{const s=document.querySelector('#layered-stage');return {scene:s.sceneV2Stats(),owners:s.staticEffectCoordinatorStats(),viewport:[innerWidth,innerHeight,devicePixelRatio],stage:s.getBoundingClientRect().toJSON()}}"""
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2))
def verify(p,profile):
    p.wait_for_function(READY,timeout=90000);x=p.evaluate(STATE);g=x['scene']
    assert g['mode']==profile and g['nativeSelected'] and not g['failure'] and not g['graphPrepares'],g
    return x
# A resize can briefly leave previous registered plates active. They must
# match the current original members, not merely report a nonzero count.
REGION_IDS={name:[r['id'] for r in json.loads((Path(__file__).resolve().parents[1]/'assets/layered/static-body-atlas'/f'{name}.json').read_text())['sourceGeometry']] for name in ('library','greenhouse','study','terrace','workshop')}
SETTLED = """({ids,requireAll})=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();
if(!o||!o.regions.every(r=>!r.failed&&(requireAll?r.members>0:innerWidth<900?r.members===0:true)))return false;
return o.regions.every(r=>{
 const plate=document.querySelector('#offline-'+r.id+'-static-base');
 if(!r.members)return !plate&&ids[r.id].every(id=>{const e=document.getElementById('layered-'+id);return e&&getComputedStyle(e).visibility==='visible'});
 if(!plate||!plate.checkVisibility())return false;
 const q=plate.getBoundingClientRect(),b=r.bounds;
 const originals=ids[r.id].map(id=>document.getElementById('layered-'+id)?.getBoundingClientRect());
 if(originals.some(v=>!v||!v.width||!v.height))return false;
 const extent=[Math.floor(Math.min(...originals.map(v=>v.left))),Math.floor(Math.min(...originals.map(v=>v.top))),
 Math.ceil(Math.max(...originals.map(v=>v.right))),Math.ceil(Math.max(...originals.map(v=>v.bottom)))];
 return b&&Math.max(...extent.map((v,i)=>Math.abs(v-b[i])))<1.5&&Math.max(...[q.left,q.top,q.right,q.bottom].map((v,i)=>Math.abs(v-b[i])))<1.5;
})}"""
def settled(p,profile,require_all=True):
    verify(p,profile)
    p.wait_for_function(SETTLED,arg={'ids':REGION_IDS,'requireAll':require_all},timeout=12000)
    p.wait_for_timeout(1000)
    p.wait_for_function(SETTLED,arg={'ids':REGION_IDS,'requireAll':require_all},timeout=12000)
    return verify(p,profile)
def zoom(worker,page,factor,base):
    v=worker.evaluate("""async ({url,factor})=>{const target=(await chrome.tabs.query({})).find(t=>t.url===url);
    if(!target||!url.startsWith('http://127.0.0.1:'))throw Error('No loopback probe tab');
    await chrome.tabs.setZoom(target.id,factor);return await chrome.tabs.getZoom(target.id)}""",{'url':page.url,'factor':factor})
    assert abs(v-factor)<.01,v
    page.wait_for_function("({factor,dpr,width})=>Math.abs(devicePixelRatio-dpr*factor)<.04&&Math.abs(innerWidth*factor-width)<8",
                           arg={'factor':factor,'dpr':base['viewport'][2],'width':base['viewport'][0]},timeout=15000)
def screenshot(p):return Image.open(io.BytesIO(p.screenshot(scale='device',animations='allow',timeout=60000))).convert('RGB')
def measure(p,profile,name,keep):
    settled(p,profile)
    r=p.locator('#layered-stage').bounding_box();p.mouse.move(r['x']+r['width']*.48,r['y']+r['height']*.57)
    p.wait_for_function("!document.querySelector('#layered-player').hidden");p.wait_for_timeout(450)
    before=settled(p,profile)
    p.evaluate("document.getAnimations().forEach(a=>a.pause())")
    p.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
    assert p.evaluate(SETTLED,{'ids':REGION_IDS,'requireAll':True}),'Static regions inactive or stale at the actual captured pose'
    a=screenshot(p)
    assert p.evaluate(SETTLED,{'ids':REGION_IDS,'requireAll':True}),'Static regions changed during captured pose'
    for q in before['owners']['regions']:p.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",q['id'])
    p.wait_for_timeout(150)
    restored=p.evaluate(STATE)
    assert all(q['members']==0 and q['failed']=='diagnostic native inspection' for q in restored['owners']['regions']),restored
    b=screenshot(p)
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
             args=[f'--disable-extensions-except={ext}',f'--load-extension={ext}','--window-size=1536,900',f'--force-device-scale-factor={A.scale}'])
        try:
            worker=c.service_workers[0] if c.service_workers else c.wait_for_event('serviceworker',timeout=30000)
            c.add_init_script(GATE)
            for seq in ('fresh','roundtrip'):
                p=c.new_page();p.on('pageerror',lambda e:row['errors'].append(str(e)))
                p.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY.replace(MODE,profile)}',wait_until='domcontentloaded',timeout=120000)
                base=verify(p,profile);assert base['viewport'][0]>=900 and abs(base['viewport'][2]-A.scale)<.01,base
                if seq=='roundtrip':
                    row['zoomStates']=[]
                    for factor in [1.25,1.5,2,.8,1]:
                        zoom(worker,p,factor,base)
                        current=settled(p,profile,require_all=(factor==1))
                        row['zoomStates'].append(current)
                row[seq]=measure(p,profile,mode+'-'+seq,True)
                print(mode,seq,row[seq]['pass'],row[seq]['full'],flush=True);p.close();save()
            assert not row['errors'],row['errors'];row['complete']=True
        except Exception as e:
            row['error']=str(e)[:9000]
            try:
                row['failureState']=p.evaluate(STATE)
                screenshot(p).save(A.out/(mode+'-failure.png'))
            except Exception as detail:row['failureCaptureError']=str(detail)[:2000]
        finally:c.close();save()
try:
    with sync_playwright() as pw:
        for mode in ('css','physical'):visit(pw,mode)
finally:S.shutdown();S.server_close()
assert len(R['rows'])==2 and all(r['complete'] for r in R['rows']),[(r['mode'],r.get('error')) for r in R['rows'] if not r['complete']]
