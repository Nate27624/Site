"""Read-only publication guard. No deploy, no source or remote write."""
import hashlib,json,pathlib,shutil,zipfile,urllib.request,urllib.error,time,os
from urllib.parse import quote
from concurrent.futures import ThreadPoolExecutor
P=pathlib.Path;digest=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
z=P("candidate.zip");assert digest(z)=="7f6935e2dd3b3e9e0f849902cb51f20a3da8a6200b1addeff202edc639be824b"
with zipfile.ZipFile(z) as f:
 names=f.namelist();assert len(names)==len(set(names)) and all(not P(n).is_absolute() and ".." not in P(n).parts and "\\" not in n for n in names)
 assert all((x.external_attr>>16)&0o170000!=0o120000 for x in f.infolist());f.extractall("_candidate")
src=P("_candidate");stage=src/"stage";prov=json.loads((src/"provenance.json").read_text());assert prov["sourceCommit"]=="cb32a668030b67c8d506b1e27d89f0acac59473d" and prov["sourceTree"]=="c9bae76c4427ff45a4cc9dad65eaf794335890d1" and prov["normalHardwareOnly"] and not prov["physicalDeviceVerified"]
manifest=src/"stage.sha256";assert digest(manifest)=="adc8d7eec552a271b006292e8ea9a6cf31d32e611ec4aa4cfbef99912fad3198"
new={r.split("  ",1)[1][6:]:r.split("  ",1)[0] for r in manifest.read_text().splitlines()};assert new=={x.relative_to(stage).as_posix():digest(x) for x in stage.rglob("*") if x.is_file()}
assert len(new)==127 and sum(x.stat().st_size for x in stage.rglob("*") if x.is_file())==16550935
assert new["test/native-packed-sky-regression-normal-entry.js"]=="e4ca2283d5700cf5ed1bd0430f34dda4a354c0ad8c98c8f427032905fe3d165d"
oldroot=P("frozen/public");oldmanifest=P("frozen/PUBLIC.sha256");assert digest(oldmanifest)=="356b4b5e4011a28e3dc7e9bda7945956b357b11d28d30f9bdc1667e2ccc55855"
old={r[73:]:r[:64] for r in oldmanifest.read_text().splitlines() if r[64:73]=="  public/"};assert len(old)==2344 and old=={x.relative_to(oldroot).as_posix():digest(x) for x in oldroot.rglob("*") if x.is_file()} and not any(n.startswith("g8/") for n in old)
combined=P("_dryrun");shutil.copytree(oldroot,combined);shutil.copytree(stage,combined/"g8");shutil.copyfile(combined/"g7/index.html",combined/"g8/index.html")
alias=combined/"g8/index.html";assert digest(alias)=="b7398b5a4628855a8a49132690010339962b6ebcbb1766aa91644391461eed2d"
actual={x.relative_to(combined).as_posix():digest(x) for x in combined.rglob("*") if x.is_file()};assert len(actual)==2472 and all(actual.get(n)==h for n,h in old.items()) and all(n.startswith("g8/") for n in set(actual)-set(old))
assert not any(x in actual for x in ["PUBLIC.sha256","g8/provenance.json","g8/stage.sha256"])
base="https://nate27624.github.io/Site/";nonce=os.environ["GITHUB_RUN_ID"]+"-"+os.environ["GITHUB_RUN_ATTEMPT"]
def uri(name):return base+quote(name,safe="/")+"?g8_preflight="+nonce
def req(name):return urllib.request.urlopen(urllib.request.Request(uri(name),headers={"Accept-Encoding":"identity","Cache-Control":"no-cache","User-Agent":"Site-g8-preservation-check"}),timeout=15)
for n in ("g8/","g8/index.html"):
 try:
  with req(n) as r:raise RuntimeError(f"Unexpected existing G8 path HTTP{r.status}")
 except urllib.error.HTTPError as e:
  if e.code!=404:raise
reps=["index.html","build-info.json","try/index.html","test/index.html","next/index.html","beta/index.html","gpu/index.html","gpu/try/index.html","preview/index.html","preview/test/world.js","static/profile/index.html","p2/index.html","g2/index.html","g5/index.html","g6/index.html","g7/index.html"]
assert all(n in old for n in reps)
expected={n:h for n,h in old.items() if n in reps or n.startswith(("g5/","g6/","g7/"))}
for alias,index in (("","index.html"),("test/","test/index.html"),("p2/","p2/index.html"),("g5/","g5/index.html"),("g6/","g6/index.html"),("g7/","g7/index.html")):expected[alias]=old[index]
def check(pair):
 n,h=pair
 try:
  with req(n) as r:
   if r.status!=200 or r.geturl()!=uri(n):return n,False,f"HTTP {r.status} URL {r.geturl()}"
   observed=hashlib.sha256(r.read()).hexdigest();return n,observed==h,observed
 except Exception as e:return n,False,f"{type(e).__name__}: {e}"
pending=dict(expected);last={};deadline=time.monotonic()+180
while pending and time.monotonic()<deadline:
 with ThreadPoolExecutor(max_workers=8) as pool:
  for n,ok,value in pool.map(check,list(pending.items())):
   last[n]=value
   if ok:del pending[n]
 if pending:time.sleep(4)
out=P("_evidence");out.mkdir();result={"scope":"read-only HTTP guard, no deployment","sourceCommit":prov["sourceCommit"],"oldLocal":len(old),"newLocal":128,"totalLocal":len(actual),"verifiedHTTP":len(expected)-len(pending),"expectedHTTP":len(expected),"missingNamespace":True,"pass":not pending,"unverified":{n:last.get(n) for n in pending}}
(out/"result.json").write_text(json.dumps(result,indent=2));print("PRE_PUBLIC",json.dumps(result));assert not pending
