"""Actual hosted Chrome user-path smoke for one exact shared-site candidate.
No forced GL, no screenshot readbacks during motion, and no physical FPS claim.
"""
import argparse,json,platform
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
p=argparse.ArgumentParser()
p.add_argument('--root',type=Path,required=True)
p.add_argument('--out',type=Path,required=True)
p.add_argument('--scenarios',default='windows,compact,wide,phone')
a=p.parse_args()
a.out.mkdir(parents=True,exist_ok=True)
server=server_for(a.root.resolve())
info=artifact(a.root)
assert info['revision']=='26455cee80f3' and info['main_sha256']=='7a4d2d3031dd7e66a8c09ab1fefc08d2c609b5683128ba042e470e1ad33ed391'
query='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&surface=offline-static-effects'
url=f'http://127.0.0.1:{server.server_port}/?{query}'
scenarios={'windows':(1536,791,2.5,False,'no-preference'),'compact':(1280,720,2,False,'no-preference'),
           'wide':(1920,800,1,False,'no-preference'),'phone':(390,844,2,True,'reduce')}
out={'artifact':info,'os':platform.platform(),'query':query,'forcedSoftwareGL':False,'physicalDeviceVerified':False,'samples':[]}
WATCH="""(()=>{window.hostedTransitions=[];let last;const watch=()=>{const s=document.querySelector('#layered-stage');const mode=s?.dataset.sceneV2;if(mode&&mode!==last){last=mode;hostedTransitions.push({mode,t:performance.now(),failure:s.sceneV2Stats?.().failure??null})}};new MutationObserver(watch).observe(document,{subtree:true,childList:true,attributes:true,attributeFilter:['data-scene-v2']})})()"""
STATE="""()=>{const s=document.querySelector('#layered-stage'),r=s.getBoundingClientRect(),p=document.querySelector('#layered-player'),w=document.querySelector('#realm-v2-scene')?.getBoundingClientRect();const ps=getComputedStyle(p);
return {mode:s.dataset.sceneV2,painted:s.dataset.scenePainted,room:s.dataset.roomPainted,kitchen:s.dataset.kitchenPresentation,bistro:document.querySelector('#arched-kitchen')?.bistroCompositeStats?.(),workshop:s.workshopStaticEffectsStats?.(),staticRequests:performance.getEntriesByType('resource').filter(e=>e.name.includes('/workshop-static-effects/')).length,hidden:s.querySelectorAll('[data-scene-v2-source]').length,failure:s.sceneV2Stats?.().failure??null,active:s.sceneV2Stats?.().active??false,rect:r.toJSON(),world:w?.toJSON(),viewport:[innerWidth,innerHeight],pointer:!p.hidden&&ps.visibility==='visible'&&ps.display!=='none'&&Number(ps.opacity)>0,scripts:[...document.scripts].map(e=>new URL(e.src||location.href).pathname),styles:[...document.querySelectorAll('link[rel=stylesheet]')].map(e=>new URL(e.href).pathname),transitions:window.hostedTransitions,scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight]}}"""
def state(page):
    s=page.evaluate(STATE)
    assert s['painted']=='true' and s['room']=='true' and s['mode'] in ('active','native-fallback'),s
    assert '/'+info['main'] in s['scripts'] and '/'+info['style'] in s['styles'],s
    assert s['rect']['width']>0 and s['rect']['height']>0,s
    assert s['scroll'][0]<=s['viewport'][0]+2 and s['scroll'][1]<=s['viewport'][1]+2,s
    if s['mode']=='active':
        assert s['active'] and not s['failure'] and not s['bistro']['members'] and s['hidden']>0 and s['workshop']['members']==0 and s['workshop']['assets']==0 and s['staticRequests']==0,s
        r,v=s['world'],s['viewport'];assert r and abs(r['x'])<2 and abs(r['y'])<2 and abs(r['width']-v[0])<2 and abs(r['height']-v[1])<2,s
    else:
        assert not s['active'] and s['failure'] and s['hidden']==0,s
        assert not any(x['mode']=='active' for x in s['transitions']),s
        if s['bistro']['members']:assert s['kitchen']=='settled' and s['bistro']['members']==20 and not s['bistro']['failed'],s
    return s
def wait(page,expr,timeout=10000,arg=None):
    page.wait_for_function(expr,arg=arg,timeout=timeout)
