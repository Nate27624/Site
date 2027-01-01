"""Actual CSS fixed source-grid vs split monitor-sized WebGL sampler.
Distinct from direct projected canvas and prior strict RED tests.
Uses exact archived genuine original source density/time/rect and source PNG.
No full world, production, hardware, or user performance assertion.
"""
import argparse,base64,functools,hashlib,http.server,io,json,math,pathlib,shutil,threading,traceback,zipfile
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
def need(v,m):
    if not v:raise AssertionError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
def extract(path,digest,want,root):
    b=path.read_bytes();need(sha(b)==digest,"Exact immutable original evidence")
    rows=[]
    with zipfile.ZipFile(io.BytesIO(b)) as z:
      p=json.loads(z.read("report.json"))
      for label in want:
        c=next(x for x in p["cases"] if x["label"]==label)
        need(c["literal"]["premulMax"]==c["literal"]["alphaMax"]==0 and c["literal"]["alphaPixels"]>0 and c["witness"]["presentation"]=="native","Genuine original literal prior evidence absent")
        f=label+"/dream-original.png";data=z.read(f);dest=root/(label+"-dream.png");dest.write_bytes(data)
        rows.append({"label":label,"viewport":c["viewport"],"dpr":c["dpr"],"actualPaint":c["actualPaint"],"witness":c["witness"],"source":dest.name,"sourceSHA256":sha(data)})
    return rows
def diff(a,b,rect):
    need(a.size==b.size,"Actual compositor dimensions mismatch")
    d=ImageChops.difference(a.convert("RGB"),b.convert("RGB"));w,h=d.size
    x,y,W,H=rect;l=math.floor(x)-2;t=math.floor(y)-2;r=math.ceil(x+W)+2;bt=math.ceil(y+H)+2
    maxall=inside=outside=gt1=gt5=0
    for y in range(h):
      for x in range(w):
        v=max(d.getpixel((x,y)));maxall=max(maxall,v)
        if not v:continue
        if l<=x<r and t<=y<bt:inside+=1;gt1+=v>1;gt5+=v>5
        else:outside+=1
    return {"max":maxall,"insideChanged":inside,"outsideChanged":outside,"gt1":gt1,"gt5":gt5,"passed":maxall<=1 and outside==0}
def run(repo,out,a1,a2,a3):
    out.mkdir();stage=out/"stage";stage.mkdir()
    shutil.copyfile(repo/"tools/native-cat-source-grid-actual.js",stage/"grid.js");shutil.copyfile(repo/"src/rooms/lounge/cat-sleep.js",stage/"cat-sleep.js")
    (stage/"index.html").write_text('<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>html,body{margin:0;width:100%;height:100%;overflow:hidden}canvas{display:block;position:absolute}</style><canvas id="raw"></canvas><canvas id="gpu"></canvas><script type="module" src="./grid.js"></script>')
    cases=extract(a1,"e1910c4566bfb089ea45787868129ed3c9f22b467e3189af2eea56de825be38c",["desktop-left"],stage)+extract(a2,"c959b992298cade1b327340ab5bd5b88a92439fef288d1b5fec6a8af55027643",["desktop-right"],stage)+extract(a3,"a30f26576a12aae1873b4c8b297448366cf86d24495f892f0c3a7f4943581ec120",["compact-left","compact-right"],stage)
    report={"passed":False,"strictContextPeak":1,"priorFullViewportRedPreserved":True,"priorProjectedLocalRedPreserved":True,"fullWorld":False,"physicalVerified":False,"sourceGridOnly":True,"archiveSourceOnly":True,"cases":[]}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2))
    save();server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(stage)));threading.Thread(target=server.serve_forever,daemon=True).start();origin="http://127.0.0.1:"+str(server.server_port)
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        for c in cases:
          d=out/c["label"];d.mkdir();ctx=browser.new_context(viewport=c["viewport"],device_scale_factor=c["dpr"],reduced_motion="reduce" if c["actualPaint"]["still"] else "no-preference")
          page=ctx.new_page();errors=[];foreign=[]
          page.on("pageerror",lambda e:errors.append(str(e)));page.on("request",lambda r:foreign.append(r.url) if not r.url.startswith(origin) and not r.url.startswith("data:") and not r.url.startswith("blob:") else None)
          page.goto(origin+"/",wait_until="domcontentloaded");page.wait_for_function("window.__CAT_GRID")
          prep=page.evaluate("c=>window.__CAT_GRID.prepare(c)",c)
          row={"label":c["label"],"reference":c,"actualShader":prep,"backgrounds":[],"passed":False};report["cases"].append(row);save()
          for i,color in enumerate([[24,35,49],[220,192,145]]):
            page.evaluate("c=>window.__CAT_GRID.present('reference',c)",color)
            rb=page.screenshot(type="png",scale="device",animations="allow");(d/(str(i)+"-original-css.png")).write_bytes(rb)
            a=Image.open(io.BytesIO(rb)).convert("RGB")
            data=base64.b64decode(page.evaluate("c=>window.__CAT_GRID.present('gpu',c)",color));(d/(str(i)+"-gpu.rgba")).write_bytes(data)
            gb=page.screenshot(type="png",scale="device",animations="allow");(d/(str(i)+"-gpu-compositor.png")).write_bytes(gb)
            b=Image.open(io.BytesIO(gb)).convert("RGB")
            wh=tuple(prep["backing"]);need(a.size==b.size==wh and len(data)==wh[0]*wh[1]*4,"Actual declared device compositor size")
            raw=Image.frombytes("RGBA",wh,data).transpose(Image.Transpose.FLIP_TOP_BOTTOM).convert("RGB")
            q=diff(a,b,prep["physicalRect"]);gp=diff(raw,b,prep["physicalRect"])
            row["backgrounds"].append({"background":color,"cssVsGpu":q,"gpuRawVsCompositor":gp});save()
            print(json.dumps({"label":c["label"],"color":color,"sourceDensity":prep["sourceDensity"],"sourcePixels":prep["pixels"],"result":q,"rawVsCompositor":gp}),flush=True)
          need(not errors and not foreign,"Actual isolated original CSS/source-grid browser error")
          row["passed"]=all(x["cssVsGpu"]["passed"] and x["gpuRawVsCompositor"]["max"]==0 for x in row["backgrounds"]);save();ctx.close()
        browser.close();report["passed"]=len(report["cases"])==len(cases) and all(c["passed"] for c in report["cases"]);save();need(report["passed"],"Actual original source-grid CSS sampler strict RED")
    except BaseException:
      report["error"]=traceback.format_exc();save();raise
    finally:server.shutdown()
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("--repo",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True);p.add_argument("--archive1",type=pathlib.Path,required=True);p.add_argument("--archive2",type=pathlib.Path,required=True);p.add_argument("--archive3",type=pathlib.Path,required=True);a=p.parse_args();run(a.repo,a.out,a.archive1,a.archive2,a.archive3)
