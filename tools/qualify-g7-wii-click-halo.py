"""G7 click-location audit, actual standard trusted pointer clicks; no product edits.
Uses exact normal published assets + qualified loopback software-only entry. No FPS claim.
"""
import functools,hashlib,http.server,json,pathlib,sys,threading,traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
BUILD="d86dabd1c050600cc42652e9b137968979113408"
TREE=__import__("os").environ["CANDIDATE_TREE"]
CASES=[
 ("tv-center",(266,410),"tv","on"),("tv-top",(270,389),"tv","on"),("tv-lower",(260,428),"tv","on"),
 ("tv-cabinet",(245,439),"tv","on"),("tv-off-to-on",(266,410),"tv","off"),
 ("wii-core",(259,458),"wii","off"),("wii-bottom",(254,471),"wii","off"),
 ("wii-below",(254,475),"wii","off"),("wii-right",(273,463),"wii","off"),
 ("wii-near-left",(239,460),"wii","off"),
 ("outside",(228,475),"none","off"),("beanbag",(321,466),"other","off")]
class Quiet(http.server.SimpleHTTPRequestHandler):
 def log_message(self,*a):pass
def main(root,out):
 out.mkdir()
 server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)))
 threading.Thread(target=server.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{server.server_port}/test/g7-http-actual.html?softwareCorrectness=1&profile=1"
 rows=[]
 report={"scope":"actual trusted pointer click software correctness, no hardware FPS claim","build":BUILD,"tree":TREE,"rows":rows}
 map_=json.loads((root/"test/world.json").read_text())
 def coverage(name,p):
  m=map_["mediaMasks"][name];l,t,w,h=m["box"];cw,ch=m["size"];x=int((p[0]-l)*cw/w);y=int((p[1]-t)*ch/h)
  return 0<=x<cw and 0<=y<ch and (root/"test"/(name+"-hit.bin")).read_bytes()[y*cw+x]>0
 def read(page):
  return page.evaluate("""()=>{const p=__nativeWorldProfile();return {hit:p.actions.hitActions,frames:p.sourceCounters.frames,crt:p.sourceCounters.persistentScreens,seal:p.sourceSeal,viewport:p.viewport,power:localStorage.getItem('personalRealm.loungeTvPower'),error:window.__NATIVE_ERROR??null};}""")
 def project(p,v):
  sx,sy,ox,oy=v["projection"]
  return((ox+sx*p[0])*v["cssWidth"]/v["backingWidth"],(oy+sy*p[1])*v["cssHeight"]/v["backingHeight"])
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
   for viewport,ds in [({"width":1280,"height":800},1),({"width":1920,"height":989},2)]:
    for name,point,kind,power in CASES:
     row={"viewport":viewport,"dpr":ds,"case":name,"world":point,"intent":kind,"initialPower":power,"rawMask":{k:coverage(k,point) for k in ("lounge-wii-console","mountain-screen","media-console")}}
     rows.append(row);ctx=b.new_context(viewport=viewport,device_scale_factor=ds);page=ctx.new_page();errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
     try:
      page.add_init_script("localStorage.setItem('personalRealm.loungeTvPower',"+json.dumps(power)+");")
      page.goto(url,wait_until="domcontentloaded");page.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
      assert page.evaluate("window.__NATIVE_READY===true"),page.evaluate("window.__NATIVE_ERROR??null")
      a=read(page);assert a["seal"]["buildCommit"]==BUILD and a["seal"]["buildTree"]==TREE and not a["error"],a
      x,y=project(point,a["viewport"]);row["css"]=[x,y]
      # Capture actual visible artwork once for each display size.
      if name=="tv-center":
       xx,yy=project((196,375),a["viewport"]);rr,bb=project((380,505),a["viewport"])
       page.screenshot(path=str(out/f"lounge-{ds}.png"),clip={"x":max(0,xx),"y":max(0,yy),"width":rr-xx,"height":bb-yy})
      page.mouse.move(x,y);page.mouse.down();page.mouse.up()
      page.wait_for_function("(f)=>__nativeWorldProfile().sourceCounters.frames>=f+3",arg=a["frames"],timeout=20000)
      c=read(page);row["before"]={"actions":a["hit"],"power":a["power"],"crtPaints":a["crt"]["crtPaints"]};row["after"]={"actions":c["hit"],"power":c["power"],"crtPaints":c["crt"]["crtPaints"],"error":c["error"]}
      row["accepted"]=c["hit"]>a["hit"];row["tvToggle"]=a["power"]!=c["power"];row["wiiWakeEvidence"]=row["accepted"] and c["power"]=="off" and c["crt"]["crtPaints"]>a["crt"]["crtPaints"]
      row["correctnessOnly"]=True
     except Exception as e:row["error"]=str(e);row["trace"]=traceback.format_exc()
     finally:row["pageErrors"]=errors;ctx.close();(out/"report.json").write_text(json.dumps(report,indent=2)+"\n")
   b.close()
 finally:server.shutdown();server.server_close()
 print(json.dumps([{k:r.get(k) for k in ("viewport","dpr","case","world","rawMask","accepted","tvToggle","wiiWakeEvidence","error")} for r in rows],indent=2))
 assert len(rows)==len(CASES)*2 and all("after" in r and not r["after"]["error"] and not r["pageErrors"] for r in rows),"Audit did not complete cleanly"
 for r in rows:
  if r["intent"]=="tv":assert r["accepted"] and r["tvToggle"],r
  if r["intent"]=="wii":assert r["accepted"] and r["wiiWakeEvidence"] and not r["tvToggle"],r
  if r["intent"] in ("none","other"):assert not r["wiiWakeEvidence"] and not r["tvToggle"],r
  if r["intent"]=="other":assert r["accepted"],r
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
