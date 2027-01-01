"""Same production monitor local source arms only; no GPU or world runtime."""
import argparse,base64,json,threading,tempfile,time,traceback
from pathlib import Path
import world_native_pointer_ten_helper as b
def main(stage,out):
 out.mkdir(parents=True,exist_ok=True)
 report={"sourceOnly":True,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseQualified":False,"pageErrors":[],"foreignRequests":[],"network":[],"errors":[],"samples":[]}
 server=b.Server(("127.0.0.1",0),lambda *a,**k:b.Quiet(*a,directory=str(stage),**k));threading.Thread(target=server.serve_forever,daemon=True).start()
 def save():(out/"report.json").write_text(json.dumps(report,indent=2),encoding="utf8")
 origin=f"http://127.0.0.1:{server.server_port}"
 try:
  with tempfile.TemporaryDirectory() as td,b.NativeChrome(td,origin,report) as browser:
   page=browser.context.new_page();page.goto(origin+"/Site/test/monitor-raster-source-oracle.html")
   end=time.monotonic()+30
   while time.monotonic()<end and not page.evaluate("window.__MONITOR_SOURCE_READY||window.__MONITOR_SOURCE_ERROR"):time.sleep(.05)
   b.require(page.evaluate("!!window.__MONITOR_SOURCE_READY"),page.evaluate("window.__MONITOR_SOURCE_ERROR"))
   for i in range(3):
    sample=page.evaluate(f"__monitorSourceOracle.sample({i})")
    for k,value in sample.pop("rasters").items():
     raw=base64.b64decode(value,validate=True);b.require(len(raw)==514*191*4,"Exact source raster dimensions");(out/f"{i}-{k}.rgba").write_bytes(raw)
    report["samples"].append(sample);save()
   page.evaluate("__monitorSourceOracle.dispose()");browser.send("bridge.drain")
   b.require(not report["pageErrors"] and not report["foreignRequests"] and not report["errors"],"Unexpected browser error")
   report["completed"]=True
 except Exception as e:report["errors"].append(repr(e));(out/"exception.txt").write_text(traceback.format_exc(),encoding="utf8")
 finally:server.shutdown();server.server_close();save()
 print(json.dumps({"samples":report["samples"],"errors":report["errors"],"completed":report.get("completed",False)}))
 return 0 if report.get("completed") else 1
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("stage",type=Path);p.add_argument("out",type=Path);a=p.parse_args();raise SystemExit(main(a.stage.resolve(),a.out.resolve()))
