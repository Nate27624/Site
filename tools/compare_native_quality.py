"""Compare native-quality staged art with and without progressive startup."""
from argparse import ArgumentParser
from pathlib import Path
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
import json
from collections import Counter
def capture(browser,server,w,h,dpr,profile,progressive,dest):
    ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
    try:
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        route=f'/?view=full&render={profile}&input=frame&kitchenMasonry=baked'
        if progressive:route+='&prime=native-progressive'
        page.goto(f'http://127.0.0.1:{server.server_port}{route}',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage')?.dataset.scenePainted==='true'",timeout=60000)
        page.wait_for_timeout(500)
        result=page.evaluate("""()=>{const s=document.querySelector('#layered-stage');return {
           profile:document.documentElement.dataset.sceneRender,surface:s.dataset.surfacePresentation,
           ready:performance.getEntriesByName('realm-scene-painted').at(-1)?.startTime,
           lowResWorld:!!document.querySelector('#realm-v2-scene'),
           visuals:[...s.querySelectorAll('canvas,img')].map(e=>{const r=e.getBoundingClientRect(),style=getComputedStyle(e);
             return {id:e.id||e.dataset.kitchenPart||e.dataset.motion||'',kind:e.tagName,visible:!e.hidden&&style.display!=='none'&&style.visibility==='visible'&&Number(style.opacity)>0&&r.width>0&&r.height>0,
                    size:[e.tagName==='CANVAS'?e.width:e.naturalWidth,e.tagName==='CANVAS'?e.height:e.naturalHeight],
                    rect:[r.x,r.y,r.width,r.height],z:style.zIndex};}).filter(e=>e.visible)};}""")
        assert result['surface']=='native' and not result['lowResWorld'] and result['profile']==profile,result
        assert not errors,errors
        page.screenshot(path=str(dest),scale='css')
        return result,Image.open(dest).convert('RGB')
    finally:ctx.close()
def main():
    p=ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
    root=a.root.resolve();a.output.mkdir(parents=True,exist_ok=True);server=server_for(root);results={'artifact':artifact(root),'comparisons':[]}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch()
            for w,h,dpr,profile in [(1280,720,1,'detail'),(709,775,2,'detail'),(1536,791,2.5,'light'),(390,844,3,'light')]:
                id=f'{w}x{h}-{profile}'
                base,aimg=capture(browser,server,w,h,dpr,profile,False,a.output/f'{id}-native.png')
                cand,bimg=capture(browser,server,w,h,dpr,profile,True,a.output/f'{id}-progressive.png')
                diff=ImageChops.difference(aimg,bimg);mean=sum(ImageStat.Stat(diff).mean)/3
                maxc=ImageChops.lighter(ImageChops.lighter(diff.getchannel('R'),diff.getchannel('G')),diff.getchannel('B'))
                fraction=sum(maxc.histogram()[11:])/(w*h)
                def key(v):
                    return (v['id'],v['kind'],tuple(v['size']),v['z'],tuple(round(x,2) for x in v['rect']))
                old=Counter(key(v) for v in base['visuals']);new=Counter(key(v) for v in cand['visuals'])
                geometry=old==new
                report={'viewport':[w,h,dpr],'profile':profile,'ready_ms':[base['ready'],cand['ready']],'geometry_equal':geometry,
                        'missing_or_moved':[list(x) for x in (old-new).elements()],
                        'new_or_moved':[list(x) for x in (new-old).elements()],
                        'mean_absolute':mean,'fraction_max_over_10':fraction,'visual_threshold_pass':mean<=.2 and fraction<=.005}
                results['comparisons'].append(report);(a.output/'results.json').write_text(json.dumps(results,indent=2)+'\n')
                print(id,json.dumps(report),flush=True)
            browser.close()
        if any(not r["geometry_equal"] or not r["visual_threshold_pass"] for r in results["comparisons"]):raise SystemExit(1)
    finally:server.shutdown();server.server_close()
if __name__=='__main__':main()
