"""Exact original stew candidate browser: trusted inputs, local actual ordered draw and independent source reference."""
import pathlib,sys,json,threading,http.server,functools,base64,io,traceback
from playwright.sync_api import sync_playwright
from PIL import Image,ImageChops
P=pathlib.Path;root=P(sys.argv[1]);out=P(sys.argv[2]);out.mkdir(exist_ok=True)
seal=json.loads((root/"stew-seal.json").read_text());report={"seal":seal,"scope":"hosted software actual browser, no physical FPS","cases":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
def need(q,m):
 if not q:raise AssertionError(m)
class H(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(H,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{srv.server_port}/patch/test/g7-coalesce.html?softwareCorrectness=1&profile=1"
def boot(b,w,h,reduced=False):
 c=b.new_context(viewport={"width":w,"height":h},device_scale_factor=1,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page();err=[];p.on("pageerror",lambda e:err.append(str(e)))
 p.add_init_script("""window.__STEW_TRUST=[];document.addEventListener('click',e=>window.__STEW_TRUST.push({trusted:e.isTrusted,x:e.clientX,y:e.clientY}),true)""")
 p.goto(url,wait_until="domcontentloaded");p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
 need(p.evaluate("window.__NATIVE_READY===true"),p.evaluate("window.__NATIVE_ERROR"))
 a=p.evaluate("__nativeWorldProfile()");need(a["sourceSeal"]["buildCommit"]==seal["commit"] and a["sourceSeal"]["buildTree"]==seal["tree"] and a["device"]["gpuWitness"]["correctnessOnly"],"exact stage")
 need(a["sourceCounters"]["kitchenStew"]["staticUploads"]==2,"source GPU owner")
 return c,p,err
def state(p):return p.evaluate("window.__STEW_LATEST")
def click_at(p,x,y):
 a=state(p);sx,sy,ox,oy=a["projection"];v=a["view"];p.mouse.click((ox+x*sx)*v["w"]/v["width"],(oy+y*sy)*v["h"]/v["height"])
def capture(p,label):
 p.evaluate("id=>{window.__STEW_CAPTURE_RESULT=null;window.__STEW_CAPTURE={id}}",label)
 if p.evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches"):p.mouse.move(700,350);p.mouse.move(702,352)
 p.wait_for_function("id=>window.__STEW_CAPTURE_RESULT?.id===id",arg=label,timeout=15000)
 q=p.evaluate("window.__STEW_CAPTURE_RESULT")
 # Independently derive exact authored cropped source and post correction
 # from original source text, not the new descriptor renderer.
 v=p.evaluate("""async q=>{
 const source=await (await fetch('/patch/test/stew-variant/kitchen-bistro-original.js')).text(),literal=source.split("animate('simmer',[365,256,77,99],g=>{")[1].split("},effectPhase(soup));")[0],paint=new Function('g','t','a',"const {sin,PI}=Math,soup=()=>a;function pulse(a,len){return a<len?sin(PI*a/len)**2:0}function glow(g,x,y,r,tint,a){const f=g.createRadialGradient(x,y,0,x,y,r);f.addColorStop(0,tint);f.addColorStop(1,tint+'00');g.save();g.globalAlpha=a;g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);g.restore()}"+literal);
 const get=async name=>{const r=await fetch('/patch/test/stew-variant/'+name);return createImageBitmap(await r.blob(),{premultiplyAlpha:'premultiply',colorSpaceConversion:'default'})};
 const [pot,post]=await Promise.all([get('stew-pot-raw.png'),get('post.png')]);const make=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
 const sim=make(77,99),sg=sim.getContext('2d',{willReadFrequently:true});sg.setTransform(1,0,0,1,-365,-256);sg.save();paint(sg,q.state.time,q.state.age);sg.restore();
 const actor=make(q.w,q.h),ag=actor.getContext('2d',{willReadFrequently:true}),filtered=make(q.w,q.h),fg=filtered.getContext('2d',{willReadFrequently:true}),fpost=make(q.w,q.h),pg=fpost.getContext('2d',{willReadFrequently:true});
 const pb=[290.953125,237.46875,37.9375,24.984375],sb=[280.53125,196.78125,57.28125,70.671875],box=[277+1/3,193+2/3,63+1/3,76+2/3],pivot=[pb[0]+pb[2]*26/51,pb[1]+pb[3]*30/35],[sx,sy,ox,oy]=q.projection;
 ag.setTransform(sx,0,0,sy,ox-q.l,oy-q.t);ag.save();ag.translate(...pivot);ag.rotate(q.state.angle*Math.PI/180);ag.translate(-pivot[0],-pivot[1]);ag.drawImage(pot,...pb);ag.restore();ag.drawImage(sim,...sb);
 fg.filter='saturate(.76) brightness(.97) contrast(.91)';fg.drawImage(actor,0,0);pg.setTransform(sx,0,0,sy,ox-q.l,oy-q.t);pg.drawImage(post,...box);
 const rawSource=(im,w,h)=>{const c=make(w,h),g=c.getContext("2d",{willReadFrequently:true});g.drawImage(im,0,0);return g.getImageData(0,0,w,h).data;};
 const rawPot=rawSource(pot,51,35),rawPost=rawSource(post,95,115),rawSteam=sg.getImageData(0,0,77,99).data;pot.close();post.close();
 const E=fg.getImageData(0,0,q.w,q.h).data,P=pg.getImageData(0,0,q.w,q.h).data,before=Uint8Array.from(atob(q.before),x=>x.charCodeAt(0)),after=Uint8Array.from(atob(q.after),x=>x.charCodeAt(0)),err=[];const expected=new Uint8Array(before.length);let changed=0,peak=0,worst=null;
 for(let i=0;i<before.length;i+=4){const ea=E[i+3]/255,pa=P[i+3]/255;for(let k=0;k<4;k++){const value=k===3?255:Math.round(P[i+k]*pa*ea+E[i+k]*ea*(1-pa)+before[i+k]*(1-ea));expected[i+k]=value;const d=Math.abs(value-after[i+k]);err.push(d);if(d>peak){peak=d;worst={x:(i/4)%q.w,y:Math.floor(i/4/q.w),channel:k,expected:value,actual:after[i+k]};}}
 if(before.slice(i,i+4).some((v,k)=>v!==after[i+k]))changed++;
 }
 const errorsLinear=[],projected=new Uint8Array(before.length);
 function linear(raw,w,h,u,v){
   if(u<0||v<0||u>1||v>1)return [0,0,0,0];
   const x=u*w-.5,y=v*h-.5,l=Math.floor(x),t=Math.floor(y),fx=x-l,fy=y-t,a=[0,0,0,0];
   for(let j=0;j<2;j++)for(let i=0;i<2;i++){const ix=Math.max(0,Math.min(w-1,l+i)),iy=Math.max(0,Math.min(h-1,t+j)),k=(iy*w+ix)*4,f=(i?fx:1-fx)*(j?fy:1-fy);for(let c=0;c<4;c++)a[c]+=f*(c===3?raw[k+3]:Math.round(raw[k+c]*raw[k+3]/255))/255;}
   return a;
 }
 const rad=q.state.angle*Math.PI/180,cs=Math.cos(rad),sn=Math.sin(rad);
 for(let yy=0;yy<q.h;yy++)for(let xx=0;xx<q.w;xx++){
   const world=[(q.l+xx+.5-ox)/sx,(q.t+yy+.5-oy)/sy],dx=world[0]-pivot[0],dy=world[1]-pivot[1],px=pivot[0]+cs*dx+sn*dy,py=pivot[1]-sn*dx+cs*dy;
   const a=linear(rawPot,51,35,(px-pb[0])/pb[2],(py-pb[1])/pb[3]),b=linear(rawSteam,77,99,(world[0]-sb[0])/sb[2],(world[1]-sb[1])/sb[3]),post=linear(rawPost,95,115,(world[0]-box[0])/box[2],(world[1]-box[1])/box[3]);
   const e=b.map((v,i)=>v+a[i]*(1-b[3])),ea=e[3],straight=ea?e.slice(0,3).map(x=>x/ea):[0,0,0],luma=.213*straight[0]+.715*straight[1]+.072*straight[2];
   const filtered=straight.map(x=>Math.max(0,Math.min(1,(Math.max(0,Math.min(1,.76*x+.24*luma))*.97-.5)*.91+.5))*ea);
   const idx=(yy*q.w+xx)*4;for(let k=0;k<4;k++){const v=k===3?255:Math.round((post[k]*ea+filtered[k]*(1-post[3]))*255+before[idx+k]*(1-ea));projected[idx+k]=v;errorsLinear.push(Math.abs(v-after[idx+k]));}
 }
 errorsLinear.sort((a,b)=>a-b);err.sort((a,b)=>a-b);let packed="";for(let i=0;i<expected.length;i+=8192)packed+=String.fromCharCode(...expected.subarray(i,i+8192));return {peak,p95:err[Math.floor(err.length*.95)],linearPeak:errorsLinear.at(-1),linearP95:errorsLinear[Math.floor(errorsLinear.length*.95)],changed,worst,expected:btoa(packed)};
 }""",q)
 for k in ("before","after"):Image.frombytes("RGBA",(q["w"],q["h"]),base64.b64decode(q.pop(k))).save(out/f"{label}-{k}.png")
 Image.frombytes("RGBA",(q["w"],q["h"]),base64.b64decode(v.pop("expected"))).save(out/f"{label}-expected.png")
 return {**q,**v}
def capture_record(p,r,label):
 q=capture(p,label);r.setdefault("captures",[]).append(q);save();print("STEW_CAPTURE",json.dumps(q),flush=True);return q
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--no-sandbox","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for w,h in [(1280,720),(800,500)]:
   for red in (False,True):
    row={"viewport":[w,h,1],"reduced":red,"pass":False};report["cases"].append(row);c=None
    try:
     c,p,errors=boot(b,w,h,red);label=f"{w}-{red}";initial=state(p);row["initial"]=initial["state"];a=capture_record(p,row,label+"-rest");need(a["changed"]>0,"Stew actually missing")
     serial=state(p)["state"]["stew"]["serial"];click_at(p,309,247)
     p.wait_for_function("n=>window.__STEW_LATEST.state?.stew?.serial===n+1",arg=serial,timeout=15000);q=capture_record(p,row,label+"-active")
     need(q["state"]["serial"]==serial+1 and q["state"]["age"]<2,"Original stew trusted action source")
     need(any(x["trusted"] for x in p.evaluate("window.__STEW_TRUST")),"trusted click")
     if red:
      need(q["state"]["angle"]==0 and q["state"]["age"]==1,"reduced authored toggle")
      click_at(p,309,247);p.wait_for_function("n=>window.__STEW_LATEST.state?.stew?.serial===n+2",arg=serial,timeout=15000);z=capture_record(p,row,label+"-off")
      need(z["state"]["age"]==50 and z["state"]["angle"]==0,"reduced toggle off")
      i=Image.open(out/f"{label}-rest-after.png");j=Image.open(out/f"{label}-off-after.png");need(ImageChops.difference(i.convert("RGB"),j.convert("RGB")).getbbox() is None,"Reduced return changed local pixels")
     else:
      p.wait_for_function("()=>window.__STEW_LATEST.state.stew.age>=2",timeout=15000);z=capture_record(p,row,label+"-settle");need(z["state"]["angle"]==0,"normal settled")
     # Neighboring original pan/fridge source authority, not just a hit counter.
     click_at(p,355,244);p.wait_for_function("()=>window.__STEW_LATEST.state.lastTarget==='kitchen-fridge'",timeout=10000)
     row["fridge"]=state(p)["state"]
     click_at(p,248,218);p.wait_for_function("()=>window.__STEW_LATEST.state.lastTarget==='kitchen-pan-0'",timeout=10000);row["pan"]=state(p)["state"]
     row["sourceCounters"]=p.evaluate("__nativeWorldProfile().sourceCounters.kitchenStew")
     need(not errors,"Page errors "+str(errors));need(all(x["peak"]<=2 and x["p95"]<=1 for x in row["captures"]),"Strict independent contextual source pixel comparison")
     row["pass"]=True
    except Exception as e:row["error"]=str(e);row["trace"]=traceback.format_exc();print(row["trace"],flush=True)
    finally:
     if c:c.close()
     save();print("CASE",json.dumps(row),flush=True)
  b.close()
finally:srv.shutdown();save()
report["pass"]=len(report["cases"])==4 and all(x["pass"] for x in report["cases"]);save()
if not report["pass"]:raise SystemExit(1)
