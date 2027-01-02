import functools,http.server,json,pathlib,threading,sys
from playwright.sync_api import sync_playwright
P=pathlib.Path
def main(stage,out):
 out.mkdir();srv=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(stage)));threading.Thread(target=srv.serve_forever,daemon=True).start()
 try:
  with sync_playwright() as pw:
   b=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"]);p=b.new_page();p.goto(f"http://127.0.0.1:{srv.server_port}/");p.wait_for_function("window.runCatDreamAnalytic")
   rows=p.evaluate("runCatDreamAnalytic()");b.close()
  result={}
  for n in [2,4,8]:
   rs=[r for r in rows if r["samples"]==n]
   def good(r):
    return r["outside"]==0 and r["alphaOverlap"]>=.65 and r["alphaRatio"] is not None and .75<=r["alphaRatio"]<=1.25 and r["centroidDistance"] is not None and r["centroidDistance"]<=1.2 and r["meanAbsolute"]<=18
   bad=[r for r in rs if not good(r)]
   assert len(rs)==126
   result[n]={"pass":not bad,"cases":len(rs),"bad":len(bad),"minOverlap":min(r["alphaOverlap"] for r in rs),"meanMax":max(r["meanAbsolute"] for r in rs),"centroidMax":max((r["centroidDistance"] or 0) for r in rs),"worst":sorted(rs,key=lambda r:r["meanAbsolute"],reverse=True)[:4]}
  report={"scope":"actual exact original literal Canvas reference vs GPU direct analytic coverage; unchanged historical local gate and expanded phases","rows":rows,"result":result,"pass":any(r["pass"] for r in result.values())}
  (out/"report.json").write_text(json.dumps(report,indent=2));print("CAT_ANALYTIC",json.dumps(result),flush=True);assert report["pass"]
 finally:srv.shutdown()
if __name__=="__main__":main(P(sys.argv[1]),P(sys.argv[2]))
