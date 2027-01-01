"""Bounded original 1.5x source-grid threshold proof, actual CSS native control and exact static viewport cache. No world runtime."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import base64,hashlib,io,json,threading,sys
from PIL import Image,ImageChops,ImageMath
from playwright.sync_api import sync_playwright
ROOT=Path(__file__).resolve().parent.parent
OUT=Path(sys.argv[1]).resolve();OUT.mkdir(parents=True,exist_ok=True)
WINS=[(589,309,764,518),(643,520,866,644)]
SEALS=["4447bee03129b83d4fc08b523ba63f114448a6bf05ae6fd3ba64de153a082201","533e95db2ba7a619279685176ffa056b2867358f3ee13780b7227833ac44aa16"]
def img(b):return Image.open(io.BytesIO(b)).convert("RGBA")
def img64(v):return img(base64.b64decode(v))
def premul(a):
    r,g,b,alpha=a.split()
    return Image.merge("RGBA",(ImageChops.multiply(r,alpha),ImageChops.multiply(g,alpha),ImageChops.multiply(b,alpha),alpha))
def peak(a,b,mask=None):
    d=ImageChops.difference(premul(a),premul(b));q=ImageChops.lighter(ImageChops.lighter(d.getchannel("R"),d.getchannel("G")),ImageChops.lighter(d.getchannel("B"),d.getchannel("A")))
    hist=q.histogram();res={"peak":q.getextrema()[1],"changed":sum(hist[1:]),"gt1":sum(hist[2:]),"gt5":sum(hist[6:]),"bbox":q.getbbox()}
    if mask is not None:res["outsidePeak"]=ImageChops.multiply(q,ImageChops.invert(mask)).getextrema()[1]
    return res,q
def save_named(name,a):a.save(OUT/(name+".png"))
class Handler(SimpleHTTPRequestHandler):
    extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript"}
    def log_message(self,*a):pass
class Server(ThreadingHTTPServer):daemon_threads=True
r={"scope":"bounded actual historical source grid and original static cache only","sourceGridQualified":False,"thresholdQualified":False,"fullWorld":False,"releaseGatePass":False,"physicalDeviceVerified":False,"performanceMeasured":False,"targets":[]}
def save():(OUT/"report.json").write_text(json.dumps(r,indent=2,sort_keys=True))
save();server=Server(("127.0.0.1",0),partial(Handler,directory=str(ROOT)));threading.Thread(target=server.serve_forever,daemon=True).start()
try:
    with sync_playwright() as pw:
        b=pw.chromium.launch(headless=True,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        c=b.new_context(viewport={"width":1400,"height":862},device_scale_factor=1.5);p=c.new_page();p.goto(f"http://127.0.0.1:{server.server_port}/tools/portal-threshold-source-grid-probe.html")
        p.wait_for_function("window.__GRID_READY||window.__GRID_ERROR",timeout=30000)
        assert p.evaluate("window.__GRID_ERROR||null") is None,p.evaluate("window.__GRID_ERROR")
        v=p.evaluate("window.__GRID_RESULT");r["view"]=v["view"];r["cssRect"]=v["cssRect"];r["dpr"]=v["dpr"];r["sourceGrid"]=v["sourceGrid"];r["foregroundGrid"]=v["foregroundGrid"]
        assert r["cssRect"]==[393,204,184,225] and r["dpr"]==1.5
        css=img(p.screenshot(omit_background=True,scale="device"));assert css.size==(2100,1293);c.close();b.close()
    source=img64(v["source"]);old=img64(v["old"]);rest=img64(v["rest"]);active=img64(v["active"])
    for i,(l,t,q,z) in enumerate(WINS):
        p=(ROOT/"labs/world/art/optional-portal-threshold/grid-proof"/f"window-{i}-target.png").read_bytes();assert hashlib.sha256(p).hexdigest()==SEALS[i]
        expect=img(p);local=(l-258,t-205,q-258,z-205)
        a=source.crop(local);c=css.crop((l,t,q,z));cp,cd=peak(c,expect);gp,gd=peak(a,expect)
        r["targets"].append({"window":i,"cssHistorical":cp,"sourceGridHistorical":gp})
        for n,x in [("historical",expect),("css",c),("grid",a),("css-diff",cd),("grid-diff",gd)]:save_named(f"window-{i}-{n}",x)
    mask=Image.new("L",old.size,0)
    for l,t,q,z in WINS:mask.paste(255,(l-258,t-205,q-258,z-205))
    r["sourceRest"],d0=peak(old,rest,mask);r["sourceActive"],d1=peak(rest,active,mask)
    for n,x in [("old",old),("rest",rest),("active",active),("source-rest-diff",d0),("source-active-diff",d1)]:save_named(n,x)
    oldp,restp,activep=[img64(v[k]["raw"]) for k in ["projectedOld","projectedRest","projectedActive"]]
    r["projectedRest"],pd=peak(oldp,restp);r["projectedActive"],ad=peak(restp,activep)
    r["foregroundEdge"],ed=peak(oldp.crop((390,261,395,278)),restp.crop((390,261,395,278)))
    r["cache"]={k:{**v[k]["cost"],**v[k]["cache"]} for k in ["projectedOld","projectedRest","projectedActive"]}
    for n,x in [("projected-old",oldp),("projected-rest",restp),("projected-active",activep),("projected-rest-diff",pd),("projected-active-diff",ad),("foreground-edge-diff",ed)]:save_named(n,x)
    r["sourceGridQualified"]=all(x["cssHistorical"]["peak"]<=1 and x["sourceGridHistorical"]["peak"]<=1 for x in r["targets"]) and r["sourceRest"]["peak"]<=1 and r["sourceRest"]["outsidePeak"]==0 and r["sourceActive"]["outsidePeak"]==0 and r["sourceActive"]["changed"]>0 and r["projectedRest"]["peak"]<=1 and r["foregroundEdge"]["peak"]<=1
    save();print(json.dumps(r,indent=2));assert r["sourceGridQualified"],"Strict historical source-grid restoration red; do not integrate"
except BaseException as e:r["error"]=repr(e);save();raise
finally:server.shutdown()
