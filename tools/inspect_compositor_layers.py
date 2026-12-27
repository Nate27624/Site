"""Inspect Chromium compositing layers without conflating the inspection with FPS."""
import argparse,json,platform
from functools import partial
from http.server import ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
from benchmark_scene import Quiet,complete_scene


def inspect(root,output,query,width,height,dpr,entry=None,warm=False,chrome_channel=None,expect=None,software_gl=False):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'] if software_gl else [],**({'channel':chrome_channel} if chrome_channel else {}));context=browser.new_context(viewport={'width':width,'height':height},device_scale_factor=dpr)
            if not expect:context.add_init_script("Object.defineProperty(navigator,'platform',{value:'Win32'})")
            page=context.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
            cdp=page.context.new_cdp_session(page);latest=[]
            def on_layers(event):
                nonlocal latest
                latest=event.get('layers',[])
            cdp.on('LayerTree.layerTreeDidChange',on_layers);cdp.send('DOM.enable');cdp.send('LayerTree.enable')
            route=entry or '/?view=full&render=light'+('&'+query.lstrip('?&') if query else '')
            url=f'http://127.0.0.1:{server.server_port}{route}'
            for _ in range(2 if warm else 1):
                page.goto(url,wait_until='domcontentloaded',timeout=90000)
                if '/try/' in route:page.wait_for_url('**/?*batch=*',timeout=30000)
                complete_scene(page)
                page.wait_for_function("['settled','partial','fallback','canvas','direct'].includes(document.querySelector('#layered-stage')?.dataset.kitchenPresentation)",timeout=120000)
                if expect:
                    page.wait_for_function("expected=>document.querySelector('#layered-stage')?.dataset.sceneV2===expected",arg=expect,timeout=120000)
                    if expect=='native-fallback':page.wait_for_function("document.querySelector('#layered-stage')?.dataset.kitchenPresentation==='settled'",timeout=120000)
                elif '/try/' in route or 'batch=scene-v2-' in route:
                    page.wait_for_function("document.querySelector('#layered-stage')?.sceneV2Stats?.().active===true",timeout=90000)
                page.wait_for_timeout(1000)
            def snapshot(label):
                # Copy immediately. Node/reason lookup can trigger more updates;
                # a detached live layer may no longer return a reason.
                layers=list(latest);rows=[]
                for layer in layers:
                    row={k:layer.get(k) for k in ('layerId','parentLayerId','backendNodeId','offsetX','offsetY','width','height','paintCount','drawsContent','transform')}
                    node=layer.get('backendNodeId')
                    if node:
                        try:
                            detail=cdp.send('DOM.describeNode',{'backendNodeId':node})['node'];attrs=detail.get('attributes',[])
                            attributes=dict(zip(attrs[::2],attrs[1::2]));row['node']={'tag':detail['nodeName'],'id':attributes.get('id'),'class':attributes.get('class'),'kitchenPart':attributes.get('data-kitchen-part'),'sharedSource':'data-scene-v2-source' in attributes}
                        except Exception as e:row['nodeUnavailable']=True
                    try:row['reasons']=cdp.send('LayerTree.compositingReasons',{'layerId':layer['layerId']}).get('compositingReasons',[])
                    except Exception:row['reasonsUnavailable']=True
                    rows.append(row)
                drawn=[r for r in rows if r['drawsContent']]
                return {'label':label,'scene':page.evaluate("document.querySelector('#layered-stage')?.sceneV2Stats?.()??null"),'sharedSourceLayers':sum(bool(r.get('node',{}).get('sharedSource')) for r in rows),'totalLayers':len(rows),'drawnLayers':len(drawn),'sumLayerArea':sum((r['width'] or 0)*(r['height'] or 0) for r in drawn),'layers':rows}
            snapshots=[snapshot('idle')]
            stage=page.locator('#layered-stage').bounding_box()
            for x,y in [(650,450),(500,475),(560,625)]:
                page.mouse.move(stage['x']+stage['width']*x/1344,stage['y']+stage['height']*y/756)
                page.wait_for_timeout(450)
                snapshots.append(snapshot(f'pointer-{x}-{y}'))
            page.wait_for_timeout(3000)
            snapshots.append(snapshot('settled-idle'))
            gpu=browser.new_browser_cdp_session().send('SystemInfo.getInfo')['gpu']
            result={'query':query,'route':route,'cache':'warm' if warm else 'cold','viewport':{'width':width,'height':height},'dpr':dpr,'browser':browser.version,'host':platform.platform(),'expectedState':expect,'softwareGL':software_gl,'physicalDeviceVerified':False,'gpu':{'featureStatus':gpu.get('featureStatus',{}),'devices':gpu.get('devices',[])},'layerTreeAvailable':any(s['totalLayers'] for s in snapshots),'snapshots':snapshots,'errors':errors}
            output.parent.mkdir(parents=True,exist_ok=True);output.write_text(json.dumps(result,indent=2)+'\n')
            for s in snapshots:print(s['label'],s['totalLayers'],s['drawnLayers'],s['sumLayerArea'],flush=True)
            assert not errors,errors
            if expect:assert all(s['totalLayers']>0 and s['scene'] is not None and (s['scene']['active']==(expect=='active')) for s in snapshots),[(s['label'],s['totalLayers']) for s in snapshots]
            browser.close()
    finally:
        server.shutdown();server.server_close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--root',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--query',default='');p.add_argument('--viewport',default='1536x791');p.add_argument('--dpr',type=float,default=2.5);p.add_argument('--entry');p.add_argument('--warm',action='store_true');p.add_argument('--chrome-channel');p.add_argument('--expect-state',choices=['active','native-fallback']);p.add_argument('--software-gl',action='store_true')
    a=p.parse_args();w,h=map(int,a.viewport.split('x'));inspect(a.root.resolve(),a.output,a.query,w,h,a.dpr,a.entry,a.warm,a.chrome_channel,a.expect_state,a.software_gl)
