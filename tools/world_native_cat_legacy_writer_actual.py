"""One real private packed GPU stable sofa-order A/B. The only varied setting
moves exact owner-issued stable occurrences into original legacy z order.
Does not re-run isolated cat raster gate or claim original DOM pixel parity.
"""
import argparse,base64,hashlib,functools,http.server,io,json,pathlib,threading,traceback,math
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
BASE="22510e03172e247211d615095ccb688fb05494b0"
TREE="c7d7d7d5e7d33014bb3b67ad9c3de2b14a5e5879"
def need(v,m):
    if not v:raise AssertionError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    def log_message(self,*args):pass
def run(stage,out):
    out.mkdir()
    p=json.loads((stage/"provenance.json").read_text());raw=(stage/"stage.sha256").read_bytes()
    need(p["parent"]==BASE and p["parentTree"]==TREE and p["stagePaths"]==99 and p["stageSHA256"]==sha(raw),"Exact fixed stage provenance")
    rows={}
    for line in raw.decode().splitlines():
      h,n=line.split("  ",1);f=stage/n;need(n.startswith("stage/") and f.is_file() and sha(f.read_bytes())==h,"Stage bytes drift "+n);rows[n]=h
    need(len(rows)==99 and set(rows)=={f.relative_to(stage).as_posix() for f in (stage/"stage").rglob("*") if f.is_file()},"Exact staged inventory")
    report={"passed":False,"stage":p,"cases":[],"comparisons":[],"physicalVerified":False,"legacyCssQualified":False,"fullWorld":False,"priorLocalRasterRedPreserved":True,"priorOriginalCompositorRedPreserved":True}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage/"stage")));threading.Thread(target=server.serve_forever,daemon=True).start()
    origin="http://127.0.0.1:"+str(server.server_port);save()
    def decode(savepath,data):
      b=base64.b64decode(data);savepath.write_bytes(b);return sha(b)
    def signature(a):return json.dumps(a,sort_keys=True,separators=(",",":"))
    def capture(casepath,label,cap,snap,page):
      q=cap.copy();raw=q.pop("raw");textures=q.pop("textures")
      q["rawSHA256"]=decode(casepath/(label+"-raw.png"),raw);q["textureSHA256"]=[]
      for i,t in enumerate(textures):
        d=t.copy();buf=d.pop("raw");d["digest"]=decode(casepath/(label+"-texture-"+str(i)+".rgba"),buf);q["textureSHA256"].append(d)
      c=page.screenshot(type="png",animations="allow");(casepath/(label+"-compositor.png")).write_bytes(c);q["compositorSHA256"]=sha(c)
      q["accepted"]=snap["backend"]["persistentScreens"]["catSourceDiagnostic"]["last"]
      q["snapshot"]={"state":snap["runtime"]["status"],"revision":snap["runtime"]["revision"],"submitted":snap["runtime"]["submitted"],"frame":snap["backend"]["frames"],"hostFloor":snap["host"]["finalFloor"],"ingress":snap["runtime"]["viewAuthority"]["ingressBoundary"],"uploads":snap["backend"]["uploads"],"pages":snap["backend"]["pages"],"allocatedPixels":snap["backend"]["allocatedPixels"],"witness":snap["witness"],"legacy":snap["legacy"]}
      (casepath/(label+".json")).write_text(json.dumps(q,indent=1))
      need(q["snapshot"]["state"]=="ready" and q["snapshot"]["submitted"]==q["snapshot"]["frame"] and q["snapshot"]["hostFloor"]==q["snapshot"]["ingress"] and q["snapshot"]["uploads"]==55 and q["snapshot"]["pages"]==2 and q["snapshot"]["allocatedPixels"]==17777160 and q["snapshot"]["witness"]["correctnessOnly"],"Exact accepted native packed writer frame and floor")
      a=q["accepted"];need(a and a["sourceWriterOnly"] and a["revision"]==q["snapshot"]["revision"] and a["legacyOrder"]["actualPrivateWriter"] and a["legacyOrder"]["legacyPixelsQualified"] is False,"Exact private current writer receipt")
      need(a["actualCatSamples"]==a["rows"],"Original dream actual sampled rows")
      return q
    def support(q):
      order=q["accepted"]["legacyOrder"];roles=order["actualRoles"];p=q["projection"];boxes=[]
      indices=[roles["avatar"],roles["arm"],roles["glove"]]+([roles["cat"]] if order.get("raised") else [])
      for i in [v for v in indices if v is not None]:
        c=q["commands"][i]
        if c.get("kind")=="projected-authored-gesture":
          match=[v["rect"] for v in q["props"] if v["lane"]==c["lane"]];need(len(match)==1,"Exact projected typed gesture support");boxes+=match
        else:
          v=c["quad"];xx=[p[0]*x+p[2] for x in v[::2]];yy=[p[1]*y+p[3] for y in v[1::2]]
          boxes.append([math.floor(min(xx))-2,math.floor(min(yy))-2,math.ceil(max(xx))+2,math.ceil(max(yy))+2])
      return boxes
    def diff(a,b,boxes):
      a=Image.open(a).convert("RGB");b=Image.open(b).convert("RGB");need(a.size==b.size,"Same raw capture dimensions")
      d=ImageChops.difference(a,b);w,h=a.size;changed=outside=peak=gt5=0
      for y in range(h):
       for x in range(w):
        v=max(d.getpixel((x,y)))
        if not v:continue
        changed+=1;peak=max(peak,v);gt5+=v>5
        if not any(l<=x<r and t<=y<b for l,t,r,b in boxes):outside+=1
      return {"changed":changed,"outside":outside,"peak":peak,"gt5":gt5,"support":boxes}
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1380,1024"],ignore_default_args=["--disable-background-timer-throttling","--disable-backgrounding-occluded-windows","--disable-renderer-backgrounding"])
        for side,reduced in [("right",False),("left",False),("right",True)]:
          label=side+("-reduced" if reduced else "-active");arms={}
          for arm in ("source","legacy"):
            casepath=out/(label+"-"+arm);casepath.mkdir()
            ctx=browser.new_context(viewport={"width":390,"height":844},device_scale_factor=2,reduced_motion="reduce" if reduced else "no-preference")
            page=ctx.new_page();errors=[];foreign=[]
            ctx.add_init_script("if(location.protocol==='http:')localStorage.setItem('personalRealm.loungeTvPower','off')")
            page.on("pageerror",lambda e:errors.append(str(e)));page.on("request",lambda r:foreign.append(r.url) if not r.url.startswith(origin) and not r.url.startswith("data:") and not r.url.startswith("blob:") else None)
            page.goto(origin+"/test/cat.html?diagnostic=1&softwareCorrectness=1&arm="+arm,wait_until="domcontentloaded")
            page.wait_for_function("window.__NATIVE_READY===true || typeof window.__NATIVE_ERROR==='string'",timeout=45000,polling=100)
            need(page.evaluate("window.__NATIVE_READY===true"),"Actual private writer startup "+str(page.evaluate("window.__NATIVE_ERROR")))
            def snap():return page.evaluate("window.__PRIVATE_DIAG.snapshot()")
            def step(n):return page.evaluate("(n)=>window.__PRIVATE_DIAG.step(n)",n)
            q=snap();idle=capture(casepath,"idle",page.evaluate("window.__PRIVATE_DIAG.first()"),q,page)
            need(idle["accepted"]["legacyOrder"]["status"]=="local-normal" and not idle["accepted"]["legacyOrder"]["stableReordered"],"Idle source unchanged")
            x,y=page.evaluate("(k)=>window.__PRIVATE_DIAG.targets()[k]","catRight" if side=="right" else "catLeft");v=q["view"]
            page.mouse.move(v["left"]+x*v["unit"],v["top"]+y*v["unit"]);page.mouse.down();page.mouse.up()
            if not reduced:
              step(5)
              for _ in range(40):
                q=snap();t=q["pose"]["t"];kind=q["pose"]["petPose"]
                if kind and kind["kind"]=="petting" and t>=4.00:break
                remain=max(1,math.floor((4.00-t)*60))
                step(max(1,min(20,remain)))
              need(q["pose"]["petPose"] and q["pose"]["petPose"]["kind"]=="petting","No genuine stable original native cat pose")
            cap=page.evaluate("window.__PRIVATE_DIAG.capture()");q=snap();pet=capture(casepath,"pet",cap,q,page)
            a=pet["accepted"];o=a["legacyOrder"];r=o["actualRoles"]
            case={"label":label,"arm":arm,"idle":idle["snapshot"],"accepted":a,"pose":pet["pose"],"props":pet["props"],"errors":errors,"foreign":foreign,"passed":False}
            report["cases"].append(case);save()
            need(not errors and not foreign,"Unexpected actual page error/request")
            need(pet["pose"]["petPose"]["kind"]=="petting" and pet["pose"]["petPose"]["side"]==side and o["status"]=="local-stable" and o["legacySide"]==side and o["raised"]==(side=="right") and a["sourceWriterOnly"] and a["actualCatSamples"]>0,"Genuine stable current pet and sampled dream")
            if arm=="legacy":
              need(o["stableReordered"] and o["actualLegacyRequired"]==sorted(o["actualLegacyRequired"]),"Actual command stream did not satisfy the exact legacy local order")
              chosen=[r["avatar"],r["arm"]]+([r["cat"]] if side=="right" else [])+[r["glove"]];chosen=[i for i in chosen if i is not None]
              need(chosen==list(range(len(pet["commands"])-len(chosen),len(pet["commands"]))),"Original promoted cursor/cat/hand final order")
            else:
              need(not o["stableReordered"] and o["current"]==o["actualLocal"] and o["actualLegacyRequired"]!=sorted(o["actualLegacyRequired"]),"Original pre-fix order control did not differ")
            retired=page.evaluate("window.__PRIVATE_DIAG.retire()")
            case.update({"retired":retired,"passed":True});save();need(not retired["live"],"Original scratch source retirement leak")
            arms[arm]=(casepath,idle,pet);ctx.close()
          src,si,sp=arms["source"];fix,fi,fp=arms["legacy"]
          need(si["rawSHA256"]==fi["rawSHA256"],"Idle same exact GPU pixels")
          need(sp["pose"]==fp["pose"] and sp["revision"]==fp["revision"] and sp["projection"]==fp["projection"],"Same accepted source pose / phase / projection across actual arms")
          need(sorted(map(signature,sp["commands"]))==sorted(map(signature,fp["commands"])),"Exact same complete source command multiset across stable order comparator")
          need([t["digest"] for t in sp["textureSHA256"]]==[t["digest"] for t in fp["textureSHA256"]],"Actor texture bytes drift across order-only comparison")
          boxes=support(fp);pix=diff(src/"pet-raw.png",fix/"pet-raw.png",boxes)
          compositor=diff(src/"pet-compositor.png",fix/"pet-compositor.png",boxes)
          result={"label":label,"exactSamePose":True,"exactSameCommands":True,"actorTextureByteExact":True,"idleRawByteExact":True,"raw":pix,"compositorDiagnostic":compositor,"strictOutsideZero":pix["outside"]==0}
          report["comparisons"].append(result);save();print(json.dumps(result),flush=True)
          need(pix["outside"]==0,"Stable legacy order moved pixels outside exact changed occurrence support")
        browser.close();report["passed"]=True;save()
    except BaseException:
      report["error"]=traceback.format_exc();save();raise
    finally:server.shutdown()
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--stage",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args();run(a.stage,a.out)
