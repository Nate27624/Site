"""Opt-in GPU surface uses original textures, source-over and dirty uploads."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=str(ROOT)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch();page=browser.new_page()
        page.route('**/gpu-batch-check.html',lambda route:route.fulfill(body='<!doctype html><title>GPU batch check</title>',content_type='text/html'))
        page.goto(f'http://127.0.0.1:{server.server_port}/gpu-batch-check.html')
        outcome=page.evaluate("""async()=>{
          const {createGpuBatchSurface}=await import('/src/engine/render/gpu-batch-surface.js');
          const canvas=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c;};
          let A=canvas(24,28),B=canvas(20,24);const ag=A.getContext('2d'),bg=B.getContext('2d');
          ag.fillStyle='#e65a22';ag.fillRect(0,0,24,13);ag.fillStyle='#2244cc88';ag.fillRect(3,13,18,15);
          bg.fillStyle='#28b560b0';bg.fillRect(0,0,20,24);bg.clearRect(5,6,4,8);
          const box={x:100,y:200,w:64,h:64},members=[{o:{c:A},box:{x:102,y:205,w:24,h:28},imageRendering:'auto'},{o:{c:B},box:{x:112,y:214,w:20,h:24},imageRendering:'auto'}];
          const output=canvas(64,64);let lost=false;
          const gpu=createGpuBatchSurface(output,members,box,()=>lost=true);if(!gpu)return {supported:false};
          const reference=canvas(64,64),ctx=reference.getContext('2d'),read=canvas(64,64),rg=read.getContext('2d');
          const compare=()=>{
            ctx.clearRect(0,0,64,64);for(const m of members)ctx.drawImage(m.o.c,m.box.x-box.x,m.box.y-box.y,m.box.w,m.box.h);
            rg.clearRect(0,0,64,64);rg.drawImage(output,0,0);let worst=0,pixels=0;
            const a=ctx.getImageData(0,0,64,64).data,b=rg.getImageData(0,0,64,64).data;
            for(let i=0;i<a.length;i+=4){let max=Math.abs(a[i+3]-b[i+3]);for(let k=0;k<3;k++){
             const premulA=a[i+k]*a[i+3]/255,premulB=b[i+k]*b[i+3]/255;max=Math.max(max,Math.abs(premulA-premulB));
            }worst=Math.max(worst,max);if(max>2)pixels++;}
            return {worst,pixels};
          };
          const ok=gpu.draw(box),first=compare();
          ag.clearRect(0,0,24,28);ag.fillStyle='#be7ccc';ag.fillRect(0,0,24,28);
          const next=gpu.draw({x:102,y:205,w:24,h:28},new Set([A])),second=compare(),stats=gpu.stats();gpu.dispose();
          return {supported:true,ok,next,first,second,stats,lost};
        }""")
        print(outcome,flush=True)
        if outcome['supported']:
            assert outcome['ok'] and outcome['next'] and not outcome['first']['pixels'] and not outcome['second']['pixels'],outcome
            assert outcome['stats']['uploads']==3 and outcome['stats']['draws']==4,outcome
        else:print('WebGL2 unavailable: normal independent source fallback remains applicable.')
        browser.close()
finally:
    server.shutdown();server.server_close()
