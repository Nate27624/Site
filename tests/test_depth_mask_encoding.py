"""Compare the actual browser raster of row-strip and merged-rectangle SVG masks."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(root)))
Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as p:
        browser=p.chromium.launch()
        page=browser.new_page()
        page.goto(f"http://127.0.0.1:{server.server_port}/tests/")
        result=page.evaluate("""async()=>{
          const {depthMaskRectangles}=await import('/src/player/depth/mask-rectangles.js');
          const W=96,H=112;
          function old(data){
            const lines=['','','',''];
            for(let y=0;y<H;y++){
              let k=0,start=0;
              for(let x=0;x<=W;x++){
                const a=x<W?data[y*W+x]:0,next=a<78?0:a<139?1:a<206?2:3;
                if(next===k)continue;
                if(k)lines[k]+='M'+start+' '+y+'h'+(x-start)+'v1H'+start+'Z';
                start=x;k=next;
              }
            }return lines;
          }
          async function paint(lines,scale){
            const svg='<svg xmlns="http://www.w3.org/2000/svg" width="'+(48*scale)+'" height="'+(56*scale)+'" viewBox="0 0 48 56"><defs><mask id="m" maskUnits="userSpaceOnUse" maskContentUnits="userSpaceOnUse" x="0" y="0" width="48" height="56" mask-type="luminance"><rect width="48" height="56" fill="white"/><g transform="scale(.5)" fill="black">'+[.2,.43,.62].map((opacity,i)=>'<path opacity="'+opacity+'" d="'+lines[i+1]+'"/>').join('')+'</g></mask></defs><rect width="48" height="56" fill="#ab763d" mask="url(#m)"/></svg>';
            const im=new Image();im.src='data:image/svg+xml,'+encodeURIComponent(svg);await im.decode();
            const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
            const g=c.getContext('2d');g.drawImage(im,0,0);return g.getImageData(0,0,c.width,c.height).data;
          }
          const results=[];
          for(const name of ['solid','step','curved','random']){
            const data=new Uint8Array(W*H);let seed=191;
            for(let y=0;y<H;y++)for(let x=0;x<W;x++){
              seed=(seed*1664525+1013904223)>>>0;
              data[y*W+x]=name==='solid'?230:name==='step'?(x<40+y/3?90:220):name==='curved'?(Math.hypot((x-48)*.8,y-56)<30?230:Math.hypot(x-48,y-56)<48?140:0):seed>>>24;
            }
            const a=old(data),b=depthMaskRectangles(W,H,data,null).lines;
            for(const scale of [1,2,3]){
              const aa=await paint(a,scale),bb=await paint(b,scale);let max=0,sum=0;
              for(let i=0;i<aa.length;i++){const d=Math.abs(aa[i]-bb[i]);max=Math.max(max,d);sum+=d}
              results.push({name,scale,max,mae:sum/aa.length,oldBytes:a.join('').length,newBytes:b.join('').length});
            }
          }
          return results;
        }""")
        browser.close()
        for row in result:
            print(row,flush=True)
            assert row["max"]<=1 and row["mae"]<=0.02,row
finally:
    server.shutdown();server.server_close()
print("Merged rectangles and row-strip SVG depth masks rasterize equivalently.")
