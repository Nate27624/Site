"""Bounded same-source actual browser decorative ambient comparator; software correctness only."""
import argparse,base64,functools,http.server,io,json,pathlib,threading,math
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
def need(v,m):
    if not v:raise AssertionError(m)
def image(data):return Image.open(io.BytesIO(base64.b64decode(data.split(",",1)[1]))).convert("RGBA")
def metrics(a,b):
    need(a.size==b.size,"Image shape")
    r,g,b,alpha=ImageChops.difference(a,b).split();rgb=ImageChops.lighter(ImageChops.lighter(r,g),b);h=rgb.histogram();ah=alpha.histogram()
    return {"peak":max(i for i,n in enumerate(h) if n),"over5":sum(h[6:]),"changed":sum(h[1:]),"alphaPeak":max(i for i,n in enumerate(ah) if n),"alphaChanged":sum(ah[1:]),"strict":sum(h[6:])==0 and sum(ah[1:])==0}
class Handler(http.server.SimpleHTTPRequestHandler):
    protocol_version="HTTP/1.1"
    extensions_map={**http.server.SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".json":"application/json",".bin":"application/octet-stream"}
    def log_message(self,*args):pass
def run(browser,url,folder,name,w,h,dpr,still):
    folder.mkdir();context=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr,reduced_motion="reduce" if still else "no-preference")
    page=context.new_page();page.set_default_timeout(15000);errors=[];page.on("pageerror",lambda e:errors.append(str(e)))
    row={"name":name,"still":still,"frames":[],"errors":errors,"behaviorPass":False,"strict":False}
    def save():(folder/"report.json").write_text(json.dumps(row,indent=2))
    try:
        page.goto(url+"?ambientFixture=1&softwareCorrectness=1",wait_until="domcontentloaded")
        page.wait_for_function("window.__MULTI_READY===true||typeof window.__MULTI_ERROR==='string'",timeout=60000)
        need(page.evaluate("window.__MULTI_ERROR??null") is None,"Native entry error")
        page.evaluate("document.querySelector('aside').style.visibility='hidden'")
        old=None
        for n in range(1 if still else 3):
            if old is not None:page.wait_for_function("old=>__MULTI.evidence().rooms['decorative-ambient'].state.time>=old+.15",arg=old)
            c=page.evaluate("window.__MULTI.capture()");e=c["evidence"];a,b=image(c["raw"]),image(c["reference"])
            actor=e["rooms"]["decorative-ambient"];t=actor["state"]["time"];old=t;cmds=actor["slots"]["effect:rocket-thruster"]["commands"]
            need(len(cmds)==(0 if still else 11),"Decorative ambient command count")
            need(t is None if still else math.isclose(t,math.floor(actor["clock"]["t"]*20)/20,abs_tol=1e-12),"Exact original source clock")
            need(len(e["runtime"]["trace"])==38 and not e["runtime"]["fullWorld"],"Exact isolated scope")
            need(e["rooms"]["player-room"]["state"]["riders"]<=1,"One primary rider")
            sx,sy,ox,oy=e["view"]["projection"];x,y,ww,hh=[963.4249471458774,63.32115963855422,95.13742071881607,48.76242469879518]
            roi=(max(0,math.floor(ox+(x-2)*sx)),max(0,math.floor(oy+(y-2)*sy)),min(a.width,math.ceil(ox+(x+ww+2)*sx)),min(a.height,math.ceil(oy+(y+hh+2)*sy)))
            # Raw and literal Canvas oracle are same revision. Compositor may advance; label separately.
            z=Image.open(io.BytesIO(page.locator("canvas").screenshot(scale="device",timeout=10000))).convert("RGBA")
            same=e["runtime"]["revision"]==page.evaluate("__MULTI.evidence().runtime.revision")
            for im,s in [(a,"native"),(b,"source"),(z,"compositor")]:im.crop(roi).save(folder/f"{n}-{s}.png")
            if n==0:a.save(folder/"full-native.png");b.save(folder/"full-source.png")
            row["frames"].append({"time":t,"commandCount":len(cmds),"raw":metrics(a,b),"decorativeRoi":metrics(a.crop(roi),b.crop(roi)),"compositorRoi":metrics(z.crop(roi),b.crop(roi)),"compositorSameRevision":same,"clock":actor["clock"],"backend":e["backend"],"witness":e["witness"],"roi":roi});save()
        need(not errors and not page.evaluate("window.__MULTI_ERROR??null"),"Page error")
        row["behaviorPass"]=True
        row["strict"]=all(f["raw"]["strict"] and f["decorativeRoi"]["strict"] and (not f["compositorSameRevision"] or f["compositorRoi"]["strict"]) for f in row["frames"])
    except Exception as exc:row["failure"]=str(exc)
    finally:save();context.close()
    return row
def main():
    p=argparse.ArgumentParser();p.add_argument("stage",type=pathlib.Path);p.add_argument("out",type=pathlib.Path);args=p.parse_args();args.out.mkdir()
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(args.stage.resolve())));threading.Thread(target=server.serve_forever,daemon=True).start()
    url=f"http://127.0.0.1:{server.server_port}/test/native-decorative-ambient.html";rows=[]
    try:
        with sync_playwright() as playwright:
            browser=playwright.chromium.launch(headless=True,args=["--enable-unsafe-swiftshader"])
            for name,w,h,dpr,still in [("desktop",1920,1080,1,False),("mobile",390,844,2,False),("desktop-still",1920,1080,1,True),("mobile-still",390,844,2,True)]:
                row=run(browser,url,args.out/name,name,w,h,dpr,still);rows.append(row);print(json.dumps({"name":name,"behaviorPass":row["behaviorPass"],"strict":row["strict"],"frames":len(row["frames"]),"failure":row.get("failure")}),flush=True)
            browser.close()
        summary={"cases":rows,"performanceMeasured":False,"physicalDeviceVerified":False,"fullWorld":False,"releaseGatePass":False}
        (args.out/"summary.json").write_text(json.dumps(summary,indent=2))
        return 0 if all(r["behaviorPass"] and r["strict"] for r in rows) else 1
    finally:server.shutdown()
if __name__=="__main__":raise SystemExit(main())
