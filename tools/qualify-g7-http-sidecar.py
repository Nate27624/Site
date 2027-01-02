"""Actual G6 wire-coded response reproduction and G7 full boot guard.
Gzip transfer wraps the exact existing zlib sidecar; Fetch decodes HTTP first.
No hardware guard bypass on normal package; separate loopback software fixture.
"""
import functools,gzip,hashlib,http.server,json,pathlib,sys,threading,traceback,urllib.parse
from playwright.sync_api import sync_playwright
P=pathlib.Path
PAYLOAD="private/packed-yuv-sky-rowdelta.zlib"
BASE="607ee5a03b0454346e5adce69d3cf59b968f63d5"
NEW="9ce96dcdcde5836d88d95d021e5dc19822e32a3a"
TREE="9c0a26e5519e74f06f6eae9714b92220907e218e"
HASH="4aa0955c27a62cfa57c84e757817df393da9989c73270ac3c7003ac070d2dc7a"
def need(ok,msg):
    if not ok:raise AssertionError(msg)
def main(root,out):
    out.mkdir();data=(root/"new/test"/PAYLOAD).read_bytes();need(len(data)==595474 and hashlib.sha256(data).hexdigest()==HASH,"Exact sidecar")
    result={"build":NEW,"tree":TREE,"passed":False,"physicalVerified":False,"cases":{}}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2)+"\n")
    class Handler(http.server.SimpleHTTPRequestHandler):
        def log_message(self,*a):pass
        def do_GET(self):
            path=urllib.parse.urlsplit(self.path).path
            if path.endswith("/test/"+PAYLOAD):
                mode=path.strip("/").split("/")[0]
                body=data
                if mode=="truncated":body=data[:-1]
                if mode=="overflow":body=data+b"x"
                if mode=="tampered":body=data[:100]+bytes([data[100]^1])+data[101:]
                if mode in ("gzip","base","truncated","overflow","tampered"):
                    wire=gzip.compress(body,compresslevel=9,mtime=0)
                    self.send_response(200);self.send_header("Content-Type","application/octet-stream");self.send_header("Content-Encoding","gzip");self.send_header("Content-Length",str(len(wire)));self.end_headers();self.wfile.write(wire);return
                self.send_response(200);self.send_header("Content-Type","application/octet-stream");self.send_header("Content-Length",str(len(body)));self.end_headers();self.wfile.write(body);return
            # Each corrected test uses the same immutable directory, varying only HTTP mode.
            parts=path.strip("/").split("/",1)
            if len(parts)==2 and parts[0] in ("gzip","identity","truncated","overflow","tampered"):
                self.path="/new/"+parts[1]
            return super().do_GET()
    srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)));threading.Thread(target=srv.serve_forever,daemon=True).start()
    origin=f"http://127.0.0.1:{srv.server_port}"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        try:
          for case in ("base","gzip","identity","truncated","overflow","tampered","normal-hostile"):
            ctx=browser.new_context(viewport={"width":1280,"height":800},device_scale_factor=1);page=ctx.new_page();row={"passed":False};result["cases"][case]=row;errs=[]
            page.on("pageerror",lambda e:errs.append(str(e)))
            page.add_init_script("""(()=>{let c={fetch:0,upload:0,draw:0};const f=window.fetch;window.fetch=(...a)=>{c.fetch++;return f(...a)};for(const [k,n] of [['texImage2D','upload'],['texSubImage2D','upload'],['drawArrays','draw'],['drawArraysInstanced','draw'],['drawElements','draw']]){const fn=WebGL2RenderingContext.prototype[k];WebGL2RenderingContext.prototype[k]=function(...a){c[n]++;return fn.apply(this,a)}}window.__sidecarCounts=()=>({...c});})()""")
            responses=[]
            page.on("response",lambda r:responses.append({"status":r.status,"url":r.url,"headers":r.headers}) if r.url.endswith(PAYLOAD) else None)
            try:
                if case=="base":url=origin+"/base/test/cursor.html?softwareCorrectness=1&profile=1"
                elif case=="normal-hostile":url=origin+"/new/test/native-packed-sky-regression-normal.html?profile=1&softwareCorrectness=1"
                else:url=origin+"/"+case+"/test/g7-http-actual.html?softwareCorrectness=1&profile=1"
                page.goto(url,wait_until="domcontentloaded");page.wait_for_function("window.__NATIVE_READY===true||window.__NATIVE_ERROR",timeout=90000)
                s=page.evaluate("()=>({ready:window.__NATIVE_READY===true,error:window.__NATIVE_ERROR??null,counts:__sidecarCounts(),status:document.querySelector('#status')?.textContent,bootHidden:document.querySelector('#boot-status')?.hidden,scopeHidden:document.querySelector('#scope')?.hidden,asideText:document.querySelector('aside')?.innerText,asideLength:document.querySelector('aside')?.innerText.length})")
                row["state"]=s;row["responses"]=responses
                if case=="base":need(not s["ready"] and "RAW sidecar content length" in s["error"],"Old build did not reproduce exact user's error")
                elif case=="normal-hostile":
                    need(not s["ready"] and "HOLD:" in s["error"] and s["counts"]=={"fetch":0,"upload":0,"draw":0},"Normal hardware guard bypassed")
                elif case in ("gzip","identity"):
                    need(s["ready"] and not s["error"] and s["bootHidden"] is True and s["scopeHidden"] is True and s["counts"]["draw"]>0,"G7 full scene boot failed: "+str(s))
                    p=page.evaluate("__nativeWorldProfile()");need(p["sourceSeal"]["buildCommit"]==NEW and p["sourceSeal"]["buildTree"]==TREE and p["device"]["gpuWitness"]["correctnessOnly"] and p["sourceCounters"]["allocatedPixels"]==17777160,"Exact full same-source profile")
                    v=p["viewport"];sx,sy,ox,oy=v["projection"];x=(ox+sx*405.675)*v["cssWidth"]/v["backingWidth"];y=(oy+sy*278.495)*v["cssHeight"]/v["backingHeight"]
                    page.mouse.move(x,y);page.mouse.down();page.mouse.up()
                    page.wait_for_function("()=>__nativeWorldProfile().actions.portalOpeningActions===1",timeout=20000)
                    need(not page.evaluate("window.__NATIVE_ERROR??null"),"Actual trusted post-boot input failed");row["profileSeal"]=p["sourceSeal"];row["trustedPortal"]=True
                else:
                    marker={"truncated":"RAW sidecar response truncated","overflow":"RAW sidecar response overflow","tampered":"sidecar length/hash"}[case]
                    need(not s["ready"] and marker in s["error"] and s["counts"]["upload"]==0 and s["counts"]["draw"]==0,"Malformed HTTP body not rejected safely: "+str(s))
                    need(s["bootHidden"] is False and s["scopeHidden"] is True and s["asideLength"]<220,"Failure UI exposed verbose internals")
                row["passed"]=True
            except Exception as e:row["error"]=str(e);row["trace"]=traceback.format_exc()
            finally:row["pageErrors"]=errs;save();ctx.close()
        finally:browser.close()
    finally:srv.shutdown();srv.server_close()
    result["passed"]=len(result["cases"])==7 and all(r["passed"] for r in result["cases"].values());save()
    print(json.dumps({"passed":result["passed"],"cases":{k:{"passed":v["passed"],"state":v.get("state"),"error":v.get("error"),"sidecar": [{"encoding":x["headers"].get("content-encoding"),"declared":x["headers"].get("content-length")} for x in v.get("responses",[])]} for k,v in result["cases"].items()}},indent=2))
    if not result["passed"]:raise SystemExit(1)
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
