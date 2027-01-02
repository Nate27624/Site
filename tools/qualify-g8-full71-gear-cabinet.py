"""Actual software browser cabinet qualification, exact source overlap/order and trusted behavior."""
import functools,http.server,json,pathlib,sys,threading,traceback,base64,hashlib
from PIL import Image
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="4a367796e1068f6583742a725f5238a834fa59d4"
CAND="4074b81aad4d6116437d61f8445d26e728a10c26"
TREE="61248af7a4669678a4d2483696978396cd822bc7"
class ProofServer(http.server.ThreadingHTTPServer):
 request_queue_size=128
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
REF_JS="""async ({layer,manifest,view})=>{
 const [l,t,r,b]=layer.inside,w=r-l,h=b-t,[vw,vh]=view,a=manifest.atlasSize,[cw,ch]=manifest.cell,[sw,sh]=manifest.stride,pad=manifest.padding,indices=layer.indices;
 const raw=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),encode=a=>{let s="";for(let i=0;i<a.length;i+=8192)s+=String.fromCharCode(...a.subarray(i,i+8192));return btoa(s);};
 if(!window.__cabinetReference){
  const bitmap=await createImageBitmap(await (await fetch("./cabinet-cels/cabinet-cels.webp",{cache:"force-cache"})).blob(),{premultiplyAlpha:"premultiply",colorSpaceConversion:"default"});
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
  window.__cabinetReference={canvas,gl,program,src,dst,vao};
 }
 const {canvas,gl,program,src,dst,vao}=window.__cabinetReference;if(canvas.width!==vw||canvas.height!==vh)throw Error("Unexpected independent reference resize");
 gl.viewport(0,0,vw,vh);gl.enable(gl.SCISSOR_TEST);gl.scissor(l,vh-b,w,h);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,src);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,dst);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA8,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,raw(layer.before));gl.useProgram(program);gl.bindVertexArray(vao);
 const u=(n,...v)=>gl["uniform"+v.length+"f"](gl.getUniformLocation(program,n),...v);const [x,y,bw,bh]=layer.box;u("crop",x,y,bw,bh);u("size",vw,vh);u("asize",...a);u("origin",l,vh-b);
 gl.disable(gl.BLEND);gl.uniform1i(gl.getUniformLocation(program,"phase"),0);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);gl.uniform1i(gl.getUniformLocation(program,"phase"),1);for(const idx of indices){u("cell",((idx%manifest.cols)*sw+pad)/a[0],(Math.floor(idx/manifest.cols)*sh+pad)/a[1],cw/a[0],ch/a[1]);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}const rgba=new Uint8Array(w*h*4);gl.readPixels(l,vh-b,w,h,gl.RGBA,gl.UNSIGNED_BYTE,rgba);if(gl.getError()!==gl.NO_ERROR)throw Error("Independent reference GPU draw");
 return encode(rgba);
}"""
def compare_gpu(p,layer,manifest,view):
 reference=base64.b64decode(p.evaluate(REF_JS,{"layer":layer,"manifest":{k:manifest[k] for k in ("atlasSize","cell","stride","padding","cols")},"view":view}))
 actual=base64.b64decode(layer["after"]);assert len(reference)==len(actual)
 e=sorted(abs(a-b) for i,(a,b) in enumerate(zip(reference,actual)) if i%4!=3)
 return {"mean":sum(e)/len(e),"p95":e[int(.95*(len(e)-1))],"max":max(e),"pass":max(e)==0,"indices":layer["indices"]}
