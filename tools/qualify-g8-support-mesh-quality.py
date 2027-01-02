"""Strict actual raw visual parity of original full-local support meshes."""
import pathlib,functools,http.server,threading,json,sys,base64,math,numpy as np
from playwright.sync_api import sync_playwright
P=pathlib.Path;root=P(sys.argv[1]).resolve();out=P(sys.argv[2]);out.mkdir()
class Quiet(http.server.SimpleHTTPRequestHandler):
 protocol_version="HTTP/1.1"
 def log_message(self,*a):pass
http.server.ThreadingHTTPServer.request_queue_size=128
server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Quiet,directory=str(root)));threading.Thread(target=server.serve_forever,daemon=True).start()
url=f"http://127.0.0.1:{server.server_port}/test/g8-support.html?profile=1&softwareCorrectness=1"
report={"scope":"actual hosted WebGL source parity; exact no reordering; physical FPS not measured","rows":[]}
def save():(out/"report.json").write_text(json.dumps(report,indent=2))
boxes=[[55,206,2045,482],[61,22,2058,1262],[70,817,717,1183],[106,902,361,1293],[184,33,1340,850],[258,205,1214,855],[519,573,1053,773],[159,219,1952,1176],[788,787,1211,1147]]
try:
 with sync_playwright() as pw:
  b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
  for label,v,dpr in [("native",{"width":1280,"height":800},1),("highDPR",{"width":1536,"height":791},2.5),("compact",{"width":800,"height":500},1),("narrow",{"width":390,"height":844},3)]:
   baseline=None
   for grid in [0,64,32]:
    c=b.new_context(viewport=v,device_scale_factor=dpr);p=c.new_page();err=[];p.on("pageerror",lambda e:err.append(str(e)));p.add_init_script("window.__supportProof=true")
    p.goto(url+(f"&supportMesh={grid}" if grid else ""),wait_until="domcontentloaded")
    p.wait_for_function("window.__supportProofReceipt&&!window.__supportProofReceipt.pending||window.__NATIVE_ERROR",timeout=120000)
    assert not p.evaluate("window.__NATIVE_ERROR??null"),p.evaluate("window.__NATIVE_ERROR??null")
    data=p.evaluate("__supportProofReceipt");q0=p.evaluate("__nativeWorldProfile()");assert q0["sourceSeal"]["buildCommit"]=="f5daf47c1c133c5eefe2c5c9f4ae9963724976e5"
    raw=np.frombuffer(base64.b64decode(data.pop("raw")),np.uint8);w,h=data["viewport"];raw=raw.reshape(h,w,4)
    mode=q0["sourceCounters"]["privateResponsiveAtlas"]["activeMode"]
    if grid==0:baseline=(data,raw.copy());assert data["support"] is None
    else:
     assert baseline is not None;old,ref=baseline
     assert data["frameSHA"]==old["frameSHA"] and data["commandSHA"]==old["commandSHA"] and data["viewport"]==old["viewport"]
     diff=np.abs(raw.astype(np.int16)-ref.astype(np.int16));pix=diff.max(axis=2);sx,sy,ox,oy=data["projection"]
     union=np.zeros((h,w),bool)
     for l,t,r,bt in boxes:
      L=max(0,math.floor(ox+sx*(l/1.5-28))-2);R=min(w,math.ceil(ox+sx*(r/1.5-28))+2);T=max(0,math.floor(oy+sy*(t/1.5-53))-2);B=min(h,math.ceil(oy+sy*(bt/1.5-53))+2)
      if R>L and B>T:union[h-B:h-T,L:R]=True
     outside=int(np.count_nonzero(pix[~union]));row={"viewport":label,"grid":grid,"mode":mode,"actualBacking":[w,h],"exact":bool(np.array_equal(raw,ref)),"mean":float(diff.mean()),"p95":float(np.percentile(pix,95)),"peak":int(pix.max()),"outsideChangedPixels":outside,"fractionPixelsOver2":float(np.mean(pix>2)),"support":data["support"],"errors":err}
     if mode=="linear":
      ok=bool(data["support"] and data["support"]["grid"]==grid and data["support"]["plateSubmissions"]>0 and data["support"]["tileSubmissions"]>data["support"]["plateSubmissions"] and outside==0 and row["mean"]<=.08 and row["p95"]==0 and row["peak"]<=8 and row["fractionPixelsOver2"]<=.0005)
     else:ok=row["exact"] and data["support"] is None
     row["pass"]=ok and not err;report["rows"].append(row);save()
    c.close()
  b.close()
 assert len(report["rows"])==8 and any(r["mode"]=="linear" for r in report["rows"])
 report["passed"]=all(r["pass"] for r in report["rows"]);save();print("QUALITY",json.dumps(report));assert report["passed"]
finally:server.shutdown();server.server_close()
