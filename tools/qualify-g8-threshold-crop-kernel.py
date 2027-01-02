"""Actual Canvas2D source kernel exact support witness across projected scales."""
import functools,http.server,threading,json,pathlib,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path;out=P(sys.argv[2]);out.mkdir()
class Handler(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(P(sys.argv[1]).resolve())));threading.Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as pw:
 b=pw.chromium.launch(headless=True);p=b.new_page()
 p.goto(f"http://127.0.0.1:{server.server_port}/patch/test/kernel.html",wait_until="domcontentloaded")
 q=p.evaluate("""async()=>{const decode=async path=>createImageBitmap(await(await fetch(path)).blob(),{premultiplyAlpha:'premultiply',colorSpaceConversion:'default'}),original=await decode('projector-variant/house-3.webp'),sheets=await Promise.all([decode('threshold-cels/threshold-pulse-0.webp'),decode('threshold-cels/threshold-pulse-1.webp')]),dims=[[32,31,377,277],[158,84,400,321]],H=[258/1.5-28,205/1.5-53,956/1.5,650/1.5],L=[281,181,654,501],M=[377,277,558,405],context=(w,h)=>{const c=new OffscreenCanvas(w,h);return [c,c.getContext('2d',{alpha:true})]};const rows=[];
 for(const scale of [.006,.012,.025,.05,.1,.15,.2,.25,.33,.45,.55,.65,.74]){let peak=0,changed=0,n=0;const sx=scale,sy=scale*.998,ox=13.271,oy=17.389;
  const bx=ox+(H[0]+M[0]/1.5)*sx,by=oy+(H[1]+M[1]/1.5)*sy,bw=(M[2]-M[0])/1.5*sx,bh=(M[3]-M[1])/1.5*sy,l=Math.floor(bx)-1,t=Math.floor(by)-1,r=Math.ceil(bx+bw)+1,bot=Math.ceil(by+bh)+1,w=r-l,h=bot-t;
  for(let i=1;i<=36;i++){let [f,fg]=context(956,650),[c,cg]=context(L[2]-L[0],L[3]-L[1]);fg.drawImage(original,0,0);cg.drawImage(original,-L[0],-L[1]);for(let j=0;j<2;j++){let [cw,ch,x,y]=dims[j],ix=i%8*cw,iy=Math.floor(i/8)*ch;fg.clearRect(x,y,cw,ch);fg.drawImage(sheets[j],ix,iy,cw,ch,x,y,cw,ch);cg.clearRect(x-L[0],y-L[1],cw,ch);cg.drawImage(sheets[j],ix,iy,cw,ch,x-L[0],y-L[1],cw,ch);}
   const [a,ag]=context(w,h),[z,zg]=context(w,h);for(const g of [ag,zg])g.setTransform(sx,0,0,sy,ox-l,oy-t);ag.drawImage(f,...H);zg.drawImage(c,H[0]+L[0]/1.5,H[1]+L[1]/1.5,(L[2]-L[0])/1.5,(L[3]-L[1])/1.5);const aa=ag.getImageData(0,0,w,h).data,zz=zg.getImageData(0,0,w,h).data;for(let k=0;k<aa.length;k++){const d=Math.abs(aa[k]-zz[k]);peak=Math.max(peak,d);changed+=d>1;n++;}}
  rows.push({scale,peak,changed,n});}
 return rows;}""")
 print("KERNEL",json.dumps(q),flush=True);(out/"kernel.json").write_text(json.dumps(q));assert all(x["peak"]<=1 for x in q),q
 b.close()
server.shutdown()
