"""Isolate sampled rotating portal spirals; no production renderer changes."""
import argparse
import json
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parents[1]
p=argparse.ArgumentParser(description=__doc__);p.add_argument("--out",type=Path,required=True);a=p.parse_args()
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
JS="""async()=>{
 const {paintRadialHalo:glow}=await import('/src/engine/render/radial-light.js');
 const {sin,cos,PI}=Math,tau=2*PI,colors=['#59ceff','#b877ff','#428bff'];
 const opening=new Path2D('M21 179V76C21 49 39 31 58 29C77 28 89 44 89 69V165Z');
 function make(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
 function dot(g,x,y,r,color){g.fillStyle=color;g.beginPath();g.arc(x,y,r,0,tau);g.fill();}
 function spiral(g,j,phase,mod){
  g.beginPath();
  for(let i=0;i<=155;i++){const u=i/155,b=phase+u*8.1,r=(3+u*33)*(1+.035*sin(4*u*8.1+mod));g.lineTo(r*cos(b),r*sin(b));}
  const color=colors[j],tint=g.createRadialGradient(0,0,0,0,0,38);
  tint.addColorStop(0,color);tint.addColorStop(.7,color);tint.addColorStop(.91,color+'55');tint.addColorStop(1,color+'00');
  g.lineCap='round';for(const [w,alpha] of [[6,.08],[2.5,.2],[.72,.72]]){g.strokeStyle=tint;g.lineWidth=w;g.globalAlpha=alpha;g.stroke();}
 }
 function build(n,res){
  const started=performance.now(),tiles=[];
  for(let j=0;j<3;j++)for(let i=0;i<n;i++){
   const c=make(84*res,84*res),g=c.getContext('2d');g.setTransform(res,0,0,res,42*res,42*res);g.globalCompositeOperation='lighter';
   spiral(g,j,0,tau*i/n);tiles.push(c);
  }
  return {n,res,tiles,bakeMs:performance.now()-started,pixels:tiles.length*tiles[0].width*tiles[0].height};
 }
 const cache=build(16,3);
 function paint(g,scale,t,pull,mode){
  g.resetTransform();g.clearRect(0,0,185*scale,300*scale);g.save();g.setTransform(scale,0,0,scale,-828*scale,-315*scale);
  g.translate(834,317);g.scale(1.55,1.55);g.clip(opening);g.translate(55,98);g.transform(1,-.19,0,1.72,0,0);
  const sky=g.createRadialGradient(0,0,0,0,0,48);
  ['#d1ffff','#775bf5','#372a9b','#211361','#110c3c'].forEach((c,i)=>sky.addColorStop([0,.09,.32,.75,1][i],c));
  g.fillStyle=sky;g.fillRect(-48,-60,96,120);
  g.globalCompositeOperation='lighter';
  for(let i=0;i<74;i++){const b=i*2.4+t*.09,r=3+(i*17.31+t*.9)%49;g.globalAlpha=.42+.33*sin(t*1.15+i);dot(g,r*cos(b),r*sin(b),i%9?.29:.62,'#bbeaff');}
  for(let j=0;j<3;j++){
   const phase=t*.34+j*tau/3+pull*.9;
   if(mode==='native'){
    // Literal original b/r expression rather than the algebraically
    // identical cache-coordinate expression, keeping native reference.
    g.beginPath();for(let i=0;i<=155;i++){const u=i/155,b=phase+u*8.1,r=(3+u*33)*(1+.035*sin(4*b+t*.6));g.lineTo(r*cos(b),r*sin(b));}
    const color=colors[j],tint=g.createRadialGradient(0,0,0,0,0,38);
    tint.addColorStop(0,color);tint.addColorStop(.7,color);tint.addColorStop(.91,color+'55');tint.addColorStop(1,color+'00');
    g.lineCap='round';for(const [w,alpha] of [[6,.08],[2.5,.2],[.72,.72]]){g.strokeStyle=tint;g.lineWidth=w;g.globalAlpha=alpha;g.stroke();}
   }else{
    const index=(((4*phase+t*.6)%tau+tau)%tau)/tau*cache.n,k=Math.floor(index),f=index-k;
    g.save();g.rotate(phase);
    if(mode==='nearest'){g.globalAlpha=1;g.drawImage(cache.tiles[j*cache.n+Math.round(index)%cache.n],-42,-42,84,84);}
    else {g.globalAlpha=1-f;g.drawImage(cache.tiles[j*cache.n+k],-42,-42,84,84);if(f>0){g.globalAlpha=f;g.drawImage(cache.tiles[j*cache.n+(k+1)%cache.n],-42,-42,84,84);}}
    g.restore();
   }
  }
  g.globalAlpha=.9;glow(g,0,0,8+pull*14,'#79edff',.65);dot(g,0,0,1.7+pull*4,'#ecffff');g.restore();
 }
 function compare(x,y){let total=0,over=0,pixels=x.length/4;for(let i=0;i<x.length;i+=4){
  let max=0;for(let j=0;j<3;j++){const d=Math.abs(x[i+j]*x[i+3]/255-y[i+j]*y[i+3]/255);total+=d;max=Math.max(max,d);}
  max=Math.max(max,Math.abs(x[i+3]-y[i+3]));if(max>10)over++;
 }return {mean:total/(pixels*3),fractionOver10:over/pixels};}
 const samples=[],timing=[];
 for(const scale of [1,2]){
  const makeTarget=()=>make(185*scale,300*scale),normal=makeTarget(),test=makeTarget(),a=normal.getContext('2d',{willReadFrequently:true}),b=test.getContext('2d',{willReadFrequently:true});
  const data=g=>g.getImageData(36*scale,44*scale,111*scale,239*scale).data;
  for(let i=0;i<24;i++){const t=i*.413+.17,pull=i%4===0?.8:0;paint(a,scale,t,pull,'native');const x=data(a);
   for(const mode of ['nearest','lerp']){paint(b,scale,t,pull,mode);samples.push({scale,t,pull,mode,...compare(x,data(b))});}
  }
  // Forced raster completion occurs at the end of each timed batch only,
  // separated from the 24 exact source pixel comparisons above. No FPS claim.
  for(let round=0;round<4;round++)for(const mode of round%2?['lerp','native','nearest']:['nearest','native','lerp']){
   const c=makeTarget(),g=c.getContext('2d',{willReadFrequently:true});const start=performance.now();
   for(let i=0;i<90;i++)paint(g,scale,i*.041+.3,i%7===0?.8:0,mode);
   const submit=performance.now()-start;g.getImageData(0,0,1,1);timing.push({scale,round,mode,submitMs:submit,totalMs:performance.now()-start});
  }
 }
 return {tileCount:cache.tiles.length,tilePixels:cache.pixels,bakeMs:cache.bakeMs,samples,timing};
}"""
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch();page=b.new_page()
        # Navigate blank source-local fixture rather than booting house.
        page.goto(f'http://127.0.0.1:{server.server_port}/assets/layered/')
        data=page.evaluate(JS);a.out.parent.mkdir(parents=True,exist_ok=True);a.out.write_text(json.dumps(data,indent=2))
        from statistics import median
        for scale in (1,2):
            for mode in ('nearest','lerp'):
                rows=[r for r in data['samples'] if r['scale']==scale and r['mode']==mode]
                print(scale,mode,'worst',max(r['mean'] for r in rows),max(r['fractionOver10'] for r in rows),'native ms',median(r['totalMs'] for r in data['timing'] if r['scale']==scale and r['mode']=='native'),'cel',median(r['totalMs'] for r in data['timing'] if r['scale']==scale and r['mode']==mode),flush=True)
        print('cache',data['tileCount'],data['tilePixels'],data['bakeMs'],flush=True);b.close()
finally:server.shutdown();server.server_close()
