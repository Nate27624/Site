"""One-page matched pose: existing coherent bistro versus restored native.

Same preferred production artifact and native-fallback route. Freeze the
same normal-motion pose and CSS clocks only for stills; separately exercise trusted
motion, seating, pan, and editor restoration with the pilot active.
"""
import argparse,base64,json,math
from datetime import datetime,timezone
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright,expect
from renderer_acceptance import artifact,server_for

GATE="""(()=>{const real=window.requestAnimationFrame.bind(window),cancel=window.cancelAnimationFrame.bind(window);let next=1000000;const jobs=new Map();window.freezeAuthoredFrame=false;window.requestAnimationFrame=cb=>{const id=next++;const tick=t=>{if(!jobs.has(id))return;if(window.freezeAuthoredFrame){jobs.set(id,real(tick));return;}jobs.delete(id);cb(t);};jobs.set(id,real(tick));return id;};window.cancelAnimationFrame=id=>{if(jobs.has(id)){cancel(jobs.get(id));jobs.delete(id);}else cancel(id);};})();"""
QUERY='view=full&render=light&input=frame&kitchenMasonry=baked&batch=scene-v2-sharp-gpu-composite&canvas2d=scene&kitchenComposite=flat&measure=bistro-dirty'
def diff(a,b):
    assert a.size==b.size
    d=ImageChops.difference(a,b)
    peak=ImageChops.lighter(ImageChops.lighter(d.getchannel('R'),d.getchannel('G')),d.getchannel('B'))
    return {'size':a.size,'mean':sum(ImageStat.Stat(d).mean)/3,'fractionAbove10':sum(peak.histogram()[11:])/(a.width*a.height),'max':peak.getextrema()[1]}
def ready(page,server):
    page.goto(f'http://127.0.0.1:{server.server_port}/?{QUERY}',wait_until='domcontentloaded',timeout=120000)
    page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'&&document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'&&document.querySelector('#arched-kitchen')?.bistroCompositeStats?.().members===19",timeout=45000)
def measure(page):
    return page.evaluate("""()=>{const s=document.querySelector('#layered-stage'),k=document.querySelector('#arched-kitchen');return {revision:document.documentElement.dataset.realmBuild,mode:s.dataset.sceneV2,kitchen:s.dataset.kitchenPresentation,hidden:s.querySelectorAll('[data-scene-v2-source]').length,zone:k.bistroCompositeStats(),sources:[...k.querySelectorAll('canvas[data-kitchen-part]')].map(c=>({id:c.dataset.kitchenPart,box:[c.width,c.height],rect:c.getBoundingClientRect().toJSON(),visible:getComputedStyle(c).visibility,hidden:c.hidden}))}}""")
def capture(page,out,stem):
    p=out/f'{stem}.png'
    page.screenshot(path=str(p),scale='device',animations='allow',timeout=60000)
    return Image.open(p).convert('RGB')
def still(browser,server,w,h,dpr,shape,out):
    page=browser.new_page(viewport={'width':w,'height':h},device_scale_factor=dpr)
    page.add_init_script(GATE);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        ready(page,server)
        kitchen=page.locator('#arched-kitchen')
        page.evaluate("document.getAnimations().forEach(a=>a.pause())")
        page.wait_for_timeout(100);page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
        assert page.evaluate("()=>{const k=document.querySelector('#arched-kitchen'),c=k.querySelector('[data-bistro-composite]'),x=c.toDataURL();k.bistroCompositeFullPaintProof();return c.toDataURL()===x}")
        before=measure(page);assert before['zone']['members']==19 and before['zone']['nativeSpill'] and before['hidden']==0 and len(before['sources'])==20
        assert all(s['visible']==('visible' if s['id']=='lantern-spill' else 'hidden') for s in before['sources'])
        rect=kitchen.locator('[data-bistro-composite]').bounding_box()
        x=capture(page,out,f'{shape}-flat')
        page.evaluate("document.querySelector('#arched-kitchen').bistroCompositeInspectNative()")
        after=measure(page)
        assert after['zone']['members']==0 and after['hidden']==0 and after['mode']=='native-fallback'
        assert all(s['visible']=='visible' for s in after['sources'])
        assert [{k:v for k,v in s.items() if k!='visible'} for s in before['sources']]==[{k:v for k,v in s.items() if k!='visible'} for s in after['sources']]
        page.wait_for_timeout(250);y=capture(page,out,f'{shape}-native')
        assert abs(x.width-w*dpr)<=1 and abs(x.height-h*dpr)<=1,(x.size,w,h,dpr)
        crop=(max(0,math.floor(rect['x']*dpr)),max(0,math.floor(rect['y']*dpr)),min(x.width,math.ceil((rect['x']+rect['width'])*dpr)),min(x.height,math.ceil((rect['y']+rect['height'])*dpr)))
        a,b=x.crop(crop),y.crop(crop)
        a.save(out/f'{shape}-flat-close.png');b.save(out/f'{shape}-native-close.png')
        assert not errors,errors
        return {'shape':shape,'viewport':[w,h,dpr],'before':before,'after':after,'crop':crop,'full':diff(x,y),'close':diff(a,b),'errors':errors}
    except Exception:
        try:
            print('still failure',shape,page.evaluate("()=>({stage:{...document.querySelector('#layered-stage')?.dataset},bistro:document.querySelector('#arched-kitchen')?.bistroCompositeStats?.(),ready:document.readyState,freeze:window.freezeAuthoredFrame})"),errors,flush=True)
        except Exception:pass
        raise
    finally:page.close()
