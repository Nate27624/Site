"""Fail-closed additive /g2/ test route; no Git or deployment actions.
The old Pages archive is an equality witness, never an automatic fallback.
"""
import argparse, hashlib, html, io, json, re, stat, tarfile, tempfile, time, zipfile
from pathlib import Path, PurePosixPath
from urllib.parse import parse_qsl, quote, urlsplit
from urllib.request import Request, urlopen
from concurrent.futures import ThreadPoolExecutor

OLD_MAIN="40739c11b44677cbbf8b92ffb224b4705663994e"
OLD_RUN=52852525414
OLD_ARTIFACT=18283660047
OLD_SHA="b405950a09f65202dac2d8b3ba5ab8c5c015b600c3ca237a464ae7a7ea11975b"
OLD_MANIFEST="3ace11a314685caafd5a082afddc19d8c7e829dd0f20ed76f19a62c99530abe2"
OLD_COUNT=2017
ROOT="g2"
BASE="https://nate27624.github.io/Site/"
REPS=["index.html","build-info.json","try/index.html","test/index.html","next/index.html",
      "beta/index.html","gpu/index.html","gpu/try/index.html","preview/index.html",
      "preview/test/world.js","static/profile/index.html","p2/index.html","p2/test/world.js"]
HEX64=re.compile(r"[0-9a-f]{64}")
HEX40=re.compile(r"[0-9a-f]{40}")
def sha(data):return hashlib.sha256(data).hexdigest()
def json_bytes(obj):return (json.dumps(obj,indent=2)+"\n").encode("utf-8")
def require(ok,reason):
    if not ok:raise RuntimeError(reason)
def safe(n):
    p=PurePosixPath(n)
    require(bool(n) and p.as_posix()==n and not p.is_absolute() and all(x not in ("",".","..") for x in n.split("/")) and not any(x in n for x in ("\\",":","\n","\r","\x00")),f"Unsafe path: {n!r}")
    return p
def path_guard(files,dirs=()):
    # Include implied directory prefixes. Detect file/directory conflicts and
    # case-insensitive names even when different children use different casing.
    seen={};kind={}
    def insert(name,k):
        safe(name);fold=name.casefold()
        require(fold not in seen or seen[fold]==name,f"Case collision: {name} / {seen.get(fold)}")
        require(name not in kind or kind[name]==k,f"File/directory collision: {name}")
        seen[fold]=name;kind[name]=k
    for n in list(dirs)+list(files):
        p=safe(n)
        for parent in p.parents:
            if parent.as_posix()!=".":insert(parent.as_posix(),"dir")
    for n in dirs:insert(n,"dir")
    for n in files:insert(n,"file")
def checked_zip(z):
    names=z.namelist();require(len(names)==len(set(names)),"Duplicate ZIP name")
    files=[];dirs=[]
    for e in z.infolist():
        n=e.filename[:-1] if e.is_dir() else e.filename
        safe(n)
        mode=stat.S_IFMT(e.external_attr>>16)
        require(mode in (0,stat.S_IFDIR if e.is_dir() else stat.S_IFREG),f"Nonregular ZIP entry {n}")
        (dirs if e.is_dir() else files).append(n)
    path_guard(files,dirs)
    return set(files)
def old_archive(path):
    # The exact 2017 old bytes, including legacy /gpu/ and the p2 experiment.
    b=path.read_bytes();require(sha(b)==OLD_SHA,"Wrong prior Pages ZIP")
    result={};p2={};dirs=[];seen=set()
    with zipfile.ZipFile(io.BytesIO(b)) as z:
        require(checked_zip(z)=={"artifact.tar"},"Wrong prior Pages contents")
        with tarfile.open(fileobj=io.BytesIO(z.read("artifact.tar")),mode="r:") as t:
            for m in t:
                if m.name==".":
                    require(m.isdir() and "." not in seen,"Invalid duplicate/non-dir tar root");seen.add(".");continue
                n=m.name.removeprefix("./");safe(n)
                require(n not in seen,f"Duplicate old tar path {n}");seen.add(n)
                if m.isdir():dirs.append(n);continue
                require(m.isfile() and not m.issym() and not m.islnk(),f"Nonregular old tar member {n}")
                data=t.extractfile(m).read();require(len(data)==m.size,f"Truncated tar member {n}")
                result[n]=sha(data)
                if n.startswith("p2/"):p2[n]=data
    path_guard(result,dirs)
    require(len(result)==OLD_COUNT and len(p2)==85,"Old file count changed")
    require(set(REPS)<=set(result),"Missing protected representative")
    require(not any(n.split("/")[0].casefold()==ROOT for n in list(result)+dirs),"/g2 path already present")
    metadata={"mainHead":OLD_MAIN,"runId":OLD_RUN,"artifactId":OLD_ARTIFACT,"zipSha256":OLD_SHA,"files":dict(sorted(result.items()))}
    require(sha(json_bytes(metadata))==OLD_MANIFEST,"Wrong old manifest")
    return result,p2
