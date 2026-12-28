"""Native-static cross-engine correctness and responsive owner lifecycle proof.
This is not a hardware performance test or actual Safari/iPhone certification.
"""
import argparse,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,capture,diff
from native_device_gate import QUERY,MODE

P=argparse.ArgumentParser()
P.add_argument('--root',type=Path,required=True)
P.add_argument('--out',type=Path,required=True)
P.add_argument('--engine',choices=['chromium','firefox','webkit'],required=True)
A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True)
S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'engine':A.engine,'host':platform.platform(),'physicalDeviceVerified':False,'rows':[]}
# On a wide->narrow resize, previously decoded atlas assets can remain in the
# cache. Only the actual installed regions must be absent, not cached assets.
READY="""active=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();
return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&
o.regions.length===5&&s.kitchenPresentationProgress?.earlyDirect===35&&o.regions.every(r=>!r.failed)&&
(active?o.regions.every(r=>r.members>0)&&o.regions.reduce((n,r)=>n+r.atlasViews,0)===39:
o.regions.every(r=>r.members===0))}"""
STATE="""()=>{const s=document.querySelector('#layered-stage'),g=s?.sceneV2Stats?.(),p=document.querySelector('#layered-player');
return {scene:g,stage:s?.getBoundingClientRect()?.toJSON(),viewport:[innerWidth,innerHeight,devicePixelRatio],
sampling:s?.dataset.staticEffectsSampling,plates:s?.querySelectorAll('[id^=offline-][id$=-static-base]').length,owners:s?.staticEffectCoordinatorStats?.(),early:s?.kitchenPresentationProgress,scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
pointer:!!p&&!p.hidden&&getComputedStyle(p).visibility!=='hidden'&&Number(getComputedStyle(p).opacity)>0,
module:[...document.scripts].filter(e=>e.type==='module').map(e=>new URL(e.src).pathname),
styles:[...document.querySelectorAll('link[rel=stylesheet]')].map(e=>new URL(e.href).pathname)}}"""
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2))
def verify(page,active):
    page.wait_for_function(READY,arg=active,timeout=90000)
    x=page.evaluate(STATE);g=x['scene'];w,h,_=x['viewport'];r=x['stage']
    assert g['mode']==MODE and g['nativeSelected'] and not g['active'] and not g['failure'] and g['graphPrepares']==0,g
    assert r['width']>0 and r['height']>0 and r['left']>=-2 and r['top']>=-2 and r['right']<=w+2 and r['bottom']<=h+2,x
    assert abs((r['left']+r['right'])/2-w/2)<3 and abs((r['top']+r['bottom'])/2-h/2)<3,x
    assert ['/'+R['artifact']['main']]==x['module'] and '/'+R['artifact']['style'] in x['styles'],x
    assert x['sampling']==('validated-engine' if A.engine=='chromium' else 'native-source'),x
    assert x['plates']==(5 if active else 0),x
    if A.engine!='chromium':assert sum(q['atlasViews'] for q in x['owners']['regions'])==0,x
    return x

def go(page):
    page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)

def point(page,x,y):
    r=page.locator('#layered-stage').bounding_box()
    return r['x']+r['width']*x/1344,r['y']+r['height']*y/756

def actions(page,touch,reduced):
    stage=page.locator('#layered-stage')
    tap=page.touchscreen.tap if touch else page.mouse.click
    if not touch:
        page.mouse.move(*point(page,610,410))
        page.wait_for_function("!document.querySelector('#layered-player').hidden")
    n=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)")
    tap(*point(page,298,574))
    page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1,timeout=15000)
    frog=page.get_by_role('button',name='Make the pond frog jump into the water')
    (frog.tap if touch else frog.click)()
    expect(stage).to_have_attribute('data-pond-frog','water',timeout=15000)
    menu=page.locator('#daily-deep-dive')
    trigger=menu.get_by_role('button',name='Open Daily Dive at the waterfall')
    (trigger.tap if touch else trigger.click)()
    expect(menu.locator('dialog')).to_be_visible(timeout=15000)
    if touch:tap(*point(page,1020,550))
    else:page.mouse.move(*point(page,1020,550))
    expect(menu.locator('dialog')).to_be_hidden(timeout=15000)
    if not touch:assert page.evaluate(STATE)['pointer']
    return ['pond-feed','frog','menu-open','menu-close']

