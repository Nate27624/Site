"""Compare exact legacy rail mask samples and source refinement against v249."""
import argparse,json
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass

def probe(browser,root):
    server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
    Thread(target=server.serve_forever,daemon=True).start()
    try:
        page=browser.new_page(viewport={'width':1200,'height':900})
        errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
        page.goto(f'http://127.0.0.1:{server.server_port}/?scene=legacy',wait_until='domcontentloaded')
        page.wait_for_function("document.querySelector('#scene')?.dataset.engineLayers==='modular' && document.querySelector('#scene').dataset.depthRefined==='true'",timeout=120000)
        data=page.evaluate("""async()=>{
          const active=occluderBounds.filter(o=>o.name.startsWith('front-rail-left-'));
          const url=rasterActorMask(active),im=new Image();im.src=url.slice(5,-2);await im.decode();
          const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
          const g=c.getContext('2d');g.drawImage(im,0,0);const pixels=g.getImageData(0,0,c.width,c.height).data;
          const alpha=(x,y)=>pixels[(Math.floor(y*c.height/mapHeight)*c.width+Math.floor(x*c.width/mapWidth))*4+3];
          const point=(x,y)=>({x,y,alpha:alpha(x,y),contains:active.filter(o=>silhouetteContains(o,x,y)).map(o=>o.name)});
          const solid=[],holes=[],bounds=[Math.floor(Math.min(...active.map(o=>o.minX)))-2,
            Math.floor(Math.min(...active.map(o=>o.minY)))-2,Math.ceil(Math.max(...active.map(o=>o.maxX)))+2,
            Math.ceil(Math.max(...active.map(o=>o.maxY)))+2];
          for(let y=bounds[1];y<=bounds[3];y++)for(let x=bounds[0];x<=bounds[2];x++){
            const p=point(x,y);
            if(p.alpha<8&&[[-.5,0],[.5,0],[0,-.5],[0,.5]].every(([dx,dy])=>alpha(x+dx,y+dy)<24))solid.push(p);
            if(p.alpha===255&&[[-.5,0],[.5,0],[0,-.5],[0,.5]].every(([dx,dy])=>alpha(x+dx,y+dy)===255))holes.push(p);
          }
          const near=(a,b)=>(a.x-325)**2+(a.y-348)**2-((b.x-325)**2+(b.y-348)**2);
          const posts=[['stair-lower-rail-post',432,417],['stair-near-rail-post-0',414,390]].map(([id,x,y])=>{
            const o=occluderByName.get(id),kept=[];
            for(let py=Math.floor(o.minY*2);py<=Math.ceil(o.maxY*2);py++)for(let px=Math.floor(o.minX*2);px<=Math.ceil(o.maxX*2);px++){
              const qx=(px+.5)/2,qy=(py+.5)/2;
              if(silhouetteContains(o,qx,qy))kept.push({x:qx,y:qy});
            }
            kept.sort((a,b)=>(a.x-x)**2+(a.y-y)**2-((b.x-x)**2+(b.y-y)**2));
            return {id,old:[x,y],oldContained:silhouetteContains(o,x,y),retainedCount:kept.length,
              nearest:kept.slice(0,6),materialOwned:o.railMaterialOwned===true};
          });
          async function svgSamples(list,coords){
            const im=new Image();im.src=actorMask(list).slice(5,-2);await im.decode();
            const c=document.createElement('canvas');c.width=mapWidth;c.height=mapHeight;
            const g=c.getContext('2d');g.drawImage(im,0,0,mapWidth,mapHeight);
            return coords.map(([x,y])=>({x,y,alpha:g.getImageData(x,y,1,1).data[3]}));
          }
          const nearRails=occluderBounds.filter(o=>o.name.startsWith('stair-near-rail-'));
          const svgFront=await svgSamples(active,[[325,348],[332,347]]);
          const svgStair=await svgSamples(nearRails,[[474,300],[440,330],[486,305],[470,343]]);
          const painter=document.createElement('canvas');painter.width=1670;painter.height=941;
          const pg=painter.getContext('2d');pg.scale(painter.width/mapWidth,painter.height/mapHeight);drawPainterBaseline(pg);
          const pp=pg.getImageData(0,0,painter.width,painter.height).data;
          const painterAlpha=(x,y)=>pp[(Math.floor(y*painter.height/mapHeight)*painter.width+Math.floor(x*painter.width/mapWidth))*4+3];
          const painterSamples=[[230,260],[310,319],[315,319],[320,319],[230,259],[231,260],[234,263]]
              .map(([x,y])=>({x,y,alpha:painterAlpha(x,y)}));
          const painterSolid=[];
          for(let y=207;y<=284;y++)for(let x=195;x<=409;x++){
            if([[-2,0],[0,-2],[0,0],[2,0],[0,2],[4,0]].every(([dx,dy])=>painterAlpha(x+dx,y+dy)===255))painterSolid.push({x,y});
          }
          painterSolid.sort((a,b)=>(a.x-230)**2+(a.y-260)**2-((b.x-230)**2+(b.y-260)**2));
          const cpoints=[[325,348],[325,357],[431.25,417.25],[414,390],[474,300],[440,330]];
          const cursorStates=cpoints.map(([x,y])=>{const q=cursorPresentation(x,y,22,22);
            return {x,y,mode:q.mode,phasing:q.phasing,coverage:q.coverage,objects:q.objects};});
          return {railIds:active.map(o=>o.name),bounds,oldSamples:[point(325,348),point(332,347)],
            solid:solid.sort(near).slice(0,12),open:holes.sort(near).slice(0,12),posts,svgFront,svgStair,painterSamples,painterSolid:painterSolid.slice(0,12),cursorStates,source:[c.width,c.height]};
        }""")
        page.close();return {'result':data,'errors':errors}
    finally:server.shutdown();server.server_close()

if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__);p.add_argument('--before',type=Path,required=True);p.add_argument('--after',type=Path,required=True);p.add_argument('--output',type=Path,required=True)
    a=p.parse_args()
    with sync_playwright() as sp:
        browser=sp.chromium.launch();result={'baseline':probe(browser,a.before.resolve()),'candidate':probe(browser,a.after.resolve())};browser.close()
    a.output.parent.mkdir(parents=True,exist_ok=True);a.output.write_text(json.dumps(result,indent=2)+'\n');print(json.dumps(result,indent=2))