def inventory(root):
    require(root.is_dir() and not root.is_symlink(),"Invalid generated root")
    files={};dirs=[]
    for p in root.rglob("*"):
        mode=p.lstat().st_mode;n=p.relative_to(root).as_posix();safe(n)
        require(not stat.S_ISLNK(mode),f"Linked path {n}")
        if stat.S_ISDIR(mode):dirs.append(n)
        elif stat.S_ISREG(mode):
            require(p.lstat().st_nlink==1,f"Hardlinked generated file {n}")
            files[n]=sha(p.read_bytes())
        else:raise RuntimeError(f"Nonregular generated path {n}")
    path_guard(files,dirs)
    return files
def equal(actual,expected,label):
    diff={"changed":[n for n in expected if n in actual and expected[n]!=actual[n]],
          "missing":sorted(expected.keys()-actual.keys()),"extra":sorted(actual.keys()-expected.keys())}
    require(not any(diff.values()),f"{label}: {json.dumps({k:v[:20] for k,v in diff.items()})}")
WRAPPER_SHA="ef466c1ef7af10b959b6b2762102994973baa0a72cc6f407de3cd294e16b5f28"
PINS={
    "artifactId": 18304697758,
    "stageRunId": 52904804036,
    "zipSha256": "a6ec7de229f4dcb7c7dadb0222ff16703ebb0d557ade233c45ed0da37b0d219f",
    "source": "660fa9df5f9caf9aaa4b75aa182f1e359dff9fcb",
    "manifestSha256": "40e3e6d50122e115960a6eb6fd75003aa514288f871c3c3a35b62f3bc1489c68",
    "provenanceSha256": "f776ebc1a49fa702594e09de094446c6fc89fac927733054e6212a17963a6a96",
    "stageFileCount": 24,
    "stageBytes": 5951263,
    "entryHtml": "test/pixi-native-density-stable.html",
    "entryHtmlSha256": "ee8d83435b09c6790014a3b0e474093b9027dfd41335e33504ea0f6f1286e0a5",
    "entryJs": "test/pixi-native-entry-density.js",
    "entryJSha256": "4a540fcee112aaf191e897f485324433bbef258833dc65420aeb91f929fc79d7",
    "rawBackend": "test/raw-native-kitchen-backend.mjs",
    "rawBackendSha256": "341afdd2ae0c3b1b147044f37d9258a5cb17087378edf8355734415d9aac4507",
    "previewBackend": "test/raw-native-kitchen-preview-backend.mjs",
    "previewBackendSha256": "5657a0b7265b67399e44129668aa7d380f640b77b68567b66b52f1764e1e3c85",
    "vendor": "test/pixi.vendor.mjs",
    "vendorSha256": "d0bc562e9339a24c361f39f62728b9ee822d175d9f38bb299ec9b701ef6c05b5",
    "strictGateAnchor": "lt=D&&ee.get(\"correctnessOnly\")===\"1\"",
    "target": "./test/pixi-native-density-stable.html?backend=raw&free=1&profile=1"
}
def validate_pins(p):
    require(p==PINS,"Unreviewed canonical stage pins")
    return p