def still(page,name):
    page.evaluate("document.getAnimations().forEach(a=>a.pause())")
    page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
    x=capture(page,A.out,name+'-presented')
    for r in page.evaluate(STATE)['owners']['regions']:
        page.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",r['id'])
    page.wait_for_timeout(150)
    y=capture(page,A.out,name+'-restored')
    result=diff(x,y)
    assert result['mean']<.25 and result['fractionAbove10']<.005,result
    return result

def visit(browser,name,w,h,dpr,touch,reduced):
    opts=dict(viewport={'width':w,'height':h},device_scale_factor=dpr,has_touch=touch,
              reduced_motion='reduce' if reduced else 'no-preference')
    if touch and A.engine!='firefox':opts['is_mobile']=True
    c=browser.new_context(**opts);c.add_init_script(GATE)
    page=c.new_page();errors=[];failed=[]
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('response',lambda r:failed.append(f'{r.status} {r.url}') if r.status>=400 else None)
    row={'scenario':name,'ok':False,'errors':errors,'failedRequests':failed,'visits':[]}
    try:
        for cache in ['cold','warm']:
            go(page);x=verify(page,A.engine=='chromium' and w>=900 and not reduced)
            if cache=='cold' and (w<900 or reduced):assert sum(r['atlasViews'] for r in x['owners']['regions'])==0,x
            row['visits'].append({'cache':cache,'state':x,'actions':actions(page,touch,reduced)})
        if not touch and not reduced and w>=900:
            # Cross the actual native plate eligibility boundary both ways.
            page.set_viewport_size({'width':760,'height':h})
            row['narrow']=verify(page,False)
            page.set_viewport_size({'width':w,'height':h})
            row['restoredWidth']=verify(page,A.engine=='chromium')
            row['afterResizeActions']=actions_after_resize(page)
            if A.engine=='chromium':row['visualRestore']=still(page,name)
            else:capture(page,A.out,name+'-native-source')
        elif touch:
            page.set_viewport_size({'width':h,'height':w})
            row['rotated']=verify(page,A.engine=='chromium' and h>=900 and not reduced)
            page.set_viewport_size({'width':w,'height':h})
            row['rotatedBack']=verify(page,A.engine=='chromium' and w>=900 and not reduced)
        assert not errors and not failed,(errors,failed)
        row['ok']=True
    except Exception as e:
        row['error']=str(e)[:12000]
        try:row['end']=page.evaluate(STATE)
        except Exception:pass
    finally:
        R['rows'].append(row);save();c.close()
        print(A.engine,name,row['ok'],row.get('visualRestore'),row.get('error'),flush=True)

def actions_after_resize(page):
    s=page.locator('#layered-stage');n=s.evaluate("s=>Number(s.dataset.pondFeeds||0)")
    page.mouse.click(*point(page,298,574))
    page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1,timeout=15000)
    return ['pond-feed']

try:
    with sync_playwright() as pw:
        b=getattr(pw,A.engine).launch();R['browser']=b.version
        for args in [('desktop-high',1536,791,2.5,False,False),('narrow',709,775,2,False,False),
                     ('phone',390,844,3,True,False),('desktop-reduced',1280,720,1,False,True)]:
            visit(b,*args)
        b.close()
finally:S.shutdown();S.server_close()
assert len(R['rows'])==4 and all(r['ok'] for r in R['rows']),[(r['scenario'],r.get('error')) for r in R['rows'] if not r['ok']]
