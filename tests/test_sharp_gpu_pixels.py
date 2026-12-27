"""Tiny exact real-WebGL pixel test; software GL tests correctness only."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
server=ThreadingHTTPServer(('127.0.0.1',0),partial(SimpleHTTPRequestHandler,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
url=f'http://127.0.0.1:{server.server_port}/gpu-fixture'
try:
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
        page=browser.new_page();page.route(url,lambda r:r.fulfill(status=200,content_type='text/html',body='<html><body></body></html>'));page.goto(url)
        result=page.evaluate("""async()=>{
          const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
          const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');
          const output=Object.assign(document.createElement('canvas'),{width:120,height:110});document.body.append(output);
          function source(id,z,color,geometry,effects){const element=Object.assign(document.createElement('canvas'),{width:100,height:50});const ctx=element.getContext('2d');ctx.fillStyle=color;ctx.fillRect(0,0,100,50);return {id,element,w:100,h:50,visible:true,root:null,registered:true,z,localZ:0,nestedZ:0,order:z,revision:0,geometry,alpha:1,effects};}
          const rail=source('rail',1,'rgb(200,100,50)',[10,5,110,5,10,55,110,55],{clip:[0,0,.75,1],ramp:[0,0]});
          const rocket=source('rocket',2,'rgb(10,200,100)',[10,60,110,60,10,110,110,110],{clip:[0,0,1,1],ramp:[.18,.34]});
          const retained=createRetainedScene();retained.add(rail);retained.add(rocket);
          const registry={retained,records:[rail,rocket],geometrySerial:0,shadowSerial:0,shadows:new Map([[rail.element,{u:35,v:50,rx:25,ry:25,alpha:.25}]])};
          const renderer=createGpuSceneBackend(output,registry,()=>{}, {sharpGpu:true,allowSoftwareGpu:true});if(!renderer)return {error:'no WebGL2 atlas'};
          while(!renderer.prime()){}renderer.render();const gl=output.getContext('webgl2');
          const px=(x,y)=>{const p=new Uint8Array(4);gl.readPixels(x,output.height-1-y,1,1,gl.RGBA,gl.UNSIGNED_BYTE,p);return Array.from(p);};
          const result={inside:px(15,10),outside:px(100,25),shadow:px(45,30),mask0:px(15,80),mask1:px(100,80)};
          rail.effects={clip:[0,0,.5,1],ramp:[0,0]};retained.geometryChanged(rail);renderer.render();
          result.newClip=px(75,25);result.preserved=px(15,10);
          const brush=rail.element.getContext('2d');brush.fillStyle='rgb(15,190,75)';brush.fillRect(10,5,4,4);rail.revision++;retained.textureChanged(rail,[10,5,4,4]);const update=renderer.render();
          result.partial=px(21,11);result.neighbor=px(15,10);result.uploadPixels=update.uploadPixels;result.retained=renderer.retainedStats();
          brush.fillStyle='rgb(40,80,225)';brush.fillRect(4,3,3,2);brush.fillRect(16,40,2,3);rail.revision++;retained.textureChanged(rail,[[4,3,3,2],[16,40,2,3]]);const multi=renderer.render();
          result.multi=[px(15,9),px(27,46),px(20,15)];result.multiUploadPixels=multi.uploadPixels;result.multiPartialUploads=renderer.retainedStats().partialUploads;
          const patchRect=[8,40,3,3];brush.fillStyle='#ff9900';brush.fillRect(...patchRect);const bitmap=await createImageBitmap(rail.element,...patchRect,{premultiplyAlpha:'premultiply'});rail.revision++;
          const external=renderer.publishExternalPatches(rail,[{rect:patchRect,source:bitmap}]);renderer.render();result.external=px(19,46);result.externalNeighbor=px(15,10);result.externalPixels=external.uploadPixels;bitmap.close();
          rail.revision++;try{renderer.publishExternalPatches(rail,[{rect:[99,99,2,2],source:bitmap}]);result.badPatch=false;}catch{result.badPatch=true;}

          renderer.dispose();return result;
        }""")
        assert 'error' not in result,result
        assert result['outside']==[0,0,0,0] and result['mask0']==[0,0,0,0],result
        assert all(abs(a-b)<=2 for a,b in zip(result['inside'],[200,100,50,255])),result
        assert all(abs(a-b)<=4 for a,b in zip(result['shadow'],[156,80,46,255])),result
        assert all(abs(a-b)<=2 for a,b in zip(result['mask1'],[10,200,100,255])),result
        assert result['newClip']==[0,0,0,0] and result['preserved']==result['inside'] and result['retained']['vertexAllocations']==1 and result['retained']['vertexUpdates']==1,result
        assert result['partial']==[15,190,75,255] and result['neighbor']==result['inside'] and result['uploadPixels']==16 and result['retained']['partialUploads']==1,result
        assert result['multi'][0]==[40,80,225,255] and result['multi'][1]==[40,80,225,255] and result['multi'][2]==result['inside'] and result['multiUploadPixels']==12 and result['multiPartialUploads']==3,result
        assert result['external']==[255,153,0,255] and result['externalNeighbor']==result['inside'] and result['externalPixels']==9 and result['badPatch'],result
        browser.close();print('Actual GL pixels: masked ramp, clipped rail and in-order receiver shading:',result)
finally:server.shutdown();server.server_close()
