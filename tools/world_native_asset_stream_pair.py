"""Native headed Chrome matched eager/stream asset transaction, software correctness only."""
import argparse,base64,hashlib,json,tempfile,time,threading,traceback
from pathlib import Path
from io import BytesIO
from PIL import Image,ImageChops
import world_native_multi_lifecycle_correctness as base
sha=lambda b:hashlib.sha256(b).hexdigest()
require=base.require
# Extend the already proven passive lifecycle probe only in the temporary
# browser document. The held decode deliberately delays one actual bitmap.
base.LIFECYCLE_PROBE_JS += r"""
;(()=>{
 let atlas=null,gl=null,holdUsed=false,release=null;const live=new WeakSet();let open=0,peak=0,decodeResolved=0,closes=0,atlasUploads=0,firstDrawUploads=null,digests=0,atlasAtDigest=null,firstDecodeAtDigest=null,firstDecodeAtlas=null,atlasDeleted=0;
 const oldDigest=SubtleCrypto.prototype.digest;SubtleCrypto.prototype.digest=function(...args){digests++;return oldDigest.apply(this,args)};
 const oldDecode=window.createImageBitmap;window.createImageBitmap=async function(...args){
  if(firstDecodeAtDigest===null){firstDecodeAtDigest=digests;firstDecodeAtlas=!!atlas;}
  const image=await oldDecode.apply(this,args);decodeResolved++;live.add(image);open++;peak=Math.max(peak,open);
  if(new URLSearchParams(location.search).get("holdDecode")==="1"&&!holdUsed){holdUsed=true;await new Promise(resolve=>release=resolve);}
  return image;
 };
 const oldClose=ImageBitmap.prototype.close;ImageBitmap.prototype.close=function(...args){if(live.has(this)){live.delete(this);closes++;open--;}return oldClose.apply(this,args)};
 const p=WebGL2RenderingContext.prototype,alloc=p.texImage2D,upload=p.texSubImage2D,del=p.deleteTexture;
 p.texImage2D=function(...args){const value=alloc.apply(this,args);if(args[3]===3997&&args[4]===3669){gl=this;atlas=this.getParameter(this.TEXTURE_BINDING_2D);atlasAtDigest=digests;atlasUploads=0;}return value;};
 p.texSubImage2D=function(...args){if(this===gl&&atlas&&this.getParameter(this.TEXTURE_BINDING_2D)===atlas)atlasUploads++;return upload.apply(this,args)};
 p.deleteTexture=function(texture){if(texture&&texture===atlas){atlasDeleted++;atlas=null;}return del.call(this,texture)};
 for(const k of ["drawArrays","drawArraysInstanced"]){const old=p[k];p[k]=function(...args){if(firstDrawUploads===null)firstDrawUploads=atlasUploads;return old.apply(this,args);}}
 Object.defineProperty(window,"__STREAM_PROBE",{value:()=>({open,peak,decodeResolved,closes,atlasUploads,firstDrawUploads,digests,atlasAtDigest,firstDecodeAtDigest,firstDecodeAtlas,atlasDeleted,held:!!release})});
 Object.defineProperty(window,"__STREAM_RELEASE",{value:()=>{if(!release)return false;const r=release;release=null;r();return true;}});
 Object.defineProperty(window,"__STREAM_ATLAS_SHA",{value:async()=>{
  if(document.hidden||!atlas||!gl||atlasUploads!==28||window.__MULTI_READY!==true)throw Error("Atlas diagnostic requires a complete visible native scene");
  const read=gl.getParameter(gl.READ_FRAMEBUFFER_BINDING),draw=gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING),pack=gl.getParameter(gl.PACK_ALIGNMENT);
  if(gl.getError()!==gl.NO_ERROR)throw Error("Preexisting GPU error");
  const f=gl.createFramebuffer();if(!f)throw Error("Atlas diagnostic FBO unavailable");
  const data=new Uint8Array(3997*3669*4);
  try{gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,atlas,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)throw Error("Exact atlas readback FBO incomplete");
   gl.pixelStorei(gl.PACK_ALIGNMENT,4);gl.readPixels(0,0,3997,3669,gl.RGBA,gl.UNSIGNED_BYTE,data);
   if(gl.getError()!==gl.NO_ERROR)throw Error("Actual atlas readback failure");
  }finally{gl.bindFramebuffer(gl.READ_FRAMEBUFFER,read);gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER,draw);gl.pixelStorei(gl.PACK_ALIGNMENT,pack);gl.deleteFramebuffer(f);}
  const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",data)),x=>x.toString(16).padStart(2,"0")).join("");
  return {sha256:hash,bytes:data.byteLength,dimensions:[3997,3669]};
 }});
})()
"""
def probe(page):return page.evaluate("window.__STREAM_PROBE?.()??null")
def dataurl(s):
    prefix="data:image/png;base64,";require(s.startswith(prefix),"Unexpected capture MIME")
    return base64.b64decode(s[len(prefix):],validate=True)
