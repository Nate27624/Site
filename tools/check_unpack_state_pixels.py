"""Verify exact pixels and default GL unpack state across mixed upload batches."""
import argparse
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
from renderer_acceptance import server_for,artifact

p=argparse.ArgumentParser(description=__doc__);p.add_argument("--baseline",type=Path,required=True);p.add_argument("--candidate",type=Path,required=True);p.add_argument("--out",type=Path,required=True);p.add_argument("--chrome-channel");a=p.parse_args()
servers={name:server_for(path.resolve()) for name,path in [("baseline",a.baseline),("candidate",a.candidate)]}
JS="""async()=>{
 const {createGpuSceneBackend}=await import('/src/engine/render/scene-v2/gpu-backend.js');
 const {createRetainedScene}=await import('/src/engine/render/scene-v2/retained-scene.js');
 const proto=WebGL2RenderingContext.prototype,store=proto.pixelStorei;let unpackCalls=0;
 proto.pixelStorei=function(p,v){if([this.UNPACK_ROW_LENGTH,this.UNPACK_SKIP_PIXELS,this.UNPACK_SKIP_ROWS].includes(p))unpackCalls++;return store.call(this,p,v);};
 function canvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
 const world=canvas(96,64),back=canvas(96,64),sprite=canvas(24,20),detail=canvas(13,15);
 const b=back.getContext('2d');b.fillStyle='#203040';b.fillRect(0,0,96,64);
 const g=sprite.getContext('2d');g.fillStyle='#fbab60';g.fillRect(0,0,24,20);g.fillStyle='#83eaff';g.fillRect(2,2,6,6);
 const d=detail.getContext('2d');d.fillStyle='#f080b0';d.fillRect(0,0,13,15);
 const mask=canvas(18,20),mp=mask.getContext('2d');mp.fillStyle='#ccddff9a';mp.fillRect(3,4,12,12);
 const masked=new Image();masked.src=mask.toDataURL('image/png');await masked.decode();
 const backdrop=new Image();backdrop.src=back.toDataURL('image/png');await backdrop.decode();
 const graph=createRetainedScene();
 function record(id,c,geometry,z,key=id){return {id,textureId:key,element:c,w:c.naturalWidth||c.width,h:c.naturalHeight||c.height,geometry,z,localZ:0,nestedZ:0,order:z,visible:true,registered:true,alpha:1,revision:0,geometryRevision:0};}
 const r=record('sprite',sprite,[8,7,32,7,8,27,32,27],1),q=record('detail',detail,[48,20,61,20,48,35,61,35],2),shared=record('static-copy',detail,[68,38,81,38,68,53,81,53],3,'detail');
 const clipped=record('masked',masked,[28,18,46,18,28,38,46,38],4);
 clipped.coverage=[3/18,4/20,15/18,16/20];clipped.grade=true;
 clipped.effects={ramp:[.2,.8]};
 r.grade=true;q.part={};shared.part={};shared.alpha=.63;
 for(const item of [record('back',backdrop,[0,0,96,0,0,64,96,64],0),r,q,shared,clipped])graph.add(item);
 const registry={retained:graph,get gpuRecords(){return graph.ordered},records:graph.ordered,geometrySerial:0,shadows:new Map([[r.element,{u:40,v:65,rx:35,ry:25,alpha:.38}]])};
 const backend=createGpuSceneBackend(world,registry,()=>{},{sharpGpu:true,allowSoftwareGpu:true,cropImmutableAlpha:true});
 if(!backend)throw Error('GPU unavailable');
 const gl=world.getContext('webgl2'),frames=[];
 function defaults(){if([gl.UNPACK_ROW_LENGTH,gl.UNPACK_SKIP_PIXELS,gl.UNPACK_SKIP_ROWS].some(p=>gl.getParameter(p)!==0))throw Error('Unpack state leaked outside upload batch');}
 let done=false;while(!done){done=backend.prime();defaults();}
 let failNextPartial=false,fallbacks=0;const tex=gl.texSubImage2D.bind(gl);
 gl.texSubImage2D=(...args)=>{if(failNextPartial&&gl.getParameter(gl.UNPACK_ROW_LENGTH)>0){failNextPartial=false;fallbacks++;throw Error('injected partial upload failure');}return tex(...args);};
 for(let i=0;i<40;i++){
  if(i%5===0){g.fillStyle=i%2?'#66eb83':'#d060fa';g.fillRect(0,0,24,20);r.revision++;graph.textureChanged(r,null);}
  else{const x=(i*3)%16,y=(i*5)%12;g.clearRect(x,y,5,5);g.fillStyle=i%2?'#ab89ff90':'#60ffeab0';g.fillRect(x,y,5,5);
   g.fillStyle='#ff2030';g.fillRect(18,15,3,3);r.revision++;graph.textureChanged(r,[[x,y,5,5],[18,15,3,3]]);}
  if(i%4===0){d.fillStyle=i%8?'#b711cc':'#11bbcc';d.fillRect(0,0,13,15);q.revision++;graph.textureChanged(q,null);}
  else{const x=(i*2)%9,y=(i*3)%11;d.clearRect(x,y,3,3);d.fillStyle='#73dcad80';d.fillRect(x,y,3,3);q.revision++;graph.textureChanged(q,[x,y,3,3]);}
  if(i===13||i===20){r.visible=i===20;graph.geometryChanged(r,{visible:true});}
  if(i===30)failNextPartial=true;
  if(i%3===0){const x=8+(i%17);r.geometry=[x,7,x+24,7,x,27,x+24,27];graph.geometryChanged(r);}
  if(i===26){r.z=4;graph.geometryChanged(r,{order:true});}
  const stats=backend.render();defaults();const bytes=new Uint8Array(96*64*4);gl.readPixels(0,0,96,64,gl.RGBA,gl.UNSIGNED_BYTE,bytes);
  if(gl.getError()!==gl.NO_ERROR)throw Error('GL readback failure');
  frames.push({data:Array.from(bytes),uploads:stats.uploads,pixels:stats.uploadPixels});
 }
 const setup=backend.setupPhases();backend.dispose();return {frames,setup,unpackCalls,fallbacks};
}"""
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(args=['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'],**({'channel':a.chrome_channel} if a.chrome_channel else {}));values={}
        for name,server in servers.items():
            page=b.new_page();url=f"http://127.0.0.1:{server.server_port}/__atlas-page-proof"
            page.route(url,lambda route:route.fulfill(status=200,content_type="text/html",body="<html><body></body></html>"));page.goto(url)
            values[name]=page.evaluate(JS);page.close()
        b.close()
    errors=[]
    for index,(x,y) in enumerate(zip(values["baseline"]["frames"],values["candidate"]["frames"])):
        count=sum(a!=b for a,b in zip(x["data"],y["data"]))
        if count:errors.append({"frame":index,"differentChannels":count,"maxDelta":max(abs(a-b) for a,b in zip(x["data"],y["data"]))})
    result={"artifacts":{"baseline":artifact(a.baseline),"candidate":artifact(a.candidate)},"frames":len(values["baseline"]["frames"]),"errors":errors,
        "setup":values["candidate"]["setup"],
        "unpackCalls":{name:v['unpackCalls'] for name,v in values.items()},
        "fallbacks":{name:v['fallbacks'] for name,v in values.items()},
        "transfer":{name:[{k:r[k] for k in ("uploads","pixels")} for r in v["frames"]] for name,v in values.items()}}
    a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(result,indent=2));print({k:v for k,v in result.items() if k!="transfer"},flush=True)
    assert not errors,errors
    assert result['transfer']['baseline']==result['transfer']['candidate'],result['transfer']
    assert result['fallbacks']=={'baseline':1,'candidate':1},result['fallbacks']
    assert result['unpackCalls']['candidate']<result['unpackCalls']['baseline'],result['unpackCalls']
finally:
    for server in servers.values():server.shutdown();server.server_close()
