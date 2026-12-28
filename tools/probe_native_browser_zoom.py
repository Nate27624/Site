"""Actual Chromium browser page zoom, not CSS transforms or a viewport resize.
A private temporary browser extension calls tabs.setZoom in a disposable test
profile. Never installs in a user's browser or accesses any non-loopback page.
"""
import argparse,json,platform,tempfile
from pathlib import Path
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for
from check_native_bistro_fidelity import GATE,capture,diff
from native_device_gate import QUERY,MODE

P=argparse.ArgumentParser()
P.add_argument('--root',type=Path,required=True)
P.add_argument('--out',type=Path,required=True)
A=P.parse_args()
A.out.mkdir(parents=True,exist_ok=True)
S=server_for(A.root.resolve())
R={'artifact':artifact(A.root),'host':platform.platform(),'physicalDeviceVerified':False,'rows':[]}
READY="""()=>{const s=document.querySelector('#layered-stage'),o=s?.staticEffectCoordinatorStats?.();
return s?.dataset.scenePainted==='true'&&s.dataset.sceneV2==='native-static'&&o?.sourceOwners===52&&
o.regions.length===5&&s.kitchenPresentationProgress?.earlyDirect===35&&o.regions.every(r=>!r.failed)&&
(innerWidth>=900?o.regions.every(r=>r.members>0)&&o.regions.reduce((n,r)=>n+r.atlasViews,0)===39:
o.regions.every(r=>r.members===0))}"""
STATE="""()=>{const s=document.querySelector('#layered-stage'),p=document.querySelector('#layered-player');
return {scene:s?.sceneV2Stats?.(),owners:s?.staticEffectCoordinatorStats?.(),stage:s?.getBoundingClientRect()?.toJSON(),
viewport:[innerWidth,innerHeight,devicePixelRatio],outer:[outerWidth,outerHeight],scroll:[document.documentElement.scrollWidth,document.documentElement.scrollHeight],
pointer:!!p&&!p.hidden&&getComputedStyle(p).visibility!=='hidden'&&Number(getComputedStyle(p).opacity)>0,
early:s?.kitchenPresentationProgress}}"""
def save():(A.out/'results.json').write_text(json.dumps(R,indent=2))
def point(page,x,y):
    r=page.locator('#layered-stage').bounding_box()
    return r['x']+r['width']*x/1344,r['y']+r['height']*y/756

def verify(page):
    page.wait_for_function(READY,timeout=90000)
    x=page.evaluate(STATE);g=x['scene'];r=x['stage'];w,h,_=x['viewport']
    assert g['mode']==MODE and g['nativeSelected'] and not g['failure'] and g['graphPrepares']==0,x
    assert r['width']>0 and r['height']>0 and r['left']>=-2 and r['top']>=-2 and r['right']<=w+2 and r['bottom']<=h+2,x
    assert abs((r['left']+r['right'])/2-w/2)<3 and abs((r['top']+r['bottom'])/2-h/2)<3,x
    return x

def action(page):
    stage=page.locator('#layered-stage')
    page.mouse.move(*point(page,610,410))
    page.wait_for_function("!document.querySelector('#layered-player').hidden")
    n=stage.evaluate("s=>Number(s.dataset.pondFeeds||0)")
    page.mouse.click(*point(page,298,574))
    page.wait_for_function("n=>Number(document.querySelector('#layered-stage').dataset.pondFeeds||0)===n",arg=n+1,timeout=15000)
    menu=page.locator('#daily-deep-dive');button=menu.get_by_role('button',name='Open Daily Dive at the waterfall')
    button.click();expect(menu.locator('dialog')).to_be_visible(timeout=15000)
    # At high browser zoom the old fixed scene point can lie inside the
    # modal. First prove a genuine exit, from the settled menu into the
    # furthest actual viewport corner outside both the menu and trigger.
    dialog=menu.locator('dialog')
    expect(dialog).to_have_class(__import__('re').compile(r'\bsettled\b'),timeout=15000)
    exit_point=page.evaluate("""()=>{const host=document.querySelector('#daily-deep-dive').shadowRoot,
      m=host.querySelector('dialog').getBoundingClientRect(),b=host.querySelector('.trigger').getBoundingClientRect();
      const dist=(r,x,y)=>Math.hypot(Math.max(r.left-x,0,x-r.right),Math.max(r.top-y,0,y-r.bottom));
      const corners=[[2,2],[innerWidth-2,2],[2,innerHeight-2],[innerWidth-2,innerHeight-2]];
      const ranked=corners.map(([x,y])=>({x,y,dist:Math.min(dist(m,x,y),dist(b,x,y))})).sort((a,b)=>b.dist-a.dist);
      return {point:ranked[0],menu:m.toJSON(),trigger:b.toJSON(),viewport:[innerWidth,innerHeight]};
    }""")
    assert exit_point['point']['dist']>12,exit_point
    page.mouse.move(exit_point['point']['x'],exit_point['point']['y'])
    expect(dialog).to_be_hidden(timeout=15000)
    assert page.evaluate(STATE)['pointer']
    return exit_point