def validate(evidence,observed,mode):
    require(evidence["ready"] and not evidence["releaseGatePass"] and evidence["performanceMeasured"] is False and evidence["fullWorld"] is False,"Unexpected readiness/performance scope")
    a=evidence["startup"]["assets"];b=evidence["backend"];m=a["bootMetrics"]
    require(evidence["startup"]["decodeStrategy"]==mode and m["strategy"]==mode and a["uploaded"] and a["decoded"]==28,"Wrong exact registry transaction")
    require(a["verified"]==41 and a["manifestHashes"]==1,"Exact verified input count changed")
    require(b["uploads"]==28 and b["allocatedPixels"]==14664993 and b["uploadedPixels"]==11787221 and b["pages"]==1,"Exact immutable source atlas residency changed")
    require(m["liveDecodedPixels"]==0 and m["peakDecodedPixels"]==(2476280 if mode=="stream" else 11787221),"Peak open decoded estimate")
    require(observed["open"]==0 and observed["closes"]==observed["decodeResolved"]==28 and observed["peak"]==(1 if mode=="stream" else 28),"Actual ImageBitmap ownership differs")
    require(observed["atlasUploads"]==observed["firstDrawUploads"]==28,"Partial atlas submission")
    require(observed["atlasAtDigest"]==observed["firstDecodeAtDigest"]==observed["digests"],"All selected verification must precede first native decode or GL atlas allocation")
    require(observed["firstDecodeAtlas"]==(mode=="stream"),"Expected transaction ordering")
    if mode=="stream":require(b["textureReady"] and b["transactionUploaded"]==28,"Missing committed transaction")
    require(evidence["startup"]["durationMs"]>=0 and m["decodeAwaitMs"]>=0 and m["uploadCallMs"]>=0,"Invalid startup wall metrics")