def record(page,name,cache,w,h,touch,reduced):
    row={'shape':name,'cache':cache,'checks':{}}
    errors=[];bad=[]
    listeners=[('pageerror',lambda e:errors.append(str(e))),('response',lambda r:bad.append((r.status,r.url)) if r.status>=400 and r.url.startswith(url.split('/?')[0]) and not r.url.endswith('favicon.ico') else None)]
    for e,cb in listeners:page.on(e,cb)
    try:
        page.goto(url,wait_until='domcontentloaded',timeout=120000)
        wait(page,"()=>{const s=document.querySelector('#layered-stage');return s?.dataset.scenePainted==='true'&&s.dataset.roomPainted==='true'&&['active','native-fallback'].includes(s.dataset.sceneV2)}",timeout=120000)
        initial=state(page);row['initial']=initial
        if initial['mode']=='native-fallback' and not touch and reduced!='reduce':
            wait(page,"document.querySelector('#layered-stage').dataset.kitchenPresentation==='settled'",timeout=120000)
            wait(page,"document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===20",timeout=30000)
            wait(page,"document.querySelector('#layered-stage').workshopStaticEffectsStats?.().members===17",timeout=30000)
        row['settled']=state(page)
        if touch or reduced=='reduce':
            assert row['settled']['workshop']['members']==0 and row['settled']['workshop']['assets']==0 and row['settled']['staticRequests']==0,row['settled']
        elif row['settled']['mode']=='native-fallback':
            assert row['settled']['workshop']['members']==17 and row['settled']['workshop']['controllers']==8,row['settled']
        b=page.locator('#layered-stage').bounding_box()
        point=lambda x,y:(b['x']+b['width']*x/1344,b['y']+b['height']*y/756)
        tap=page.touchscreen.tap if touch else page.mouse.click
        if not touch:
            page.mouse.move(*point(610,410));wait(page,"()=>{const p=document.querySelector('#layered-player'),s=getComputedStyle(p);return !p.hidden&&s.visibility==='visible'&&Number(s.opacity)>0}")
            row['checks']['pointer']=True
        page.screenshot(path=str(a.out/f'{name}-{cache}-scene.png'),scale='device',timeout=30000)
        before=page.evaluate("Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)")
        tap(*point(298,574));wait(page,"n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=before+1)
        if reduced!='reduce':wait(page,"document.querySelector('#layered-stage').dataset.pondFeeding==='true'")
        row['checks']['pond']=True
        host=page.locator('#daily-deep-dive');trigger=host.locator('.trigger');menu=host.locator('dialog')
        tb=trigger.bounding_box();x,y=tb['x']+tb['width']/2,tb['y']+tb['height']/2
        if touch:tap(x,y)
        else:page.mouse.move(x,y)
        expect(menu).to_be_visible(timeout=15000)
        if not touch:expect(menu.locator('.dive-guide')).to_be_visible(timeout=10000)
        page.screenshot(path=str(a.out/f'{name}-{cache}-menu.png'),scale='device',timeout=30000)
        if touch:tap(*point(1020,550))
        else:page.mouse.move(*point(1020,550))
        expect(menu).to_be_hidden(timeout=15000)
        if not touch:wait(page,"()=>{const p=document.querySelector('#layered-player'),s=getComputedStyle(p);return !p.hidden&&s.visibility==='visible'&&Number(s.opacity)>0}")
        row['checks']['menu']=True
        if not touch:
            page.mouse.click(*point(464,448))
            wait(page,"document.querySelector('#layered-stage').dataset.loungeLiftedMug==='left'")
            wait(page,"!document.querySelector('#layered-stage').dataset.loungeLiftedMug",timeout=15000)
            row['checks']['mug']=True
            page.mouse.click(*point(479,389))
            wait(page,"document.querySelector('#layered-stage').dataset.loungePet==='right'")
            page.mouse.move(*point(614,483));wait(page,"document.querySelector('#layered-stage').dataset.loungePet!=='right'")
            row['checks']['cat']=True
            page.mouse.click(*point(738,663))
            close=page.get_by_role('button',name='Close mailbox')
            expect(close).to_be_visible(timeout=15000);close.click();expect(close).to_be_hidden(timeout=15000)
            row['checks']['mailbox']=True
        row['final']=state(page)
        assert row['final']['mode']==row['settled']['mode'],row
        if not touch and reduced!='reduce' and row['settled']['mode']=='native-fallback':
            assert row['final']['workshop']['members']==17 and row['final']['workshop']['controllers']==8 and not row['final']['workshop']['failed'],row
        else:
            assert row['final']['workshop']['members']==0 and row['final']['staticRequests']==0,row
        assert not errors and not bad,(errors,bad)
        row['valid']=True
    except Exception as e:
        row.update(valid=False,error=str(e),errors=errors,bad=bad)
        try:row['failureState']=page.evaluate(STATE);page.screenshot(path=str(a.out/f'{name}-{cache}-failure.png'),timeout=10000)
        except Exception:pass
    finally:
        for e,cb in listeners:page.remove_listener(e,cb)
        out['samples'].append(row);(a.out/'results.json').write_text(json.dumps(out,indent=2)+'\n')
        print(name,cache,row.get('valid'),row.get('checks'),row.get('error'),flush=True)
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel='chrome')
        out['browser']=browser.version
        out['gpu']=(browser.new_browser_cdp_session().send('SystemInfo.getInfo')).get('gpu',{})
        for name in a.scenarios.split(','):
            w,h,dpr,touch,reduced=scenarios[name]
            ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,has_touch=touch,is_mobile=touch,reduced_motion=reduced)
            ctx.add_init_script(WATCH)
            try:
                page=ctx.new_page()
                for cache in ('cold','warm'):record(page,name,cache,w,h,touch,reduced)
            finally:ctx.close()
        browser.close()
finally:server.shutdown();server.server_close()
assert len(out['samples'])==2*len(a.scenarios.split(',')) and all(x['valid'] for x in out['samples']),out['samples']
