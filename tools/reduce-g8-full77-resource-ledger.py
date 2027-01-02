import hashlib,zipfile,json,pathlib,collections
P=pathlib.Path
pins={"WinRecovery":(18453117415,"f49bf1fe73017d04e29535d9797624b285efb6efec8ffe21acc42e2e7cd6d098"),"LinuxRecovery":(18452792623,"2dd1fd7798faf022cd0ab67b18d6e4a41ad229a15a14c1d0e6c5cd8812a458f9"),"WinNative":(18452754807,"f1577c014f3deba0f5ac7e0e70152ec6490a6eb14b183b79b26c69d809b5793a")}
def read(z,n):
 a=[x for x in z.namelist() if pathlib.Path(x).name==n];assert len(a)==1,(a,n);return json.loads(z.read(a[0]))
def short(r):
 return {"kind":r["kind"],"bytes":r["bytes"],"owner":r["owner"].split(" | ")[0:2],"parts":[{k:v for k,v in p.items() if k in ["w","h","format","bytes","target"]} for p in r["parts"]]}
def mips(profile):
 s=profile["sourceCounters"];return 4*(sum(v.get("mipPixels",0) for v in s["sakuraRaster"].values())+sum(v.get("mipPixels",0) for v in s["westIsleRaster"].values()))
def sumkeys(rows):return {k:sum(x.get(k,0) for x in rows) for k in sorted(set().union(*(x.keys() for x in rows)))}
for label,(i,h) in pins.items():
 p=P(label+".zip");assert hashlib.sha256(p.read_bytes()).hexdigest()==h
 with zipfile.ZipFile(p) as z:
  if label.endswith("Recovery"):
   for n in ["initial.json","lost.json","recovered.json"]:
    v=read(z,n);q=v.get("ledger",v);m=mips(v["profile"]) if "profile" in v else 0
    print(label,n,"TOTAL",json.dumps(q["totals"]),"mips extra",m,"bitmapCreated/closed",q["bitmapCreated"],q["bitmapClosed"],"peak",q["peakBytes"])
    if n=="initial.json":
     print(label,"TOP20",json.dumps([short(r) for r in q["items"][:20]]))
     print(label,"BITMAPS",json.dumps([short(r) for r in q["items"] if r["kind"]=="bitmap"]))
     print(label,"CANVAS",json.dumps(q["canvases"][:15]))
     print(label,"REGISTRY",json.dumps(v["profile"]["sourceCounters"]["assetRegistry"]))
  else:
   q=read(z,"report.json");assert q["pass"];print(label,"LOADED nominal",json.dumps(sumkeys([v["profile"]["memory"]["totals"] for v in q["loaded"]])));print(label,"RETURNED nominal",json.dumps(sumkeys([v["profile"]["memory"]["totals"] for v in q["visits"]])))
   # Last parked receipt per tab; distinct receipts are observed during native switch, not a simultaneous heap sample.
   park={r["ordinal"]:r["memory"] for r in q["parkMemory"]};assert len(park)==10
   print(label,"PARKED nominal",json.dumps(sumkeys([v["totals"] for v in park.values()])))
   print(label,"TAB0 visible",json.dumps(q["loaded"][0]["profile"]["memory"]))
   print(label,"TAB0 parked",json.dumps(park[0]))
   print(label,"WARM",json.dumps([{"ordinal":v["ordinal"],"return":v["profile"]["cohort"].get("lastReturn")} for v in q["visits"]]))