def main(root,out):
 out.mkdir();report={"scope":"Hosted software original cabinet source and actual trusted overlapping interactions; no physical FPS","proof":[],"behavior":[],"pass":False}
 def save():(out/"report.json").write_text(json.dumps(report,indent=2))
 srv=ProofServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 origin=f"http://127.0.0.1:{srv.server_port}"
 art=root/"patch"/"test"/"cabinet-cels";manifest=json.loads((art/"cabinet-cels.json").read_text());atlas=Image.open(art/"cabinet-cels.webp").convert("RGBA")
 sha=lambda b:hashlib.sha256(b).hexdigest()
 assert sha((art/"cabinet-cels.webp").read_bytes())==manifest["atlasSHA256"]=="0669360a7a01b55e6874d69f9b835951b40c14b7cb5b717e00a3d95a1ce250c7"
 assert atlas.size==tuple(manifest["atlasSize"]) and manifest["sourceOverlapPixels"]==334 and manifest["sourceSupportPixels"]==2631 and manifest["trusted"]==[{"drawer":0,"retrigger":True,"returnExact":True},{"drawer":1,"retrigger":True,"returnExact":True}]
 assert all(q["meanPremul"]<=1.5 and q["p95"]<=4 and q["max"]<=18 for q in manifest["nativeCompositions"])
 cw,ch=manifest["cell"];sw,sh=manifest["stride"];pad=manifest["padding"]
 def cell(i):
  x=(i%manifest["cols"])*sw+pad;y=(i//manifest["cols"])*sh+pad
  return atlas.crop((x,y,x+cw,y+ch))
 assert all(sha(cell(i).tobytes())==v for i,v in enumerate(manifest["cellSHA256"]))
 assert cell(0).tobytes()==cell(57).tobytes() and cell(58).tobytes()==cell(115).tobytes()
 hits=(art/"cabinet-hit.bin").read_bytes();h=json.loads((art/"cabinet-hit.json").read_text())
 assert len(hits)==64782 and sha(hits)==h["sha256"]=="5a9690d2646c56aadfb88f6d65111ca7d8272af7af69e16d7b0113184c090eb2" and h["radius"]==3 and h["alphaThreshold"]==20
 assert h["blockerIds"]==[["cabinet-globe","study-balustrade"],["cabinet-globe","study-balustrade"]]
 def hb(mask,x,y):
  i=y*61+x;return bool(hits[mask*549+i//8]&(1<<(i%8)))
 blocked=None
 for y in range(72):
  for x in range(61):
   if hb(116,x,y) and hb(117,x,y) and any(hb(j*58,xx,yy) for j in (0,1) for yy in range(max(0,y-3),min(72,y+4)) for xx in range(max(0,x-3),min(61,x+4))):blocked=(1152+x+.5,417+y+.5);break
  if blocked:break
 assert blocked, "Original foreground suppresses at least one otherwise valid hit"
 def prof(p):return p.evaluate("__nativeWorldProfile()")
 def open_arm(browser,arm,viewport,dpr,proof=False,reduced=False):
  c=browser.new_context(viewport=viewport,device_scale_factor=dpr,reduced_motion="reduce" if reduced else "no-preference");p=c.new_page()
  if proof:p.add_init_script("""window.__cabinetProofMode=true;localStorage.setItem("personalrealm.workshop-print.v1",JSON.stringify({index:0,start:1798849990000}));""")
  errors=[];requests=[];p.on("request",lambda req:requests.append(req.url));p.on("requestfailed",lambda req:errors.append({"url":req.url,"failure":req.failure}));p.on("pageerror",lambda e:errors.append({"pageError":str(e)}))
  p.goto(f"{origin}/{arm}/test/g8-cabinet.html?profile=1&softwareCorrectness=1",wait_until="domcontentloaded")
  p.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
  assert p.evaluate("window.__NATIVE_READY===true"),(p.evaluate("window.__NATIVE_ERROR??null"),errors)
  assert prof(p)["sourceSeal"]["buildCommit"]==(BASE if arm=="base" else CAND)
  assert prof(p)["sourceSeal"]["worldMapSHA256"]=="3ef88259cdd55f641e26a4552e2da99da017f1236301aa6125273835feac2183" and prof(p)["sourceSeal"]["composedTableSHA256"]=="09afbf3a6dc43fba88d803d65e6de5e3efa4a0df9e99196bae5de0cd710e6430"
  if arm=="patch":assert prof(p)["sourceSeal"]["buildTree"]==TREE
  assert any(x.endswith("/test/projector-variant/house-3.webp") for x in requests) and any(x.endswith("/test/gear-variant/table-consolidated-2.webp") for x in requests),requests
  assert not any(x.endswith(("/test/house-3.webp","/test/beam-variant/house-3.webp","/test/table-consolidated-2.webp","/test/rack-variant/table-consolidated-2.webp","/test/study-workshop-variant/table-consolidated-2.webp")) for x in requests),requests
  if arm=="patch":assert sum(x.endswith("/test/cabinet-cels/cabinet-cels.webp") for x in requests)==1 and sum(x.endswith("/test/cabinet-cels/cabinet-hit.bin") for x in requests)==1,requests
  return c,p
 def world(p,point):
  v=prof(p)["viewport"];sx,sy,ox,oy=v["projection"]
  return (ox+sx*point[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*point[1])*v["cssHeight"]/v["backingHeight"]
 def receipt(p):
  p.wait_for_function("()=>window.__cabinetReceipt&&!window.__cabinetReceipt.pending&&!!window.__cabinetPending",timeout=90000,polling=100)
  return p.evaluate("__cabinetReceipt")
 def step(p,elapsed=100):
  old=receipt(p)["revision"];p.evaluate("elapsed=>window.__cabinetStep(elapsed)",elapsed)
  p.wait_for_function("old=>window.__cabinetReceipt?.revision>old&&!window.__cabinetReceipt.pending&&!!window.__cabinetPending",arg=old,timeout=90000,polling=100)
  return receipt(p)
 def click(p,pt):p.mouse.click(*world(p,pt))
 def real(p,pt,serial):
  click(p,pt);p.wait_for_function("s=>JSON.stringify(window.__cabinetWitness?.serial)===JSON.stringify(s)",arg=serial,timeout=30000)
 def settled(p):p.wait_for_function("()=>window.__cabinetWitness?.active.every(x=>!x)&&window.__cabinetWitness?.indices.every(x=>x===0)",timeout=50000)
 def frames(p,n):
  f=prof(p)["sourceCounters"]["frames"];p.wait_for_function("n=>__nativeWorldProfile().sourceCounters.frames>=n",arg=f+n,timeout=90000,polling=250)
 def action(p,pt,portal=False):
  key="portalOpeningActions" if portal else "hitActions";old=prof(p)["actions"][key];click(p,pt);p.wait_for_function("x=>__nativeWorldProfile().actions[x.key]>x.old",arg={"key":key,"old":old},timeout=25000)
 upper=(1178,447);lower=(1178,462)
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for label,v,dpr in [("desktop",{"width":1280,"height":800},1),("physical-viewport",{"width":1536,"height":791},2.5),("compact-projected",{"width":430,"height":740},1)]:
    sides={}
    for arm in ("base","patch"):
     c,p=open_arm(b,arm,v,dpr,proof=True)
     try:
      idle=receipt(p);assert idle["revision"]==30
      click(p,upper);r1=[step(p) for _ in range(6)];click(p,lower);r2=[step(p) for _ in range(6)];click(p,upper);r3=[step(p) for _ in range(6)]
      if arm=="patch":
       assert r1[-1]["cabinet"]["serial"]==[1,0] and r2[-1]["cabinet"]["serial"]==[1,1] and r3[-1]["cabinet"]["serial"]==[2,1],(r1[-1]["cabinet"],r2[-1]["cabinet"],r3[-1]["cabinet"])
       assert any(all(i>0 for i in row["cabinet"]["indices"]) for row in r2+r3)
      finish=[step(p) for _ in range(40)]
      if arm=="patch":assert finish[-1]["cabinet"]["active"]==[False,False] and finish[-1]["cabinet"]["indices"]==[0,0],finish[-1]["cabinet"]
      captures=r1+r2+r3+finish;refs={}
      if arm=="patch":
       for i,w in enumerate(captures):
        if w["layer"] and i%3==1:refs[i]=compare_gpu(p,w["layer"],manifest,w["view"])
       assert len(refs)>=7 and any(r["indices"][1]>0 and r["indices"][2]>58 for r in refs.values())
       assert all(x["pass"] for x in refs.values()),refs
      sides[arm]=(idle,captures,refs)
     finally:c.close()
    a,z=sides["base"],sides["patch"]
    def same(v,w):return {k:v[k]==w[k] for k in ("revision","t","rect","view","frameSHA","commandSHA","pixelSHA")}
    idle=same(a[0],z[0]);idle["innerPixels"]=a[0]["crop"]==z[0]["crop"]
    rows=[]
    for i,(v,w) in enumerate(zip(a[1],z[1])):
     row=same(v,w)
     if not w["layer"]:row["innerPixels"]=v["crop"]==w["crop"]
     rows.append(row)
    end=same(a[1][-1],z[1][-1]);end["innerPixels"]=a[1][-1]["crop"]==z[1][-1]["crop"]
    report["proof"].append({"label":label,"idle":idle,"rows":rows,"source":list(z[2].values()),"returned":end});save()
   c,p=open_arm(b,"patch",{"width":1536,"height":791},2.5)
   try:
    assert prof(p)["sourceCounters"]["cabinetCels"]["uploads"]==1
    click(p,blocked);p.wait_for_timeout(300);assert p.evaluate("__cabinetWitness.serial")==[0,0]
    click(p,(1105.5,618.5));p.wait_for_timeout(150);assert p.evaluate("__gearWitness.serial===0&&!__gearWitness.active")
    click(p,(1125.359375,587.4434375));p.wait_for_function("()=>__gearWitness.serial===1&&__gearWitness.active",timeout=30000)
    real(p,upper,[1,0]);assert p.evaluate("__gearWitness.active&&__cabinetWitness.active[0]")
    real(p,lower,[1,1]);real(p,upper,[2,1]);settled(p)
    p.wait_for_function("()=>__gearWitness.serial===1&&!__gearWitness.active&&__gearWitness.index===135",timeout=40000)
    assert prof(p)["sourceCounters"]["gearCels"]["uploads"]==1
    q=prof(p)["sourceCounters"]["cabinetCels"];assert q["uploads"]==1 and q["samples"]>0 and q["quads"]==4*q["samples"]
    p.set_viewport_size({"width":1280,"height":800});p.wait_for_function("()=>__nativeWorldProfile().viewport.cssWidth===1280&&!__nativeWorldProfile().authority.inputLocked",timeout=90000)
    real(p,lower,[2,2]);settled(p)
    action(p,(761,595));action(p,(1013,625));p.wait_for_function("()=>!document.querySelector('#printer-status').hidden",timeout=25000)
    click(p,(1013,625));p.wait_for_function("()=>document.querySelector('#printer-status').hidden",timeout=25000)
    action(p,(405.675,278.495),True);p.wait_for_function("()=>window.__passageWitness&&!window.__passageWitness.active&&!window.__passageWitness.flight",timeout=60000)
    action(p,(266,411));action(p,(259,458));assert p.evaluate("localStorage.getItem('personalRealm.loungeTvPower')")=="off"
    p.mouse.move(*world(p,(520,520)));frames(p,3)
    box=p.locator("#daily-deep-dive .trigger").bounding_box();assert box;p.mouse.move(box["x"]+box["width"]/2,box["y"]+box["height"]/2)
    p.wait_for_function("()=>document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open",timeout=30000)
    p.keyboard.press("Escape");p.wait_for_function("()=>!document.querySelector('#daily-deep-dive').shadowRoot.querySelector('dialog').open&&!__nativeWorldProfile().authority.inputLocked",timeout=30000)
    old=prof(p)["sourceCounters"]["recoveryCount"]
    p.evaluate("()=>{const g=document.querySelector('canvas').getContext('webgl2'),e=g.getExtension('WEBGL_lose_context');if(!e)throw Error('Missing real context extension');window.__restore=e;e.loseContext()}")
    p.wait_for_function("()=>__nativeWorldProfile().authority.status!=='ready'",timeout=30000)
    p.wait_for_timeout(350);p.evaluate("window.__restore.restoreContext()")
    p.wait_for_function("n=>__nativeWorldProfile().authority.status==='ready'&&__nativeWorldProfile().sourceCounters.recoveryCount>n",arg=old,timeout=90000)
    assert prof(p)["sourceCounters"]["cabinetCels"]["uploads"]==1
    real(p,upper,[3,2]);settled(p)
    click(p,(1125.359375,587.4434375));p.wait_for_function("()=>__gearWitness.serial>0&&__gearWitness.active",timeout=25000)
    assert prof(p)["sourceCounters"]["gearCels"]["uploads"]==1
    report["behavior"].append({"trustedIndividualAndOverlap":True,"simultaneousGearAndCabinet":True,"gearAfterRecovery":True,"foregroundBlocked":blocked,"resize":True,"genuineContextRestore":True,"priorActions":True,"sourceCounters":prof(p)["sourceCounters"]["cabinetCels"]});save()
   except BaseException:
    report["behaviorFailure"]={"profile":prof(p),"error":p.evaluate("window.__NATIVE_ERROR??null"),"source":p.evaluate("__cabinetWitness")};save();raise
   finally:c.close()
   c,p=open_arm(b,"patch",{"width":1280,"height":800},1,reduced=True)
   try:
    click(p,upper);click(p,lower);click(p,(1125.359375,587.4434375));p.wait_for_timeout(500)
    assert p.evaluate("__gearWitness.serial===0&&!__gearWitness.active")
    assert p.evaluate("__cabinetWitness.serial")==[0,0] and prof(p)["sourceCounters"]["cabinetCels"]["samples"]==0
    report["behavior"].append({"reducedNoMotion":True});save()
   finally:c.close()
   b.close()
  report["pass"]=len(report["proof"])==3 and len(report["behavior"])==2 and all(all(r["idle"].values()) and all(r["returned"].values()) and all(all(x.values()) for x in r["rows"]) and all(x["pass"] for x in r["source"]) for r in report["proof"]);save();print(json.dumps(report));assert report["pass"]
 except BaseException as e:report["failure"]=str(e);report["trace"]=traceback.format_exc();save();print(json.dumps(report));raise
 finally:srv.shutdown();srv.server_close()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
