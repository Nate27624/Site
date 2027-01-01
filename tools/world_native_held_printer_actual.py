"""One private actual printer effect / GPU projected transfer comparator.
No normal runtime, production entry, combined budget, hardware or route claim.
"""
import base64, hashlib, http.server, functools, json, pathlib, shutil, subprocess, threading, traceback
from playwright.sync_api import sync_playwright
P=pathlib.Path
BASE="a6a559ba00211eeb4d7f70469a1c4774c5640e63"
ORIGINAL="b83d149948a6a8bf8e3c676172063eb4d95ff070"
MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ENTRY="labs/world/native-held-printer-actual.js"
SELF="tools/world_native_held_printer_actual.py"
WORKFLOW=".github/workflows/native-held-printer-actual.yml"
def need(v,m):
    if not v: raise AssertionError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def git(*a):return subprocess.check_output(["git",*a])
def stage(repo,root):
    need(git("rev-parse","HEAD^").decode().strip()==BASE,"Wrong exact source parent")
    need(set(git("diff","--name-only","HEAD^","HEAD").decode().splitlines())=={ENTRY,SELF,WORKFLOW},"Unexpected fixture mutations")
    root.mkdir()
    raw=(repo/"labs/world/art/frozen-c75/full-world-manifest.json").read_bytes()
    need(sha(raw)==MANIFEST,"Manifest identity")
    (root/"frozen-art-manifest.json").write_bytes(raw)
    rows={r["destination"]:r for r in json.loads(raw)["files"]}
    keys=["test/world.json","test/printer-hit.bin","test/base-0.webp","test/base-consolidated-0.webp","test/pond-0.webp","test/pond-1.webp","test/house-consolidated-1.webp","test/house-3.webp","test/sofa-0.webp","test/table-consolidated-2.webp"]
    for key in keys:
        row=rows[key];data=(repo/row["source"]).read_bytes()
        need(len(data)==row["bytes"] and sha(data)==row["sha256"] and blob(data)==row["gitBlob"],"Pinned art mismatch "+key)
        dest=root/key;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(data)
    (root/"original").mkdir()
    for name,expected in [("workshop-printer-view.js","88b3a8830ef99364701cd46ddd0fedda94ba9c60"),("printer.js","b6353830ffd2ffa20af6066c43deb2e581f8107a")]:
        data=git("show",ORIGINAL+":src/rooms/workshop/"+name)
        need(blob(data)==expected,"Original literal source mismatch")
        (root/"original"/name).write_bytes(data)
    tool=repo/"node_modules/.bin/esbuild";need(subprocess.check_output([str(tool),"--version"]).strip()==b"0.28.2","Pinned esbuild")
    meta=root.parent/"printer-esbuild-meta.json"
    subprocess.run([str(tool),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022",f"--metafile={meta}",f"--outfile={root/'test/printer.js'}"],check=True)
    graph=sorted(json.loads(meta.read_bytes())["inputs"])
    for path in graph:
        file=repo/path;need(not file.is_symlink() and blob(file.read_bytes())==git("rev-parse","HEAD:"+path).decode().strip(),"Unpinned graph input "+path)
        if path!=ENTRY:need(blob(file.read_bytes())==git("rev-parse",BASE+":"+path).decode().strip(),"Nonfixture source drift "+path)
    (root/"test/printer.html").write_text('<!doctype html><meta charset="utf-8"><title>Private printer actual diagnostic</title><canvas></canvas><script type="module" src="./printer.js"></script>')
    inventory={f.relative_to(root).as_posix():sha(f.read_bytes()) for f in sorted(root.rglob("*")) if f.is_file()}
    return {"commit":git("rev-parse","HEAD").decode().strip(),"tree":git("rev-parse","HEAD^{tree}").decode().strip(),"parent":BASE,"original":ORIGINAL,"paths":inventory,"sourceGraph":graph}
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def independent(a,b,support=None):
    need(len(a)==len(b) and len(a)%4==0,"Local independent buffer length")
    result={"rgb":0,"alpha":0,"gt1":0,"gt5":0,"changed":0,"outside":0}
    for i in range(0,len(a),4):
        rgb=max(abs(a[i+j]-b[i+j]) for j in range(3));ad=abs(a[i+3]-b[i+3]);d=max(rgb,ad)
        result["rgb"]=max(result["rgb"],rgb);result["alpha"]=max(result["alpha"],ad)
        result["gt1"]+=d>1;result["gt5"]+=d>5;result["changed"]+=d>0
        if support is not None and not support[i+3]:result["outside"]=max(result["outside"],d)
    return result
def run(root,out,provenance):
    out.mkdir();report={"provenance":provenance,"passed":False,"models":[],"physicalVerified":False,"actualRuntimeWriter":False,"actualRoute":False}
    def save():(out/"report.json").write_text(json.dumps(report,indent=2))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}";save()
    all_pass=True
    try:
        with sync_playwright() as pw:
            browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-default-apps"])
            for index in range(6):
                ctx=browser.new_context(viewport={"width":1280,"height":720},device_scale_factor=1)
                page=ctx.new_page();errors=[];foreign=[]
                page.on("pageerror",lambda e:errors.append(str(e)))
                page.on("request",lambda r:foreign.append(r.url) if not r.url.startswith(origin+"/") and not r.url.startswith("blob:") else None)
                page.goto(origin+"/test/printer.html",wait_until="domcontentloaded");page.wait_for_function("typeof window.__PRINTER_ACTUAL==='function'",timeout=25000)
                data=page.evaluate("(index)=>window.__PRINTER_ACTUAL(index)",index)
                need(not errors and not foreign,"Unexpected browser error/request")
                for row in data["records"]:
                    cuts={k:base64.b64decode(v,validate=True) for k,v in row.pop("cut").items()}
                    rect=row["rect"];need(all(len(c)==rect[2]*rect[3]*4 for c in cuts.values()),"Exact cut bytes")
                    name=f"{index}-{row['phase']}"
                    for k,v in cuts.items():(out/f"{name}-{k}.rgba").write_bytes(v)
                    checks={"local":independent(cuts["source"],cuts["actual"]),"raw":independent(cuts["reference"],cuts["actual"],cuts["reference"]),"context":independent(cuts["contextReference"],cuts["contextActual"],cuts["reference"])}
                    for kind,metrics in checks.items():
                        for k,v in metrics.items():
                            if k=="outside" and kind=="local":continue
                            # Outside full projected rectangle may add pixels (never subtract).
                            if kind=="local":need(v==row[kind][k],f"Independent local mismatch {k}")
                            else:
                                need(v<=row[kind][k],f"Full-frame metric understated {kind}/{k}")
                                if row[kind]["outside"]==0:need(v==row[kind][k],f"Independent metric mismatch {kind}/{k}")
                    row["independent"]=checks;row["rawSha256"]={k:sha(v) for k,v in cuts.items()}
                    checked=checks["local"]["changed"]==0 and checks["raw"]["rgb"]<=1 and checks["raw"]["alpha"]==0 and checks["raw"]["outside"]==0 and checks["context"]["rgb"]<=1 and checks["context"]["alpha"]==0 and checks["context"]["outside"]==0
                    if not row["passed"] or not checked:all_pass=False
                report["models"].append(data);save();print(json.dumps({"model":data["name"],"passed":data["passed"],"phases":[{"phase":r["phase"],"raw":r["raw"],"local":r["local"],"context":r["context"],"uploads":r["uploads"]} for r in data["records"]]}),flush=True);ctx.close()
            browser.close()
        report["passed"]=all_pass and len(report["models"])==6;save()
        need(report["passed"],"Strict actual printer raster comparison RED; preserve evidence, no normal integration")
    except Exception:
        report["error"]=traceback.format_exc();save();raise
    finally:server.shutdown()
if __name__=="__main__":
    import sys
    root=P(sys.argv[1]).resolve();out=P(sys.argv[2]).resolve()
    provenance=stage(P.cwd(),root);run(root,out,provenance)
