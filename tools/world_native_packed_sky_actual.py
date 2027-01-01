"""One actual software correctness visit per compact/desktop geometry."""
import argparse,base64,collections,functools,hashlib,http.server,json,pathlib,threading,traceback
from urllib.parse import urlsplit
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright
def sha(b):return hashlib.sha256(b).hexdigest()
def need(ok,msg):
 if not ok:raise RuntimeError("SKY actual HOLD: "+msg)
def dump(p,obj):p.write_text(json.dumps(obj,indent=2,sort_keys=True))
def pixels(p):
 im=Image.open(p).convert("RGBA");return im
def metrics(a,b):
 need(a.size==b.size,"comparison size");d=ImageChops.difference(a,b);c=d.split();m=ImageChops.lighter(ImageChops.lighter(c[0],c[1]),c[2]);h=m.histogram();pk=max(i for i,n in enumerate(h) if n)
 return {"pixels":a.width*a.height,"rgbPeak":pk,"rgbOver1":sum(h[2:]),"rgbOver5":sum(h[6:]),"alphaPeak":c[3].getextrema()[1],"strict":pk<=1 and c[3].getextrema()[1]==0}
def selected(a,b,pos):
 av,bv=a.load(),b.load();h=collections.Counter(max(abs(x-y) for x,y in zip(av[i,j][:3],bv[i,j][:3])) for i,j in pos);ap=max(abs(av[i,j][3]-bv[i,j][3]) for i,j in pos)
 return {"pixels":len(pos),"rgbPeak":max(h),"rgbOver1":sum(n for k,n in h.items() if k>1),"alphaPeak":ap,"hist":dict(h),"strict":max(h)<=1 and ap==0}
def old_positions(ev):
 ref=pixels(ev/"reference-production.png");candidate=pixels(ev/"static-raw.png");mask=pixels(ev/"mandatory-screen-exclusion.png")
 report=json.loads((ev/"report.json").read_text());commands=json.loads((ev/"static-commands.json").read_text());sx,sy,dx,dy=report["ready"]["view"]["projection"]
 def support(c):
  q=c["quad"];return(dx+min(q[::2])*sx,dy+min(q[1::2])*sy,dx+max(q[::2])*sx,dy+max(q[1::2])*sy)
 boxes=[support(c) for c in commands[1:]];a,b,m=ref.load(),candidate.load(),mask.load();isolated=[];mixed=0
 for y in range(ref.height):
  for x in range(ref.width):
   if m[x,y][0] and max(abs(i-j) for i,j in zip(a[x,y][:3],b[x,y][:3]))>5:
    if any(l<=x+.5<=r and t<=y+.5<=bottom for l,t,r,bottom in boxes):mixed+=1
    else:isolated.append((x,y))
 need(len(isolated)==558 and mixed==27,"exact saved strict outlier selection");return ref,isolated,commands,mixed
