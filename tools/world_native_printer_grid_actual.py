"""Private source-grid printer qualification on d29. No normal route selection."""
import functools,hashlib,http.server,json,pathlib,re,subprocess,threading,traceback
P=pathlib.Path
BASE="d29cb2bd1bccc08e48d3c46f6fbc9430a9327e0b"
MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
def need(v,m):
    if not v:raise AssertionError(m)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def git(repo,*args):return subprocess.check_output(["git",*args],cwd=repo,text=True).strip()
def inv(root):return {f.relative_to(root).as_posix():sha(f.read_bytes()) for f in sorted(root.rglob("*")) if f.is_file()}
def stage(repo,out):
    need(git(repo,"rev-parse","HEAD^")=="18d4f35c42679517f86c1d455c8f57949f631661","Exact forward-only stricter witness")
    paths={"src/rooms/workshop/workshop-printer-view.js","labs/world/native-printer-grid-budget.js","labs/world/native-printer-grid-source.js","labs/world/native-printer-grid-actual.js","tests/native-printer-grid-budget-source.mjs","tools/world_native_printer_grid_actual.py",".github/workflows/native-printer-grid-actual.yml"}
    need(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())==paths,"Private printer source-only changes")
    raw=(repo/"labs/world/art/frozen-c75/full-world-manifest.json").read_bytes();need(sha(raw)==MANIFEST,"Exact manifest");m=json.loads(raw);need(len(m["files"])==83,"Canonical art paths")
    out.mkdir()
    for r in m["files"]:
      b=(repo/r["source"]).read_bytes();need(sha(b)==r["sha256"] and len(b)==r["bytes"] and blob(b)==r["gitBlob"],"Canonical art "+r["destination"])
      f=out/r["destination"];f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
    (out/"frozen-art-manifest.json").write_bytes(raw)
    # Exact original literal from unchanged d29 source, never reconstructed.
    q=out/"original";q.mkdir()
    for name in ("workshop-printer-view.js","printer.js"):
      b=subprocess.check_output(["git","show",BASE+":src/rooms/workshop/"+name],cwd=repo);(q/name).write_bytes(b)
    layout_src=(repo/"labs/world/gpu-dense-immutable-atlas.js").read_text();layout=json.loads(layout_src.split("const layout=",1)[1].split(";\nexport function",1)[0]);sizes={r[0]:[r[3]-4,r[4]-4] for p in layout for r in p[2]};sizes.update(branches=[499,339],deskMonitors=[771,287]);need(len(sizes)==55,"Exact atlas sizes")
    sizes_raw=json.dumps(sizes,sort_keys=True).encode();(out/"printer-atlas-sizes.json").write_bytes(sizes_raw)
    esbuild=repo/"node_modules/.bin/esbuild";need(subprocess.check_output([str(esbuild),"--version"],cwd=repo,text=True).strip()=="0.28.2","Pinned esbuild")
    script=repo/"labs/world/native-printer-grid-actual.js";target=out/"test/printer-grid.js";meta=out.parent/"printer-grid-meta.json"
    subprocess.run([str(esbuild),str(script),"--bundle","--format=esm","--platform=browser","--target=es2022",f"--metafile={meta}",f"--outfile={target}"],cwd=repo,check=True)
    for path in json.loads(meta.read_bytes())["inputs"]:
      f=repo/path;need(f.is_file() and not f.is_symlink() and blob(f.read_bytes())==git(repo,"rev-parse","HEAD:"+path),"Exact source graph "+path)
    (out/"test/printer-grid.html").write_text(f'<!doctype html><meta charset=utf-8><meta name=atlas-sha content="{sha(sizes_raw)}"><canvas></canvas><script type=module src="./printer-grid.js"></script>')
    (out.parent/"provenance.json").write_text(json.dumps({"source":git(repo,"rev-parse","HEAD"),"tree":git(repo,"rev-parse","HEAD^{tree}"),"files":inv(out),"physicalVerified":False,"normalRoute":False},indent=2))
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a):pass
def actual(root,out):
    from playwright.sync_api import sync_playwright
    p=json.loads((root/"provenance.json").read_text());need(inv(root/"stage")==p["files"],"Exact source stage")
    out.mkdir();result={"provenance":{k:v for k,v in p.items() if k!="files"},"models":[],"passed":False}
    def save():(out/"report.json").write_text(json.dumps(result,indent=2))
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root/"stage")));threading.Thread(target=server.serve_forever,daemon=True).start();origin=f"http://127.0.0.1:{server.server_port}"
    try:
      with sync_playwright() as pw:
        browser=pw.chromium.launch(headless=True,args=["--use-angle=swiftshader","--enable-unsafe-swiftshader"])
        for i in range(6):
          pg=browser.new_page(viewport={"width":960,"height":640});pg.goto(origin+"/test/printer-grid.html");pg.wait_for_function("!!window.__PRINTER_GRID_ACTUAL")
          try:
            q=pg.evaluate("i=>window.__PRINTER_GRID_ACTUAL(i)",i);result["models"].append(q);save();print(json.dumps({"model":q["model"],"gridPassed":q["sourceGridPassed"],"gridRows":len(q["records"]),"gridChangedMax":max(x["diff"]["changed"] for x in q["records"]),"projected":q["projectionRecords"],"storage":q["storage"]}),flush=True)
          except Exception:
            result["models"].append({"index":i,"error":traceback.format_exc()});save();print(result["models"][-1]["error"],flush=True)
          finally:pg.close()
        pg=browser.new_page(viewport={"width":1440,"height":900});pg.goto(origin+"/test/printer-grid.html");pg.wait_for_function("!!window.__PRINTER_GRID_ROUTE")
        target=pg.evaluate("window.__PRINTER_GRID_ROUTE()")
        snap=lambda:pg.evaluate("window.__PRINTER_GRID_ROUTE_SNAPSHOT()")
        pg.evaluate("p=>document.querySelector('canvas').dispatchEvent(new PointerEvent('pointerdown',{clientX:p[0],clientY:p[1],button:0,isPrimary:true,bubbles:true}))",target)
        need(snap()["downs"]==0 and snap()["hidden"],"Synthetic pointer rejected")
        pg.mouse.move(*target);pg.mouse.down();opened=snap();need(opened["downs"]==1 and not opened["hidden"] and "Robot" in opened["value"],"Actual original pointerdown status before click")
        pg.mouse.up();need(snap()["downs"]==1 and not snap()["hidden"],"Click must not toggle again")
        pg.mouse.down();pg.mouse.up();need(snap()["downs"]==2 and snap()["hidden"],"Second pointerdown closes")
        pg.locator("#printer-grid-control").focus();pg.keyboard.press("Enter");key=snap();need(key["keys"]==1 and not key["hidden"],"Actual trusted Enter")
        pg.keyboard.press("Escape");need(snap()["hidden"],"Escape closes")
        pg.keyboard.press("Space");need(snap()["keys"]==2 and not snap()["hidden"],"Actual trusted Space")
        pg.keyboard.press("Escape");final=snap();need(final["reads"]==1 and final["writes"]==1,"Original status does not restart job")
        result["route"]={"target":target,"opened":opened,"key":key,"final":final,"actualNormalIngress":False};save()
        pg.close();browser.close()
      result["passed"]=len(result["models"])==6 and all(x.get("sourceGridPassed") and x.get("projectionPassed") for x in result["models"]);save();need(result["passed"],"Strict exact fixed-source grid and contextual projection gate")
    except Exception:
      result["error"]=traceback.format_exc();save();raise
    finally:server.shutdown()
if __name__=="__main__":
    import sys
    if sys.argv[1]=="stage":stage(P.cwd(),P(sys.argv[2]).resolve()/"stage")
    else:actual(P(sys.argv[2]).resolve(),P(sys.argv[3]).resolve())
