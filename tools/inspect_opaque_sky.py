"""Actual staged reduced-motion screenshot and opaque sky lifecycle check."""
from argparse import ArgumentParser
from pathlib import Path
from io import BytesIO
from base64 import b64decode
from PIL import Image, ImageChops, ImageStat
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact
import json

def capture(browser,server,w,h,dpr,opaque,dest):
    ctx=browser.new_context(viewport={'width':w,'height':h},device_scale_factor=dpr,reduced_motion='reduce')
    try:
        page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/try/',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=60000)
        page.wait_for_timeout(500)
        result=page.evaluate("""()=>{const stage=document.querySelector('#layered-stage'),c=document.querySelector('#realm-v2-scene'),sky=document.querySelector('#layered-sky');
          return {stats:stage.sceneV2Stats(),skyOpacity:getComputedStyle(sky).opacity,canvasAlpha:c.getContext('2d').getContextAttributes().alpha,png:c.toDataURL()};}""")
        image=Image.open(BytesIO(b64decode(result.pop('png').split(',',1)[1]))).convert('RGBA')
        alpha=image.getchannel('A').resize((w,h),Image.Resampling.BILINEAR)
        assert not result['stats']['failure'] and bool(result['stats'].get('opaqueSky'))==opaque,result
        if opaque:
            assert result['skyOpacity']=='0' and not result['canvasAlpha'] and alpha.getextrema()==(255,255),result
        else:assert result['skyOpacity']!='0' and result['canvasAlpha'],result
        page.screenshot(path=str(dest),scale='css')
        assert not errors,errors
        return Image.open(dest).convert('RGB'),alpha,result
    finally:ctx.close()

def main():
    p=ArgumentParser(description=__doc__);p.add_argument('--baseline',type=Path,required=True);p.add_argument('--candidate',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
    roots=[a.baseline.resolve(),a.candidate.resolve()];servers=[server_for(r) for r in roots];a.output.mkdir(parents=True,exist_ok=True)
    results={'artifacts':[artifact(r) for r in roots],'comparisons':[]}
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch()
            for w,h,dpr in [(1280,720,1),(1536,791,2.5),(390,844,3),(2560,1080,1)]:
                id=f'{w}x{h}-dpr{dpr}'
                aimg,mask,old=capture(browser,servers[0],w,h,dpr,False,a.output/f'{id}-before.png')
                bimg,_,new=capture(browser,servers[1],w,h,dpr,True,a.output/f'{id}-after.png')
                diff=ImageChops.difference(aimg,bimg)
                max_channel=ImageChops.lighter(ImageChops.lighter(diff.getchannel('R'),diff.getchannel('G')),diff.getchannel('B'))
                segments={}
                for name,pix in [('sky',mask.point(lambda n:255 if n==0 else 0)),('house',mask.point(lambda n:255 if n==255 else 0)),('all',Image.new('L',mask.size,255))]:
                    count=pix.histogram()[255]
                    if count==0:raise AssertionError('No pixels for '+name)
                    hist=max_channel.histogram(mask=pix)
                    segments[name]={'pixels':count,'mean_abs':round(sum(ImageStat.Stat(diff,pix).mean)/3,3),
                    'fraction_max_over_10':round(sum(hist[11:])/count,5)}
                report={'viewport':[w,h,dpr],'segments':segments,'before':old,'after':new}
                results['comparisons'].append(report)
                (a.output/'results.json').write_text(json.dumps(results,indent=2)+'\n')
                print(id,segments,flush=True)
            browser.close()
    finally:
        for s in servers:s.shutdown();s.server_close()
if __name__=='__main__':main()