def candidate_archive(path):
    p=validate_pins(PINS)
    b=path.read_bytes();require(sha(b)==p["zipSha256"],"Wrong candidate ZIP")
    data={}
    with zipfile.ZipFile(io.BytesIO(b)) as z:
        names=checked_zip(z)
        manifest=z.read("stage.sha256")
        require(sha(manifest)==p["manifestSha256"],"Wrong candidate manifest")
        prov=z.read("provenance.json");require(sha(prov)==p["provenanceSha256"],"Wrong canonical provenance bytes")
        q=json.loads(prov)
        require(q.get("source")==p["source"] and q.get("manifest")==p["manifestSha256"],"Wrong candidate provenance")
        require(q.get("variant")=="stable" and q.get("artifactInputs") is False and q.get("expectedSubsetByteEqual") is True and q.get("stagePaths")==24 and q.get("stageBytes")==p["stageBytes"],"Not exact checkout-only stable stage")
        require(q.get("releaseGatePass") is False and q.get("physicalDeviceVerified") is False and q.get("performanceMeasured") is False,"Unexpected qualification claim")
        records={}
        for line in manifest.decode("utf-8").splitlines():
            h,n=line.split("  ",1);path=safe(n)
            require(path.parts[0]=="stage" and len(path.parts)>1 and n not in records and HEX64.fullmatch(h),f"Invalid stage manifest row {n}")
            records[n]=h
        path_guard(records)
        require(len(records)==p["stageFileCount"] and names==set(records)|{"stage.sha256","provenance.json"},"Stage inventory mismatch")
        for n,h in records.items():
            d=z.read(n);require(sha(d)==h,f"Stage bytes changed {n}");data[ROOT+"/"+n.removeprefix("stage/")]=d
    # Guard exact original entry bytes; the loopback interaction-patched entry
    # is never supplied to publication. A new lifecycle source must be reviewed
    # and repinned, not substituted on the runner.
    require(sum(map(len,data.values()))==p["stageBytes"],"Canonical stage byte count changed")
    entry=data[ROOT+"/"+p["entryJs"]];raw=data[ROOT+"/"+p["rawBackend"]]
    require(sha(entry)==p["entryJSha256"] and sha(raw)==p["rawBackendSha256"],"Entry/backend mismatch")
    for pathkey,shakey in (("entryHtml","entryHtmlSha256"),("previewBackend","previewBackendSha256"),("vendor","vendorSha256")):
        require(sha(data[ROOT+"/"+p[pathkey]])==p[shakey],f"Canonical runtime bytes differ: {pathkey}")
    require(entry.count(p["strictGateAnchor"].encode())==1 and b"diagnosticInteraction" not in entry,"Nonfixture diagnostic gate or unexpected source")
    require(PurePosixPath(p["entryJs"]).name.encode() in data[ROOT+"/"+p["entryHtml"]],"HTML does not load reviewed entry")
    target=html.escape(p["target"],quote=True)
    wrapper=('<!doctype html>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width,initial-scale=1">\n<meta name="robots" content="noindex">\n<title>Personal Realm GPU kitchen test</title>\n<meta http-equiv="refresh" content="0;url='+target+'">\n<p>Experimental native GPU kitchen only, not the full world.</p>\n<a href="'+target+'">Open the kitchen test</a>\n').encode()
    # Stage metadata remains in deployment evidence; publish only 24 exact
    # stage paths and one new short alias. Never publish source archive metadata.
    n=ROOT+"/index.html";require(n not in data and sha(wrapper)==WRAPPER_SHA,"Wrapper collision/hash changed");data[n]=wrapper
    path_guard(data)
    require(len(data)==p["stageFileCount"]+1 and all(n.startswith(ROOT+"/") for n in data),"Wrong added count")
    return data
def combine(before,added):
    require(not (before.keys()&added.keys()),"Existing path overwritten")
    require(not any(n.split("/")[0].casefold()==ROOT for n in before),"Existing g2 namespace")
    result=before|added;path_guard(result)
    return result
def install_namespace(root,prefix,data):
    # Complete validation happens before any writes; new namespace atomically
    # installed as a directory. Never touch an existing namespace.
    dst=root/prefix
    require(not dst.exists() and not dst.is_symlink(),f"Namespace exists: {prefix}")
    with tempfile.TemporaryDirectory(dir=root.parent) as td:
        stage=Path(td)/prefix;stage.mkdir()
        for n,d in data.items():
            require(n.startswith(prefix+"/"),"Wrong namespace")
            f=stage/n.removeprefix(prefix+"/");f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(d)
        expected={n.removeprefix(prefix+"/"):sha(d) for n,d in data.items()}
        equal(inventory(stage),expected,"Staged new namespace differs")
        require(not dst.exists() and not dst.is_symlink(),"Namespace appeared during append")
        stage.rename(dst)
def restore_exact_p2(old,root):
    # Explicit reviewed alternative to the old expiring p2 source artifact; no
    # other old path is copied. All 1932 regenerated non-p2 files must match.
    before,p2=old_archive(old)
    non_p2={n:h for n,h in before.items() if not n.startswith("p2/")}
    require(len(non_p2)==1932,"Wrong legacy count")
    equal(inventory(root),non_p2,"Regenerated legacy differs; STOP")
    install_namespace(root,"p2",p2)
    equal(inventory(root),before,"Restored p2 differs; STOP")