def main():
 p=argparse.ArgumentParser();p.add_argument("--stage-package",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args();a.out.mkdir()
 inv=json.loads((a.stage_package/"inventory.json").read_text())
 for path,h in inv["rows"].items():need(sha((a.stage_package/path).read_bytes())==h,"stage inventory "+path)
 ev=a.stage_package/"evidence";saved,isolated,commands,mixed=old_positions(ev);savedDirect=pixels(ev/"reference-direct.png");expected_edges=[v for row in json.loads((ev/"edge-expected.json").read_text()) for v in row]
 server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(a.stage_package/"stage")));threading.Thread(target=server.serve_forever,daemon=True).start()
 url=f"http://127.0.0.1:{server.server_port}/test/native-packed-sky-actual.html?diagnostic=sky-only&softwareCorrectness=1"
 summary={"skyOnly":True,"fullWorld":False,"releaseQualified":False,"softwareCorrectness":True,"physicalDeviceVerified":False,"performanceMeasured":False,"fullContextualHeld":True,"savedMixedStrictFailuresHeld":mixed,"savedOutsideScreenStrictFailures":585,"cases":{},"errors":[]}
 try:
  with sync_playwright() as pw:
   browser=pw.chromium.launch(headless=False,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--window-size=1930,1100"])
   for label,w,h,dpr in [("compact",390,844,2),("desktop",1920,1080,1)]:
    case=summary["cases"][label]={"w":w,"h":h,"dpr":dpr};ctx=browser.new_context(viewport={"width":w,"height":h},device_scale_factor=dpr)
    page=ctx.new_page();errors=[];foreign=[];failed=[]
    page.on("pageerror",lambda e:errors.append(str(e)));page.on("requestfailed",lambda req:failed.append([urlsplit(req.url).path,req.failure]))
    ctx.route("**/*",lambda route:route.continue_() if urlsplit(route.request.url).hostname in ("127.0.0.1","localhost") else (foreign.append(route.request.url),route.abort()))
    try:
     page.goto(url,wait_until="domcontentloaded");page.wait_for_function("window.__SKY_READY||window.__SKY_ERROR",timeout=90000)
     error=page.evaluate("window.__SKY_ERROR??null");need(not error,error or "shader ready")
     q=page.evaluate("window.__SKY_READY");raw=base64.b64decode(q.pop("rawPNG"));literal=base64.b64decode(q.pop("referencePNG"));(a.out/(label+"-raw.png")).write_bytes(raw);(a.out/(label+"-literal.png")).write_bytes(literal);dump(a.out/(label+"-witness.json"),q)
     case["renderer"]=q["renderer"];case["witness"]=q;case["rawSHA"]=sha(raw);case["literalSHA"]=sha(literal);pim=pixels(a.out/(label+"-raw.png"));lim=pixels(a.out/(label+"-literal.png"))
     need(q["softwareCorrectness"] and "SwiftShader" in q["renderer"] and q["rawRetired"] and q["rawOwner"]["rawBytes"]==0 and q["registry"]["decoded"]==0 and q["restored"] and q["atlasPagesAllocated"]==1 and q["atlasSlot"]==[2054,721,1344,756] and q["uploads"]==5 and q["draws"]==2 and q["readbacks"]==2 and not q["fullWorld"],"isolated real shader witness")
     case["freshSkyOnly"]=metrics(lim,pim);case["edgeObserved"]=q["edges"];case["edgeExpected"]=expected_edges;case["edgePeak"]=max(abs(x-y) for x,y in zip(q["edges"],expected_edges));case["edgeStrict"]=case["edgePeak"]<=1
     if label=="compact":
      need(q["commands"]==commands and pim.size==(780,1688),"actual canonical original compact ten-root sequence/geometry")
      case["savedTop"]=metrics(saved.crop((0,0,780,600)),pim.crop((0,0,780,600)));case["savedIsolated558"]=selected(saved,pim,isolated)
      case["freshLiteralTopAgainstSavedDirect"]=metrics(savedDirect.crop((0,0,780,600)),lim.crop((0,0,780,600)));case["freshLiteralIsolatedAgainstSavedDirect"]=selected(savedDirect,lim,isolated)
      case["strict"]=case["savedTop"]["strict"] and case["savedIsolated558"]["strict"] and case["freshLiteralTopAgainstSavedDirect"]["rgbPeak"]==0 and case["freshLiteralIsolatedAgainstSavedDirect"]["rgbPeak"]==0 and case["edgeStrict"] and case["freshSkyOnly"]["strict"]
     else:case["strict"]=case["freshSkyOnly"]["strict"] and case["edgeStrict"]
    except Exception as e:case["error"]=str(e);summary["errors"].append(label+": "+str(e));case["trace"]=traceback.format_exc();case["strict"]=False
    finally:
     case["pageErrors"]=errors;case["foreign"]=foreign;case["failed"]=failed
     if errors or foreign or failed:case["strict"]=False
     dump(a.out/"summary.json",summary);ctx.close()
   browser.close()
 finally:server.shutdown();server.server_close()
 summary["strictSkyOnlyPass"]=all(summary["cases"].get(k,{}).get("strict") for k in ("compact","desktop")) and not summary["errors"]
 dump(a.out/"summary.json",summary);print(json.dumps({k:{j:v for j,v in c.items() if j!="witness"} for k,c in summary["cases"].items()},indent=2))
 return 0 if summary["strictSkyOnlyPass"] else 1
if __name__=="__main__":raise SystemExit(main())