def pair(stage,out):
    out.mkdir(parents=True,exist_ok=True);report={"scope":"Actual matched native source atlas and scene pixels; hosted browser wall timing only, no physical FPS/memory/release qualification","pageErrors":[],"foreignRequests":[],"errors":[],"network":[],"modes":{},"liveTrials":[],"physicalDeviceVerified":False,"performanceMeasured":False,"releaseQualified":False}
    gate=base.Gate();server=base.Server(("127.0.0.1",0),lambda *a,**k:base.Handler(*a,root=stage,gate=gate,**k))
    threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}";route=origin+"/test/native-multi-region.html"
    def save():(out/"summary.json").write_text(json.dumps(report,indent=2)+"\n",encoding="utf8")
    try:
      with tempfile.TemporaryDirectory() as td,base.NativeChrome(td,origin,report) as browser:
       first=browser.context.new_page()
       first.goto(route+"?lifecycleDiagnostic=1&bootDiagnostic=1")
       strict=base.until(first,lambda x:x["ready"] or x["error"],"Normal hardware preflight",80);report["strict"]=strict;save()
       software=not strict["ready"]
       if software:
        require("HOLD:" in str(strict["error"]),"Normal route failed for nonhardware reason")
        first.goto(route+"?softwareCorrectness=1&bootDiagnostic=1&decodeStrategy=stream")
        s=base.until(first,lambda x:x["ready"] or x["error"],"Unqualified software and stream flags must HOLD",60)
        require(not s["ready"] and "HOLD:" in str(s["error"]),"Unqualified software flag bypass");report["unqualified"]=s;save()
       soft="&softwareCorrectness=1" if software else ""
       for mode in ("eager","stream"):
        folder=out/mode;folder.mkdir(exist_ok=True)
        first.goto(route+"?fixture=1&bootDiagnostic=1&decodeStrategy="+mode+soft)
        base.until(first,lambda x:x["ready"] or x["error"],"Actual matched manual fixture",100)
        e=first.evaluate("window.__MULTI.evidence()");p=probe(first);report[mode+"BeforeValidation"]={"evidence":e,"probe":p};save();require(isinstance(p,dict),"Actual stream diagnostic probe absent");validate(e,p,mode)
        require(e["witness"]["correctnessOnly"]==software,"Wrong software/hardware witness")
        atlas=first.evaluate("window.__STREAM_ATLAS_SHA()")
        require(atlas["bytes"]==58659972 and atlas["dimensions"]==[3997,3669],"Incorrect raw atlas readback")
        item={"startup":e["startup"],"probe":p,"atlas":atlas,"states":[]};report["modes"][mode]=item;save()
        for phase in (0,1,60,120,180):
          # Cumulative deterministic steps identical between arms, not
          # physical frame timing. Each capture draws one extra manual step.
          if phase:first.evaluate(f"window.__MULTI.tick({phase})")
          got=first.evaluate("window.__MULTI.capture()")
          raw,reference=dataurl(got["raw"]),dataurl(got["reference"])
          (folder/f"{phase}-native.png").write_bytes(raw);(folder/f"{phase}-reference.png").write_bytes(reference)
          state=got["evidence"];item["states"].append({"phase":phase,"revision":state["runtime"]["revision"],"rooms":state["rooms"],"rawPNGsha":sha(raw),"referencePNGsha":sha(reference)});save()
       a,b=report["modes"]["eager"],report["modes"]["stream"]
       require(a["atlas"]==b["atlas"],"Actual full source atlas raw byte hash differs")
       for p,q in zip(a["states"],b["states"]):
        require(p["phase"]==q["phase"] and p["revision"]==q["revision"] and p["rooms"]==q["rooms"],"Matched authored state differs")
        phase=p["phase"]
        for k in ("native","reference"):
         left=Image.open(out/"eager"/f"{phase}-{k}.png").convert("RGBA");right=Image.open(out/"stream"/f"{phase}-{k}.png").convert("RGBA")
         require(left.size==right.size and ImageChops.difference(left,right).getbbox(alpha_only=False) is None,f"Actual matched {k} pixel mismatch phase {phase}")
       report["pixelPairPass"]=True;save()
       # Genuine native browser visibility; use one second blank page for
       # ordinary warm return and delayed in-flight transaction interruption.
       other=browser.context.new_page();pages=[first,other];base.activate(first,pages)
       for trial,mode in enumerate(("eager","stream","stream","eager","eager","stream")):
        first.goto(route+"?lifecycleDiagnostic=1&bootDiagnostic=1&decodeStrategy="+mode+soft+"&trial="+str(trial))
        s=base.ready(first,software);p=probe(first);validate(s["life"],p,mode)
        base.activate(other,pages);parked=base.park(first);before=probe(first)
        base.activate(first,pages)
        returned=base.until(first,lambda x:x["life"] and x["life"]["runtime"]["submitted"]>parked["life"]["runtime"]["submitted"],"Ordinary warm return submission")
        base.same(parked,returned,"Warm return");after=probe(first)
        require(before==after,"Warm return changed immutable asset/decode ownership counters")
        report["liveTrials"].append({"trial":trial,"mode":mode,"startup":s["life"]["startup"],"probe":p,"parked":parked,"return":returned});save()
       # Deliberately hold one REAL ImageBitmap decode result before the
       # async registry receives it. Real hide invalidates partial owner.
       first.goto(route+"?lifecycleDiagnostic=1&bootDiagnostic=1&decodeStrategy=stream&holdDecode=1"+soft)
       end=time.monotonic()+80
       while time.monotonic()<end and not probe(first)["held"]:time.sleep(.075)
       held=probe(first);require(held["held"] and held["atlasUploads"]==0 and held["firstDrawUploads"] is None and held["open"]==1,"No actual held incomplete stream")
       report["holdStarted"]=held;save()
       base.activate(other,pages);require(first.evaluate("window.__STREAM_RELEASE()") is True,"Missing actual held decode release")
       s=base.until(first,lambda x:x["life"] and x["life"].get("runtime") and x["life"]["runtime"]["status"]=="waiting-visible","Hidden partial stream disposed")
       hidden=probe(first);require(hidden["open"]==0 and hidden["closes"]==1 and hidden["atlasDeleted"]==1 and hidden["atlasUploads"]==0 and hidden["firstDrawUploads"] is None,"Hidden partial upload/bitmap leaked")
       require(not s["ready"] and all(v==0 for v in s["probe"]["hidden"].values()),"Hidden partial branch performed GPU upload/draw")
       report["holdHidden"]=hidden;save()
       base.activate(first,pages);resumed=base.ready(first,software);p=probe(first)
       require(p["open"]==0 and p["decodeResolved"]==29 and p["closes"]==29 and p["atlasUploads"]==28 and p["firstDrawUploads"]==28,"Fresh visible stream did not commit exact complete atlas")
       report["holdResumed"]={"startup":resumed["life"]["startup"],"probe":p};save()
       browser.send("bridge.drain");require(not report["errors"] and not report["pageErrors"] and not report["foreignRequests"],"Actual browser or external request error")
       report["hiddenSafetyPass"]=True;report["softwareCorrectnessOnly"]=software
    except Exception as e:
      report["errors"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf8")
    finally:
      gate.release.set();server.shutdown();server.server_close();report["passed"]=bool(report.get("pixelPairPass") and report.get("hiddenSafetyPass") and not report["errors"]);save()
    return 0 if report["passed"] else 1
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("stage",type=Path);p.add_argument("out",type=Path);a=p.parse_args();raise SystemExit(pair(a.stage.resolve(),a.out.resolve()))
