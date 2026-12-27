"""Compare localized compositor replay to full-frame drawing through real Canvas2D.

The fixture deliberately overlaps translucent layers and exercises geometry,
visibility, ordering, reaction-source changes, and the end of the interaction.
"""
import os
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]

class QuietHandler(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass

server = ThreadingHTTPServer(('127.0.0.1', 0), partial(QuietHandler, directory=str(root)))
Thread(target=server.serve_forever, daemon=True).start()
url = f'http://127.0.0.1:{server.server_port}/replay-fixture'
try:
    with sync_playwright() as p:
        browser = getattr(p,os.environ.get("REALM_BROWSER","chromium")).launch()
        page = browser.new_page()
        page.route(url, lambda r: r.fulfill(status=200, content_type='text/html', body='<!doctype html><title>Replay fixture</title>'))
        page.goto(url)
        result = page.evaluate("""async()=> {
            const {createCanvasSceneBackend}=await import('/src/engine/render/scene-v2/canvas-backend.js');
            const W=160,H=96;
            const canvas=(w,h)=>Object.assign(document.createElement('canvas'),{width:w,height:h});
            const rect=(r,x,y,w,h)=>{r.geometry=[x,y,x+w,y,x,y+h,x+w,y+h];};
            const records=[];
            function make(id,z,x,y,w,h,alpha=1,grade=false) {
                const element=canvas(28,24);
                const r={id,order:records.length,z,localZ:0,nestedZ:0,w:28,h:24,element,
                    revision:0,geometryRevision:0,visible:true,alpha,grade};
                rect(r,x,y,w,h);
                records.push(r);return r;
            }
            function paint(r,phase) {
                const ctx=r.element.getContext('2d');
                ctx.clearRect(0,0,28,24);
                const grad=ctx.createLinearGradient(0,0,28,24);
                grad.addColorStop(0,`hsla(${(phase*9+r.order*37)%360},75%,58%,.86)`);
                grad.addColorStop(1,'rgba(32,16,100,.22)');
                ctx.fillStyle=grad;
                ctx.fillRect(0,0,28,24);
                ctx.fillStyle='rgba(239,222,166,.65)';
                ctx.beginPath();ctx.arc(5+phase%15,10,6,0,Math.PI*2);ctx.fill();
                r.revision++;
            }
            make('background',0,0,0,W,H);
            make('sand',1,20,8,95,73,.87,true);
            const a=make('water-a',2,67.25,28.25,16,15,.86);
            make('stones',3,56,23,34,24,.91,true);
            const b=make('water-b',4,75,30,14,11,.73);
            make('lamp',5,72,22,27,34,.62);
            const c=make('water-c',6,82,31,10,12,.98);
            const foreground=make('leaves',7,68,24,22,25,.88);
            make('distant',8,121,8,30,20,.94);
            for(const r of records)paint(r,0);
            const output=canvas(W,H),reference=canvas(W,H);
            const registry={records};
            const optimized=createCanvasSceneBackend(output,registry);
            const exact=createCanvasSceneBackend(reference,registry,{sourceGradeCache:false});
            let misses=0,largestMean=0,largestDelta=0,localFrames=0,localDraws=0;
            function compare(frame,localized) {
                const draw=optimized.render({cache:true,localized});
                exact.render({cache:false});
                const x=output.getContext('2d').getImageData(0,0,W,H).data;
                const y=reference.getContext('2d').getImageData(0,0,W,H).data;
                let sum=0,max=0;
                for(let i=0;i<x.length;i++){
                    const ai=i|3;
                    // Alpha-weighted comparison ignores unobservable transparent RGB.
                    const d=i===ai?Math.abs(x[i]-y[i]):Math.abs(x[i]*x[ai]-y[i]*y[ai])/255;
                    sum+=d;max=Math.max(max,d);
                }
                const mean=sum/x.length;
                largestMean=Math.max(largestMean,mean);largestDelta=Math.max(largestDelta,max);
                if(mean>.25)misses++;
                if(localized&&frame>4&&draw.drawCalls<=7){localFrames++;localDraws+=draw.drawCalls;}
            }
            for(let frame=0;frame<112;frame++){
                let localized=true;
                if(frame<75||frame>95){paint(a,frame);paint(b,frame+4);}
                if(frame>=18&&frame<31)paint(c,frame+9);
                if(frame===35){rect(b,77,31,14,10);b.geometryRevision++;}
                if(frame===40){foreground.visible=false;foreground.geometryRevision++;}
                if(frame===46){foreground.visible=true;foreground.geometryRevision++;}
                if(frame===51){foreground.alpha=.41;foreground.geometryRevision++;}
                if(frame===56){foreground.z=1.5;foreground.geometryRevision++;}
                if(frame===63){paint(records[8],frame);}
                if(frame===80||frame===96){paint(records[1],frame);paint(records[3],frame);}
                if(frame>=75&&frame<=95)localized=false;
                compare(frame,localized);
            }
            const pixels=optimized.cacheStats().pixels,grade=optimized.cacheStats().grade;
            optimized.dispose();exact.dispose();
            return {misses,largestMean,largestDelta,localFrames,localDraws,pixels,grade,released:optimized.cacheStats().pixels,gradeReleased:optimized.cacheStats().grade.pixels};
        }""")
        assert result['misses'] == 0, result
        assert result['localFrames'] >= 45, result
        assert result['pixels'] <= 160*96*2 and result['released'] == 0, result
        assert result['grade']['builds'] >= 6 and result['grade']['hits'] > 0 and result['gradeReleased'] == 0, result
        print('Localized replay preserves full composition through source changes:', result)
        browser.close()
finally:
    server.shutdown()