def append(old,candidate,root,output,simulate=False):
    before,_=old_archive(old);p=validate_pins(PINS)
    data=candidate_archive(candidate);added={n:sha(d) for n,d in data.items()}
    expected=combine(before,added)
    if not simulate:
        equal(inventory(root),before,"Regenerated 2017 existing files differ; STOP")
        install_namespace(root,ROOT,data)
        equal(inventory(root),expected,"Final old + new inventory differs; STOP")
    report={"testOnly":True,"scope":"native GPU kitchen only","simulationOnly":simulate,"releaseGatePass":False,"physicalDeviceVerified":False,"strictVisualQualified":False,
            "previousArtifact":OLD_ARTIFACT,"previousInventorySHA256":OLD_MANIFEST,"pins":p,"oldCount":len(before),"addedCount":len(added),"totalCount":len(expected),
            "old":dict(sorted(before.items())),"added":dict(sorted(added.items()))}
    if output:output.parent.mkdir(parents=True,exist_ok=True);output.write_bytes(json_bytes(report))
    print("Verified old",len(before),"+ new",len(added),"=",len(expected),"paths; simulation:",simulate)
    return report
def smoke(root,output):
    # Nested route boot on exact stage bytes. Software HOLD is recorded as
    # publication route validation only, NOT a playable hardware or perf pass.
    from functools import partial
    from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
    from threading import Thread
    from playwright.sync_api import sync_playwright
    p=validate_pins(PINS)
    class Handler(SimpleHTTPRequestHandler):
        protocol_version="HTTP/1.1"
        extensions_map={**SimpleHTTPRequestHandler.extensions_map,".js":"text/javascript",".mjs":"text/javascript"}
        def log_message(self,*args):pass
        def translate_path(self,path):
            # No symlinks or alterations to the publication tree.
            if not path.startswith("/Site/"):return str(root/"__nonexistent_smoke_path__")
            return super().translate_path(path.removeprefix("/Site"))
    class Server(ThreadingHTTPServer):
        request_queue_size=128
        daemon_threads=True
    server=Server(("127.0.0.1",0),partial(Handler,directory=str(root.resolve())))
    Thread(target=server.serve_forever,daemon=True).start()
    r={"testOnly":True,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"routePass":False,"softwareHold":None}
    output.parent.mkdir(parents=True,exist_ok=True)
    errors=[];foreign=[];failed=[]
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=True)
            try:
                q=browser.new_page(viewport={"width":900,"height":760})
                origin=f"http://127.0.0.1:{server.server_port}"
                def route(x):
                    u=urlsplit(x.request.url)
                    if u.scheme in ("http","https") and u.netloc!=urlsplit(origin).netloc:
                        foreign.append(x.request.url);x.abort()
                    else:x.continue_()
                q.route("**/*",route)
                q.on("pageerror",lambda e:errors.append(str(e)))
                q.on("response",lambda x:failed.append({"status":x.status,"url":x.url}) if x.status>=400 and not x.url.endswith("favicon.ico") else None)
                q.on("requestfailed",lambda x:failed.append({"url":x.url,"failure":x.failure}))
                q.goto(origin+"/Site/"+ROOT+"/",wait_until="domcontentloaded")
                q.wait_for_url(origin+"/Site/"+ROOT+"/"+p["target"].removeprefix("./"),timeout=30000)
                require(urlsplit(q.url).query==urlsplit(p["target"]).query,"Unexpected route query")
                q.wait_for_function("!!window.__kitchenReady||!!window.__kitchenError",timeout=60000)
                state=q.evaluate("({ready:window.__kitchenReady??null,error:window.__kitchenError??null,fixture:!!window.__kitchenFixture,status:document.querySelector('#status')?.textContent})")
                r["state"]=state
                require(not state["fixture"] and not foreign and not failed,"Unexpected fixture/network failure")
                if state["ready"] and not state["error"]:
                    w=state["ready"]["witness"]
                    require(state["ready"]["seal"]=={"source":"c75cf3221d10c9365889d8c5d1638bd71c513ec4","stage":"bbb348f9ba1a1ebb9785d4503475fe9cee9d885e4b4f6d7e4a767ef9374fc98c"},"Unexpected canonical art seal")
                    require(w["backend"]=="raw-native" and w["physicalCandidate"] is True and not errors,"Unexpected ready witness")
                    require(q.locator("#free").inner_text()=="Guided replay" and q.evaluate("typeof window.__kitchenProfile===\x27function\x27"),"Free/profile mode did not initialize")
                    r["softwareHold"]=False
                else:
                    hold=re.compile(r"HOLD: (?:no live WebGL2 context|GPU identity unavailable|software or virtual renderer:|unrecognized GPU:)")
                    require(not state["ready"] and hold.search(str(state["error"])) and all(hold.search(e) for e in errors),"Unexpected renderer failure")
                    r["softwareHold"]=True
                q.screenshot(path=str(output.parent/"g2-smoke.png"))
                r["routePass"]=True
            finally:browser.close()
    finally:
        r["pageErrors"]=errors;r["failedResponses"]=failed;r["foreignRequests"]=foreign
        output.write_bytes(json_bytes(r));server.shutdown();server.server_close()
    print("Nested normal route validated; software HOLD:",r["softwareHold"],"no performance measured.")
