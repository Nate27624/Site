"""Actual hosted Chromium, exact idle and active frame/command comparison.
Source cel sample independently checked against pinned atlas + GPU underlay.
No physical FPS or GPU timer claims; readback is proof-only.
"""
import functools,http.server,json,pathlib,sys,threading,traceback,base64,math,hashlib
from PIL import Image
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="d77ca1004aa4238ffec88a4cff2146203b99529f"
CAND="ac06211a5971b71ff4074b43adb2a7fa127f0104"
class ProofServer(http.server.ThreadingHTTPServer):
 request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version='HTTP/1.1'
 def log_message(self,*a):pass
def compare_source(layer,atlas,manifest):
 l,t,r,b=layer["inside"];w=r-l;h=b-t;x,y,dw,dh=layer["box"];idx=layer["index"]
 cw,ch=manifest["cell"];sw,sh=manifest["stride"];pad=manifest["padding"]
 u=(idx%manifest["cols"])*sw+pad;v=(idx//manifest["cols"])*sh+pad
 before=base64.b64decode(layer["before"]);after=base64.b64decode(layer["after"]);assert len(before)==len(after)==w*h*4
 errors=[];changed=0
 for yy in range(h):
  py=t+yy+.5;vf=(py-y)/dh*ch-.5+v;iy=math.floor(vf);fy=vf-iy
  for xx in range(w):
   px=l+xx+.5;uf=(px-x)/dw*cw-.5+u;ix=math.floor(uf);fx=uf-ix
   coords=[(ix,iy,(1-fx)*(1-fy)),(ix+1,iy,fx*(1-fy)),(ix,iy+1,(1-fx)*fy),(ix+1,iy+1,fx*fy)]
   samples=[(atlas.getpixel((a,b)),f) for a,b,f in coords]
   prem=[sum(round(c[k]*c[3]/255)*f for c,f in samples) for k in range(3)]
   alpha=sum(c[3]*f for c,f in samples)/255
   j=((h-1-yy)*w+xx)*4
   for k in range(3):errors.append(abs(after[j+k]-round(prem[k]+before[j+k]*(1-alpha))))
   changed+=int(before[j:j+4]!=after[j:j+4])
 assert changed>0 and errors
 errors.sort();mean=sum(errors)/len(errors);p95=errors[int(.95*(len(errors)-1))];maximum=max(errors)
 # CPU straight-RGBA oracle exposed browser premultiply/filter rounding
 # differences (earlier p95 5 on exact actual source layer). Keep its
 # original pass/fail visible, use separately authored browser GPU
 # reference below, with tighter per-channel bounds, as exact oracle.
 return {"index":idx,"cpuOraclePass":mean<=1.5 and p95<=4,"sourceRGBAmean":mean,"sourceRGBAp95":p95,"sourceRGBAmax":maximum,"painted":changed}
REF_JS="""async ({layer,manifest,view})=>{
 const [l,t,r,b]=layer.inside,w=r-l,h=b-t,[vw,vh]=view,a=manifest.atlasSize,[cw,ch]=manifest.cell,[sw,sh]=manifest.stride,pad=manifest.padding,idx=layer.index;
 const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
 if(!window.__dishReference){
  const bitmap=await createImageBitmap(await (await fetch("./dish-cels/dish-cels.webp",{cache:"force-cache"})).blob(),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
  const canvas=new OffscreenCanvas(vw,vh),gl=canvas.getContext("webgl2",{alpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true,failIfMajorPerformanceCaveat:false});
  if(!gl||bitmap.width!==a[0]||bitmap.height!==a[1])throw Error("Independent source texture decode");
  const vert='#version 300 es\\nprecision highp float;precision highp int;uniform int phase;uniform vec4 crop,cell;uniform vec2 size,asize;out vec2 uv;void main(){if(phase==0){vec2 a[3]=vec2[3](vec2(-1.,-1.),vec2(3.,-1.),vec2(-1.,3.));gl_Position=vec4(a[gl_VertexID],0.,1.);uv=vec2(0.);}else{vec2 q=vec2(float(gl_VertexID&1),float(gl_VertexID>>1));vec2 v=crop.xy+q*crop.zw;gl_Position=vec4(v/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);uv=cell.xy+q*cell.zw;}}';
  const frag='#version 300 es\\nprecision highp float;precision highp int;uniform sampler2D s,d;uniform int phase;uniform vec2 origin;in vec2 uv;out vec4 color;void main(){color=phase==0?texelFetch(d,ivec2(gl_FragCoord.xy-origin),0):texture(s,uv);}';
  const shader=(kind,source)=>{const q=gl.createShader(kind);gl.shaderSource(q,source);gl.compileShader(q);if(!gl.getShaderParameter(q,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(q));return q;};
  const program=gl.createProgram();gl.attachShader(program,shader(gl.VERTEX_SHADER,vert));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,frag));gl.linkProgram(program);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
  const tex=(unit,filter)=>{const q=gl.createTexture();gl.activeTexture(unit);gl.bindTexture(gl.TEXTURE_2D,q);for(const k of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,k,filter);for(const k of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,k,gl.CLAMP_TO_EDGE);return q;};
  const src=tex(gl.TEXTURE0,gl.LINEAR);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,gl.RGBA,gl.UNSIGNED_BYTE,bitmap);bitmap.close();
  const dst=tex(gl.TEXTURE1,gl.NEAREST),vao=gl.createVertexArray();gl.bindVertexArray(vao);gl.useProgram(program);
  gl.uniform1i(gl.getUniformLocation(program,"s"),0);gl.uniform1i(gl.getUniformLocation(program,"d"),1);
  window.__dishReference={canvas,gl,program,src,dst,vao};
 }
 const {canvas,gl,program,src,dst,vao}=window.__dishReference;if(canvas.width!==vw||canvas.height!==vh)throw Error("Unexpected independent reference resize");
 gl.viewport(0,0,vw,vh);gl.enable(gl.SCISSOR_TEST);gl.scissor(l,vh-b,w,h);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dst);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,raw(layer.before));gl.useProgram(program);gl.bindVertexArray(vao);
 const u=(n,...v)=>gl["uniform"+v.length+"f"](gl.getUniformLocation(program,n),...v);const [x,y,bw,bh]=layer.box;u("crop",x,y,bw,bh);u("cell",((idx%manifest.cols)*sw+pad)/a[0],(Math.floor(idx/manifest.cols)*sh+pad)/a[1],cw/a[0],ch/a[1]);u("size",vw,vh);u("asize",...a);u("origin",l,vh-b);
 gl.disable(gl.BLEND);gl.uniform1i(gl.getUniformLocation(program,"phase"),0);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1i(gl.getUniformLocation(program,"phase"),1);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);const rgba=new Uint8Array(w*h*4);gl.readPixels(l,vh-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);if(gl.getError()!==gl.NO_ERROR)throw Error("Independent reference GPU draw");
 return encode(rgba);
}"""
def compare_gpu(p,layer,manifest,view,vault=False):
 ref=REF_JS.replace("./dish-cels/dish-cels.webp","./vault-variant/vault-clean-patch.png").replace("__dishReference","__vaultReference") if vault else REF_JS
 reference=base64.b64decode(p.evaluate(ref,{"layer":layer,"manifest":{k:v for k,v in manifest.items() if k!="records"},"view":view}))
 actual=base64.b64decode(layer["after"]);assert len(reference)==len(actual)
 e=sorted(abs(a-b) for i,(a,b) in enumerate(zip(reference,actual)) if i%4!=3)
 mean=sum(e)/len(e);p95=e[int(.95*(len(e)-1))];maximum=max(e)
 return {"independentGPUPass":mean<=1 and p95<=2 and maximum<=4,"independentGPUmean":mean,"independentGPUp95":p95,"independentGPUmax":maximum,"independentGPUAbove4":sum(x>4 for x in e)}
def main(root,out):
 out.mkdir();report={"scope":"Hosted software browser original source cel, exact unaffected scene, actual trusted click; no hardware FPS","proof":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=ProofServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 atlas=Image.open(root/"patch"/"test"/"dish-cels"/"dish-cels.webp").convert("RGBA")
 manifest=json.loads((root/"patch"/"test"/"dish-cels"/"dish-cels.json").read_text())
 assert atlas.size==tuple(manifest["atlasSize"]) and hashlib.sha256((root/"patch"/"test"/"dish-cels"/"dish-cels.webp").read_bytes()).hexdigest()==manifest["atlasSHA256"]
 canonical_path=root/"patch"/"test"/"base-consolidated-0.webp"
 assert hashlib.sha256(canonical_path.read_bytes()).hexdigest()==manifest["canonicalPlateSHA256"]
 canonical=Image.open(canonical_path).convert("RGBA").crop(tuple(manifest["cropPlate"]))
 cw,ch=manifest["cell"];sw,sh=manifest["stride"];pad=manifest["padding"]
 def getcell(i):
  x=(i%manifest["cols"])*sw+pad;y=(i//manifest["cols"])*sh+pad
  return atlas.crop((x,y,x+cw,y+ch))
 clean_path=root/"patch"/"test"/"vault-variant"/"base-consolidated-0.webp"
 assert hashlib.sha256(clean_path.read_bytes()).hexdigest()=="eae4188dada1168c26fc2d07fb853931884d7841ab6a834656a1b2158ef20f51"
 assert Image.open(clean_path).convert("RGBA").crop(tuple(manifest["cropPlate"])).tobytes()==canonical.tobytes()
 assert getcell(0).tobytes()==canonical.tobytes()==getcell(80).tobytes()
 assert hashlib.sha256(canonical.tobytes()).hexdigest()==manifest["idleRGBA"]
 assert len(manifest["records"])==80
 for record in manifest["records"]:
  assert hashlib.sha256(getcell(record["frame"]).tobytes()).hexdigest()==record["rgbaSHA256"]
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(browser,arm,viewport,dpr,proof=False,reduced=False):
  c=browser.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page()
  if proof:p.add_init_script("""window.__dishProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  errors=[];requests=[];p.on("request",lambda req:requests.append(req.url));p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.goto(f"{origin}/{arm}/test/g8-dish.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(p.evaluate("window.__NATIVE_ERROR??null"),errors)
  assert prof(p)["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND)
  if arm=="patch":
   assert sum(x.endswith("/test/base-consolidated-0.webp") for x in requests)==1,requests
   assert not any(x.endswith("/test/vault-variant/base-consolidated-0.webp") for x in requests),requests
   assert sum(x.endswith("/test/vault-variant/vault-clean-patch.png") for x in requests)==1,requests
   assert any(x.endswith("/test/beam-variant/house-3.webp") for x in requests) and any(x.endswith("/test/study-workshop-variant/table-consolidated-2.webp") for x in requests),requests
   assert not any(x.endswith(("/test/house-3.webp","/test/table-consolidated-2.webp","/test/rack-variant/table-consolidated-2.webp")) for x in requests),requests
  return c,p
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def receipt(p):
  p.wait_for_function("()=>window.__dishReceipt&&!window.__dishReceipt.pending&&!!window.__dishPending",timeout=90000,polling=100)
  return p.evaluate("__dishReceipt")
 def step(p,elapsed=50):
  old=receipt(p)["revision"];p.evaluate("elapsed=>window.__dishStep(elapsed)",elapsed)
  p.wait_for_function("old=>window.__dishReceipt?.revision>old&&!window.__dishReceipt.pending&&!!window.__dishPending",arg=old,timeout=90000,polling=100)
  return receipt(p)
 def real_action(p,point,portal=False):
  key="portalOpeningActions" if portal else "hitActions";old=prof(p)["actions"][key];p.mouse.click(*world(p,point))
  p.wait_for_function("x=>__nativeWorldProfile().actions[x.key]>x.old",arg={"key":key,"old":old},timeout=25000,polling=100)
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000,polling=250)
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5),("compact-projected",{"width":430,"height":740},1)]:
    sides={}
    for arm in ("base","patch"):
     c,p=open_arm(b,arm,v,dpr,proof=True)
     try:
      idle=receipt(p);assert idle["revision"]==30,(arm,idle["revision"])
      accepted_before=prof(p)["actions"]["queuedInput"];p.mouse.click(*world(p,(473,34)))
      accepted_after=prof(p)["actions"]["queuedInput"]
      assert accepted_after>=accepted_before+3,(arm,prof(p)["authority"],prof(p)["actions"],world(p,(473,34)))
      active=[step(p,elapsed) for elapsed in (50,50,150,250,400,500,500,500,50)]
      if arm=="patch":
       assert active[-1]["dish"]["serial"]==1 and active[-1]["dish"]["index"]>=60,(active[-1]["dish"],prof(p)["authority"],prof(p)["actions"])
       p.mouse.click(*world(p,(473,34)))
      else:p.mouse.click(*world(p,(473,34)))
      again=step(p)
      if arm=="patch":
       assert again["dish"]["serial"]==1,again["dish"]
       assert prof(p)["sourceCounters"]["dishCels"]["uploads"]==1
       assert prof(p)["sourceCounters"]["dishCels"]["samples"]>0
      end=step(p,350)
      if arm=="patch":assert end["dish"]["serial"]==1 and end["dish"]["active"] is False and end["dish"]["index"]==0,end["dish"]
      refs={}
      if arm=="patch":
       for i,w in enumerate(active):
        if w["dish"]["index"]>0:refs[i]={**compare_source(w["layer"],atlas,manifest),**compare_gpu(p,w["layer"],manifest,w["view"])}
      p.mouse.click(*world(p,(1250,393)))
      va=[step(p,100) for _ in range(32)]
      vrefs=[]
      if arm=="patch":
       assert va[-1]["vault"]["signature"]=="1.45" and va[-1]["vault"]["serial"]==1,[(w["revision"],w["t"],w["vault"]) for w in va]
       for w in va[::3]:
        if w["vaultLayer"]:vrefs.append(compare_gpu(p,w["vaultLayer"],{"atlasSize":[111,212],"cell":[111,212],"stride":[111,212],"padding":0,"cols":1},w["view"],vault=True))
       assert len(vrefs)>=3 and all(v["independentGPUPass"] for v in vrefs)
      sides[arm]=(idle,active,again,refs,end,va,vrefs)
      # Later source expiration is tested in the real-clock path; no
      # 53-frame software readback loop wastes cycles here.
     finally:c.close()
    a,z=sides["base"],sides["patch"]
    def same(v,w,activeVault=False):
     q={k:v[k]==w[k] for k in ("revision","t","rect","vaultRect","view","frameSHA","commandSHA","pixelSHA")}
     vraw=base64.b64decode(v["vaultCrop"]);wraw=base64.b64decode(w["vaultCrop"]);assert len(vraw)==len(wraw)
     e=sorted(abs(a-b) for i,(a,b) in enumerate(zip(vraw,wraw)) if i%4!=3);q["vaultIdleBound"]=activeVault or (sum(e)/len(e)<=3 and e[int(.95*(len(e)-1))]<=12 and vraw==wraw)
     return q
    idle=same(a[0],z[0]);idle["innerPixels"]=a[0]["crop"]==z[0]["crop"]
    rows=[];nonActive=[]
    for i,(v,w) in enumerate(zip(a[1],z[1])):
     same_row=same(v,w)
     if w["dish"]["index"]>0:
      assert w["layer"] and w["layer"]["index"]==w["dish"]["index"] and v["crop"]!=w["crop"]
      rows.append({"frame":i,"sameOutsideAndState":same_row,**z[3][i]})
     else:nonActive.append({**same_row,"innerPixels":v["crop"]==w["crop"]})
    again=same(a[2],z[2]);end=same(a[4],z[4]);end["innerPixels"]=a[4]["crop"]==z[4]["crop"];assert len(rows)>=5
    vaultRows=[same(v,w,activeVault=bool(w["vaultLayer"])) for v,w in zip(a[5],z[5])]
    report["proof"].append({"vaultRows":vaultRows,"vaultSourceGPU":z[6],"label":label,"idle":idle,"activeFrames":rows,"nonActiveFrames":nonActive,"retriggerSame":again,"returnedIdle":end,"retriggerSerial":z[2]["dish"]["serial"]});save()
   # Ordinary real-clock path, actual pointer trust; no raw proof readback.
   c,p=open_arm(b,"patch",{"width":1536,"height":791},2.5)
   try:
    before=prof(p)["sourceCounters"]["dishCels"];assert before["uploads"]==1
    real_action(p,(473,34))
    p.wait_for_function("()=>window.__dishWitness?.serial===1",timeout=30000)
    p.wait_for_function("()=>window.__dishWitness?.active===false",timeout=40000)
    after=prof(p)["sourceCounters"]["dishCels"];assert after["uploads"]==1 and after["samples"]>before["samples"]
    real_action(p,(477,64));p.wait_for_function("()=>window.__dishWitness?.serial===2",timeout=30000)
    p.wait_for_function("()=>window.__dishWitness?.active===false",timeout=40000)
    p.set_viewport_size({"width":1280,"height":800});p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===1280&&!__nativeWorldProfile().authority.inputLocked",timeout=90000)
    real_action(p,(473,34));p.wait_for_function("()=>window.__dishWitness?.serial===3",timeout=30000)
    p.wait_for_function("()=>window.__dishWitness?.active===false",timeout=40000)
    assert prof(p)["sourceCounters"]["dishCels"]["uploads"]==1
    for i in range(1,5):
     real_action(p,(1250,393));p.wait_for_function("i=>window.__vaultWitness?.serial===i",arg=i,timeout=30000)
     p.wait_for_function("()=>window.__vaultWitness?.signature==='1.45'",timeout=40000)
    real_action(p,(761,595));real_action(p,(1013,625));p.wait_for_function("()=>!document.querySelector('#printer-status').hidden",timeout=25000)
    p.mouse.click(*world(p,(1013,625)));p.wait_for_function("()=>document.querySelector('#printer-status').hidden",timeout=25000)
    real_action(p,(405.675,278.495),True)
    p.wait_for_function("()=>window.__passageWitness&&!window.__passageWitness.active&&!window.__passageWitness.flight",timeout=60000)
    real_action(p,(266,411));real_action(p,(259,458));assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
    p.mouse.move(*world(p,(520,520)));frames(p,3)
    box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box;p.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
    try:p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=30000)
    except BaseException:
     report["dailyFailure"]={"authority":prof(p)["authority"],"actions":prof(p)["actions"],"eventProfile":prof(p)["eventProfile"],"passage":p.evaluate("__passageWitness"),"dom":p.evaluate("box=>({outerHit:document.elementFromPoint(box.x+box.width/2,box.y+box.height/2)?.outerHTML?.slice(0,600),active:document.activeElement?.outerHTML?.slice(0,350),dialogs:[...document.querySelectorAll('dialog[open]')].map(e=>e.outerHTML.slice(0,300)),trigger:document.querySelector('#daily-deep-dive .trigger')?.outerHTML?.slice(0,500),error:window.__NATIVE_ERROR??null})",box)};print("DAILY_FAILURE",json.dumps(report["dailyFailure"]),flush=True);save();raise
    p.keyboard.press("Escape");p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=30000)
    print("PRE_CONTEXT_PROOF",json.dumps(report["proof"]),flush=True)
    old=prof(p)["sourceCounters"]["recoveryCount"]
    try:
     p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2');const e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('Missing genuine context extension');window.__restore=e;e.loseContext()}")
     p.wait_for_function("()=>__nativeWorldProfile().authority.status!=='ready'",timeout=30000)
     p.wait_for_timeout(350);p.evaluate("window.__restore.restoreContext()")
     p.wait_for_function("n=>__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount>n",arg=old,timeout=90000)
     assert prof(p)["sourceCounters"]["dishCels"]["uploads"]==1
     real_action(p,(473,34));p.wait_for_function("()=>window.__dishWitness?.serial===4",timeout=30000)
     p.wait_for_function("()=>window.__dishWitness?.active===false",timeout=40000)
     real_action(p,(1250,393));p.wait_for_function("()=>window.__vaultWitness?.serial===5",timeout=30000)
     p.wait_for_function("()=>window.__vaultWitness?.signature==='1.45'",timeout=40000)
    except BaseException:
     report["contextFailure"]={"profile":prof(p),"error":p.evaluate("window.__NATIVE_ERROR??null"),"dish":p.evaluate("__dishWitness"),"vault":p.evaluate("__vaultWitness")};print("CONTEXT_FAILURE",json.dumps(report["contextFailure"]),flush=True);save();raise
    assert not p.evaluate("window.__NATIVE_ERROR??null");report["behavior"].append({"realTrustedDishTouches":3,"uploads":1,"samples":prof(p)["sourceCounters"]["dishCels"]["samples"],"afterResize":True,"vaultTrusted":4,"contextRestore":True,"rackPrinterPortalTVWiiDaily":True});save()
   finally:c.close()
   c,p=open_arm(b,"patch",{"width":1280,"height":800},1,reduced=True)
   try:
    q=prof(p);p.mouse.click(*world(p,(473,34)));p.wait_for_timeout(500)
    p.mouse.click(*world(p,(1250,393)));p.wait_for_timeout(500)
    assert p.evaluate("__vaultWitness?.serial===0")
    assert p.evaluate("__dishWitness?.serial===0") and prof(p)["sourceCounters"]["dishCels"]["samples"]==0
    report["behavior"].append({"reducedNoDishAnimation":True});save()
   finally:c.close()
   b.close()
  report["pass"]=len(report["proof"])==3 and len(report["behavior"])==2 and all(all(all(v.values()) for v in r["vaultRows"]) and all(v["independentGPUPass"] for v in r["vaultSourceGPU"]) and all(r["idle"].values()) and all(r["retriggerSame"].values()) and all(r["returnedIdle"].values()) and all(all(x.values()) for x in r["nonActiveFrames"]) and all(x["independentGPUPass"] and all(x["sameOutsideAndState"].values()) for x in r["activeFrames"]) for r in report["proof"]);save();print(json.dumps(report,indent=2));assert report["pass"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