def interactions(browser,server):
    page=browser.new_page(viewport={'width':1536,'height':791},device_scale_factor=2.5)
    errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
    try:
        page.add_init_script(GATE)
        ready(page,server)
        k=page.locator('#arched-kitchen');stage=page.locator('#layered-stage');surface=k.locator('[data-bistro-composite]')
        stats=k.evaluate('k=>k.bistroCompositeStats()')
        page.wait_for_timeout(650);assert k.evaluate('k=>k.bistroCompositeStats().paints')>stats['paints']
        pan=k.locator('[data-kitchen-part=hanging-pan-0]');r=pan.bounding_box()
        page.mouse.click(r['x']+r['width']*.5,r['y']+r['height']*.67)
        page.wait_for_function("Math.abs(parseFloat(document.querySelector('[data-kitchen-part=hanging-pan-0]').style.rotate))>2",timeout=10000)
        page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
        assert page.evaluate("()=>{const k=document.querySelector('#arched-kitchen'),c=k.querySelector('[data-bistro-composite]'),x=c.toDataURL();k.bistroCompositeFullPaintProof();return c.toDataURL()===x}")
        page.evaluate("window.freezeAuthoredFrame=false")
        anchor=stage.evaluate('s=>s.kitchenStoolSeat(0)');rect=stage.bounding_box()
        page.mouse.click(rect['x']+rect['width']*anchor['x']/1344,rect['y']+rect['height']*anchor['y']/756)
        expect(stage.locator('#layered-player')).to_have_attribute('data-seat','seated',timeout=15000)
        page.wait_for_function("Number(document.querySelector('[data-kitchen-part=cherry-stool-0]').dataset.compression)>.5",timeout=10000)
        page.mouse.move(800,580);expect(stage.locator('#layered-player')).not_to_have_attribute('data-seat','seated',timeout=15000)
        page.evaluate("new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>{window.freezeAuthoredFrame=true;resolve()})))")
        assert page.evaluate("()=>{const k=document.querySelector('#arched-kitchen'),c=k.querySelector('[data-bistro-composite]'),x=c.toDataURL();k.bistroCompositeFullPaintProof();return c.toDataURL()===x}")
        page.evaluate("window.freezeAuthoredFrame=false")
        stage.evaluate("s=>s.classList.add('layout-editing')");expect(surface).to_have_count(0,timeout=10000)
        assert k.evaluate("k=>[...k.querySelectorAll('canvas[data-kitchen-part]')].every(c=>getComputedStyle(c).visibility==='visible')")
        assert not errors,errors
        return {'trustedPan':True,'trustedStool':True,'departed':True,'editorRestored':True,'errors':errors}
    finally:page.close()
if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--out',type=Path,required=True);a=p.parse_args()
    a.out.mkdir(parents=True,exist_ok=True);server=server_for(a.root.resolve());result={'artifact':artifact(a.root),'samples':[],'interactions':None,'physicalDeviceVerified':False}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(channel='chrome')
            for shape,w,h,dpr in [('windows',1536,791,2.5),('compact',1280,720,2)]:
                r=still(browser,server,w,h,dpr,shape,a.out);result['samples'].append(r);assert r['full']['mean']<.25 and r['close']['mean']<3.5 and r['close']['fractionAbove10']<.15,r;print(shape,r['full'],r['close'],flush=True)
                (a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n')
            result['interactions']=interactions(browser,server);print(result['interactions'],flush=True)
            browser.close()
    finally:
        (a.out/'results.json').write_text(json.dumps(result,indent=2)+'\n');server.shutdown();server.server_close()