def zoom(worker,page,factor,base):
    url=page.url
    selected=worker.evaluate("""async ({url,factor})=>{
      const rows=await chrome.tabs.query({});
      const target=rows.find(t=>t.url===url);
      if(!target||!target.url.startsWith('http://127.0.0.1:'))throw Error('No exact isolated test tab');
      await chrome.tabs.setZoom(target.id,factor);
      return await chrome.tabs.getZoom(target.id);
    }""",{'url':url,'factor':factor})
    assert abs(selected-factor)<.01,selected
    page.wait_for_function("""({factor,dpr,width})=>Math.abs(devicePixelRatio-dpr*factor)<.04&&Math.abs(innerWidth*factor-width)<8""",
                           arg={'factor':factor,'dpr':base['viewport'][2],'width':base['viewport'][0]},timeout=15000)
    page.wait_for_timeout(350)
    return selected

def visit(pw,shape,window,density):
    row={'shape':shape,'ok':False,'samples':[],'errors':[]}
    R['rows'].append(row)
    with tempfile.TemporaryDirectory() as d:
        d=Path(d);ext=d/'extension';ext.mkdir()
        (ext/'manifest.json').write_text(json.dumps({'manifest_version':3,'name':'Isolated page zoom probe','version':'1.0',
                                                     'permissions':['tabs'],'background':{'service_worker':'worker.js'}}))
        (ext/'worker.js').write_text("chrome.runtime.onInstalled.addListener(()=>{});\n")
        ctx=pw.chromium.launch_persistent_context(str(d/'profile'),channel='chromium',headless=True,no_viewport=True,
              args=[f'--disable-extensions-except={ext}',f'--load-extension={ext}',f'--window-size={window[0]},{window[1]}',
                    f'--force-device-scale-factor={density}'])
        try:
            worker=ctx.service_workers[0] if ctx.service_workers else ctx.wait_for_event('serviceworker',timeout=30000)
            ctx.add_init_script(GATE);page=ctx.new_page()
            page.on('pageerror',lambda e:row['errors'].append(str(e)))
            page.on('response',lambda r:row['errors'].append(f'{r.status} {r.url}') if r.status>=400 else None)
            page.goto(f'http://127.0.0.1:{S.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
            base=verify(page);row['base']=base
            for i,factor in enumerate([1.,1.25,1.5,2.,.8,1.]):
                actual=zoom(worker,page,factor,base)
                x=verify(page)
                exit_point=action(page)
                shot=capture(page,A.out,f'{shape}-{i}-{factor:g}')
                row['samples'].append({'factor':factor,'chromeZoom':actual,'state':x,'screenshot':shot.size,'actions':True,'exit':exit_point})
                save()
            # Same zoom and same animation pose, not screenshots at differing
            # sizes. Diagnostic restoration must not alter the registered art.
            if base['viewport'][0]>=900:
                page.evaluate("document.getAnimations().forEach(a=>a.pause())")
                page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
                x=capture(page,A.out,shape+'-presented')
                for r in page.evaluate(STATE)['owners']['regions']:
                    page.evaluate("id=>document.querySelector('#layered-stage')[id+'StaticEffectsInspectNative']()",r['id'])
                page.wait_for_timeout(150);y=capture(page,A.out,shape+'-restored');row['restore']=diff(x,y)
                assert row['restore']['mean']<.25 and row['restore']['fractionAbove10']<.005,row['restore']
            assert not row['errors'],row['errors']
            row['ok']=True
        except Exception as e:
            row['error']=str(e)[:12000]
            try:row['end']=page.evaluate(STATE)
            except Exception:pass
        finally:
            ctx.close();save()
            print(shape,row['ok'],[(s['factor'],s['state']['viewport']) for s in row['samples']],row.get('restore'),row.get('error'),flush=True)
try:
    with sync_playwright() as pw:
        for x in [('desktop',(1536,900),1),('high-density',(1536,900),2.5),('narrow',(760,880),2)]:
            visit(pw,*x)
finally:S.shutdown();S.server_close()
assert len(R['rows'])==3 and all(r['ok'] and len(r['samples'])==6 for r in R['rows']),[(r['shape'],r.get('error')) for r in R['rows'] if not r['ok']]
