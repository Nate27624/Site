"""Evaluate opt-in sharp GPU fidelity/lifecycle. Software GL is correctness only."""
import argparse,json
from pathlib import Path
from PIL import Image,ImageChops,ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

def state(page):
    return page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {painted:s?.dataset.scenePainted==='true',state:s?.dataset.sceneV2??null,stats:s?.sceneV2Stats?.()??null,profile:document.documentElement.dataset.sceneRender,surface:s?.dataset.surfacePresentation,world:!!document.querySelector('#realm-v2-scene')};}""")

def capture(browser,server,viewport,dpr,profile,route,dest):
    ctx=browser.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion='reduce')
    try:
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?view=full&render={profile}&input=frame&kitchenMasonry=baked'+route,wait_until='domcontentloaded',timeout=90000)
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=90000)
        if route:page.wait_for_function("['active','native-fallback'].includes(document.querySelector('#layered-stage')?.dataset.sceneV2)",timeout=90000)
        page.wait_for_timeout(600)
        before=state(page);page.screenshot(path=str(dest),scale='device',timeout=90000)
        if route:
            # Correctness only: a genuine WebGL context-loss event must reveal
            # all native sources and remove the failed canvas atomically.
            if before['state']=='active':
                event=page.evaluate("""()=>{const c=document.querySelector('#realm-v2-scene'),gl=c?.getContext('webgl2'),ext=gl?.getExtension('WEBGL_lose_context');if(!ext)return false;ext.loseContext();return true;}""")
                if event:page.wait_for_function("document.querySelector('#layered-stage')?.dataset.sceneV2==='native-fallback'",timeout=30000)
                after=state(page)
                before['context_loss']={'requested':event,'state':after['state'],'world':after['world'],'hidden_sources':page.locator('[data-scene-v2-source]').count()}
        before['errors']=errors
        return before,Image.open(dest).convert('RGB')
    finally:ctx.close()

def main():
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--view',choices=['windows','mac','desktop','all'],default='windows');p.add_argument('--no-software',action='store_true');p.add_argument('--native-raster',action='store_true');a=p.parse_args();a.output.mkdir(parents=True,exist_ok=True)
    server=server_for(a.root.resolve());res={'artifact':artifact(a.root),'software_emulation':not a.no_software,'comparisons':[]}
    examples={'windows':(1536,791,2.5,'light'),'mac':(709,775,2,'detail'),'desktop':(1280,720,1,'detail')}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(args=[] if a.no_software else ['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
            res['browser']=browser.version
            for key,(w,h,dpr,profile) in examples.items():
                if a.view not in ('all',key):continue
                vp={'width':w,'height':h};mode='scene-v2-sharp-gpu' if a.no_software else 'scene-v2-sharp-gpu-native-lab' if a.native_raster else 'scene-v2-sharp-gpu-lab'
                native,x=capture(browser,server,vp,dpr,profile,'',a.output/(key+'-native.png'))
                gpu,y=capture(browser,server,vp,dpr,profile,'&batch='+mode,a.output/(key+'-gpu.png'))
                diff=ImageChops.difference(x,y);mean=sum(ImageStat.Stat(diff).mean)/3
                maxc=ImageChops.lighter(ImageChops.lighter(diff.getchannel('R'),diff.getchannel('G')),diff.getchannel('B'))
                fraction=sum(maxc.histogram()[11:])/(x.width*x.height)
                record={'viewport':[w,h,dpr],'image_size':x.size,'native':native,'gpu':gpu,'mean_absolute':mean,'fraction_max_over_10':fraction,'strict_visual_pass':mean<=.2 and fraction<=.005}
                res['comparisons'].append(record);(a.output/'results.json').write_text(json.dumps(res,indent=2)+'\n');print(json.dumps(record),flush=True)
            browser.close()
    finally:server.shutdown();server.server_close()
    if any(r['native']['errors'] or r['gpu']['errors'] or r['gpu']['state']!='active' or r['gpu']['stats']['backend']!='webgl2' for r in res['comparisons']):raise SystemExit(1)
if __name__=='__main__':main()