def postverify(manifest):
    m=json.loads(manifest.read_text())
    require(m["simulationOnly"] is False and m["oldCount"]==2017 and m["addedCount"]==len(m["added"])==25 and m["totalCount"]==2042,"Invalid deployment report")
    p=validate_pins(m["pins"])
    old={"mainHead":OLD_MAIN,"runId":OLD_RUN,"artifactId":OLD_ARTIFACT,"zipSha256":OLD_SHA,"files":dict(sorted(m["old"].items()))}
    require(sha(json_bytes(old))==OLD_MANIFEST,"Old postverify inventory changed")
    rows={"stage/"+n.removeprefix(ROOT+"/"):h for n,h in m["added"].items() if n!=ROOT+"/index.html"}
    require(all(n.startswith(ROOT+"/") for n in m["added"]) and len(rows)==24,"Unexpected postverify new paths")
    lines="".join(rows[n]+"  "+n+"\n" for n in sorted(rows,key=lambda n:safe(n).parts)).encode()
    require(sha(lines)==p["manifestSha256"],"New postverify inventory changed")
    require(m["added"].get(ROOT+"/index.html")==WRAPPER_SHA,"Short alias hash changed")
    selected=set(REPS)|{n for n in m["old"] if n.startswith("p2/")}
    expected=m["added"]|{n:m["old"][n] for n in selected}
    expected[ROOT+"/"]=m["added"][ROOT+"/index.html"] # actual short URL response
    pending=dict(expected);last={};deadline=time.monotonic()+300
    def request(pair):
        n,h=pair;uri=BASE+quote(n,safe="/")+"?g2_verify="+p["entryJSha256"][:12]
        try:
            req=Request(uri,headers={"Accept-Encoding":"identity","Cache-Control":"no-cache","User-Agent":"Site-g2-byte-check"})
            with urlopen(req,timeout=12) as r:
                require(r.geturl()==uri and r.status==200,"Unexpected HTTP redirect/status")
                actual=sha(r.read())
            return n,actual==h,actual
        except Exception as e:return n,False,f"{type(e).__name__}: {e}"
    while pending and time.monotonic()<deadline:
        with ThreadPoolExecutor(max_workers=8) as pool:
            for n,ok,value in pool.map(request,list(pending.items())):
                last[n]=value
                if ok:del pending[n]
        if pending:time.sleep(5)
    report={"testOnly":True,"physicalDeviceVerified":False,"releaseGatePass":False,"httpByteChecks":len(expected),"httpPass":not pending,"unverified":{n:last.get(n) for n in pending}}
    (manifest.parent/"g2-postverify.json").write_bytes(json_bytes(report))
    require(not pending,f"HTTP mismatches: {list(pending)}")
    print("Verified exact public HTTP bytes:",len(expected),"not a hardware or release claim.")
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);s=p.add_subparsers(dest="mode",required=True)
    a=s.add_parser("restore-p2");a.add_argument("old",type=Path);a.add_argument("root",type=Path)
    a=s.add_parser("append");a.add_argument("old",type=Path);a.add_argument("candidate",type=Path);a.add_argument("root",type=Path);a.add_argument("output",type=Path)
    a=s.add_parser("simulate");a.add_argument("old",type=Path);a.add_argument("candidate",type=Path);
    a=s.add_parser("smoke");a.add_argument("root",type=Path);a.add_argument("output",type=Path)
    a=s.add_parser("postverify");a.add_argument("manifest",type=Path)
    a=p.parse_args()
    if a.mode=="restore-p2":restore_exact_p2(a.old,a.root)
    elif a.mode=="append":append(a.old,a.candidate,a.root,a.output)
    elif a.mode=="simulate":append(a.old,a.candidate,None,None,simulate=True)
    elif a.mode=="smoke":smoke(a.root,a.output)
    else:postverify(a.manifest)
