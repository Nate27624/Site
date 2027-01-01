"""One isolated actual WebGL2 offline-atlas/source-grid rack fidelity diagnostic."""
from pathlib import Path
from functools import partial
from http.server import ThreadingHTTPServer,SimpleHTTPRequestHandler
import argparse,base64,hashlib,json,shutil,subprocess,threading,struct
from PIL import Image,ImageChops
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parent.parent
SOURCE="48e9a43a7ad93e81c2fdb8e096f3d6e7310bb752"
TREE="e44956048d8399b7017ccfdedab262c3e408bf92"
sha=lambda b:hashlib.sha256(b).hexdigest()
blob=lambda b:hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
git=lambda *a:subprocess.check_output(["git",*a],cwd=ROOT,text=True).strip()
def build(stage):
    assert git("rev-parse","HEAD^")==SOURCE and git("rev-parse",SOURCE+"^{tree}")==TREE
    assert git("diff","--name-only",SOURCE,"HEAD").splitlines() and set(git("diff","--name-only",SOURCE,"HEAD").splitlines())=={
        ".github/workflows/native-server-rack-source-grid-actual.yml","tools/native-server-rack-radial-actual.js","tools/world_native_server_rack_radial_actual.py","tools/native-server-rack-source-grid-gpu.js"}
    stage.mkdir()
    source=ROOT/"labs/world/art/optional-server-rack"
    pins={"world.json":"47f0def69892a18a932815cbc95a3f87143fb358b96663e7fad74ce8a80bb879",
          "manifest.json":"07e17f24a3dcfbe1772f59fbb937f0e6079c1adc51731506a24edd0ced50f5b5",
          "table-consolidated-2.webp":"2249e092ca03b3de40c211508702c6f277846f5b69393fd2e7d59d6d130fa46c"}
    for name,h in pins.items():
        b=(source/name).read_bytes();assert sha(b)==h; (stage/name).write_bytes(b)
    workshop=(ROOT/"src/rooms/workshop/workshop.js").read_bytes()
    radial=(ROOT/"src/engine/render/radial-light.js").read_bytes()
    assert blob(workshop)=="8129c5ca7bff6a0fc8750844b2cd2205aa58efff"
    assert blob(radial)=="208198b090880126eabc3a7875cc0265cf3a9c33"
    sourcefile=ROOT/"labs/world/native-server-rack-source.js"
    assert blob(sourcefile.read_bytes())=="d0e69fb159e8688f495b7ef15e3bc1101810d2d6"
    assert blob((ROOT/"labs/world/gpu-native-shapes.js").read_bytes())=="f3b3ef39897cdf01283d4e9798cbe657a5e32390"
    assert blob((ROOT/"labs/world/gpu-library-provider.js").read_bytes())=="beb3f3c72126a3bedb3f5137ca593ee1a8089604"
    rack=workshop.decode().split("labPart('server-rack','Workshop • twin servers'")[1].split("labPart('lab-shelf'")[0]
    literal=rack.split("},effect:(t,a)=>{")[1].split("}},c=>{")[0]
    assert "halo(x,y,3.2,'#68e7df'" in literal
    (stage/"literal.json").write_text(json.dumps({"workshopBlob":blob(workshop),"radialBlob":blob(radial),"bodySHA256":sha(literal.encode()),"body":literal},indent=2)+"\n")
    (stage/"index.html").write_text('<!doctype html><meta charset="utf-8"><title>Isolated native rack radial correctness only</title><script defer src="rack.js"></script>\n')
    esbuild=ROOT/"node_modules/.bin/esbuild";assert subprocess.check_output([str(esbuild),"--version"],text=True).strip()=="0.28.2"
    subprocess.run([str(esbuild),"tools/native-server-rack-radial-actual.js","--bundle","--format=iife","--platform=browser","--target=es2022",f"--outfile={stage/'rack.js'}"],cwd=ROOT,check=True)
    return {"sourceParent":SOURCE,"sourceTree":TREE,"fixtureCommit":git("rev-parse","HEAD"),"fixtureTree":git("rev-parse","HEAD^{tree}"),"literalSHA256":sha(literal.encode()),"stageFiles":{p.name:{"sha256":sha(p.read_bytes()),"bytes":p.stat().st_size} for p in stage.iterdir() if p.is_file()}}
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):pass
def run(stage,out):
    out.mkdir();meta=build(stage);report={"scope":"isolated actual software correctness only","stage":meta,"physicalDeviceVerified":False,"releaseGatePass":False,"fullWorld":False,"inputQualified":False,"actualCadenceQualified":False,"strictPass":False}
    def save(): (out/"report.json").write_text(json.dumps(report,indent=2,sort_keys=True)+"\n")
    save()
    server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=str(stage)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    errors=[];console=[]
    try:
        with sync_playwright() as p:
            browser=p.chromium.launch(headless=True,args=["--use-gl=angle","--use-angle=swiftshader","--enable-unsafe-swiftshader","--disable-gpu-sandbox"])
            report["browser"]=browser.version
            # Bake only on a separate page/context; runtime loads the sealed
            # immutable response texture from disk, not Canvas in frame path.
            bake=browser.new_page(viewport={"width":1920,"height":1080},device_scale_factor=1)
            bake.on("pageerror",lambda e:errors.append(str(e)))
            bake.goto(f"http://127.0.0.1:{server.server_port}/index.html")
            bake.wait_for_function("typeof window.bakeRackDiagnostic === 'function'",timeout=30000)
            baked=bake.evaluate("()=>window.bakeRackDiagnostic()")
            bake.context.close()
            am=baked["metadata"];raw=base64.b64decode(baked["rgba"],validate=True)
            assert 0<len(raw)<=2*1024*1024 and len(raw)==am["bytes"] and sha(raw)==am["sha256"]
            assert am["levels"]==2048 and am["sourceSize"]==[98,126] and len(am["defs"])==12 and am["runBytes"]+am["paletteBytes"]+am["indexBytes"]==len(raw)
            # Independent fixed-grid compressed run inventory validation.
            runs=struct.unpack("<"+"I"*(am["runBytes"]//4),raw[:am["runBytes"]])
            pal=raw[am["runBytes"]:am["runBytes"]+am["paletteBytes"]]
            inds=struct.unpack("<"+"I"*(am["indexBytes"]//4),raw[-am["indexBytes"]:])
            assert len(inds)==12*64*2
            consumed=0;max_runs=0
            for i in range(0,len(inds),2):
                off,n=inds[i:i+2];assert off==consumed and 1<=n<=2049
                prev=-1;prev_color=-1
                for v in runs[off:off+n]:
                    start,idx=v>>16,v&65535
                    assert prev<start<=2048 and idx<am["paletteCount"] and idx!=prev_color
                    prev,prev_color=start,idx
                assert runs[off]>>16==0
                consumed+=n;max_runs=max(max_runs,n)
            assert consumed==am["runCount"] and max_runs==am["maxRuns"]
            assert all(max(pal[i:i+3])<=pal[i+3] for i in range(0,am["paletteCount"]*4,4))
            for name,b in (("rack-response.bin",raw),("rack-response.json",(json.dumps(am,sort_keys=True,separators=(",",":"))+"\n").encode())):
                (stage/name).write_bytes(b);(out/name).write_bytes(b)
                meta["stageFiles"][name]={"sha256":sha(b),"bytes":len(b)}
            report["offlineAtlasBake"]={"bytes":len(raw),"sha256":sha(raw),"runCount":am["runCount"],"paletteCount":am["paletteCount"],"maxRuns":am["maxRuns"],"levels":am["levels"],"cropVerification":am["cropVerification"]};save()
            page=browser.new_page(viewport={"width":1920,"height":1080},device_scale_factor=1)
            page.on("pageerror",lambda e:errors.append(str(e)))
            page.on("console",lambda m:console.append({"type":m.type,"text":m.text[:500]}) if len(console)<40 else None)
            page.goto(f"http://127.0.0.1:{server.server_port}/index.html")
            page.wait_for_function("typeof window.runRackDiagnostic === 'function'",timeout=30000)
            result=page.evaluate("()=>window.runRackDiagnostic()")
            report.update(result["report"]);report["stage"]=meta
            report["pageErrors"]=errors;report["console"]=console
            assert len(report["samples"])==len(result["artifacts"])==18
            files={name:{"sha256":sha((out/name).read_bytes()),"bytes":(out/name).stat().st_size} for name in ("rack-response.bin","rack-response.json")}
            def put(path,b):
                path.write_bytes(b);files[str(path.relative_to(out))]={"sha256":sha(b),"bytes":len(b)}
            for sample in report["samples"]:
                id=sample["id"];assert id in result["artifacts"] and id.replace("-","").isalnum()
                row=result["artifacts"][id];w,h=row["width"],row["height"];assert 0<w<=256 and 0<h<=256
                folder=out/id;folder.mkdir()
                imgs={}
                for key in ("refRaw","gpuRaw","refRawStraight","gpuRawStraight","refContext","gpuContext","background","mask","sourceLocal","sourcePremul","sourceGpu","sourceMask"):
                    data=base64.b64decode(row[key],validate=True)
                    mode="L" if key in ("mask","sourceMask") else "RGBA";dims=(98,126) if key in ("sourceLocal","sourcePremul","sourceGpu","sourceMask") else (w,h)
                    assert len(data)==dims[0]*dims[1]*(1 if mode=="L" else 4)
                    put(folder/(key+(".mask" if mode=="L" else ".rgba")),data)
                    im=Image.frombytes(mode,dims,data);imgs[key]=im
                    im.save(folder/(key+".png"));b=(folder/(key+".png")).read_bytes();files[str((folder/(key+".png")).relative_to(out))]={"sha256":sha(b),"bytes":len(b)}
                for tag,a,b in [("opaqueContextDiff",imgs["refContext"],imgs["gpuContext"]),("rawPremulDiff",imgs["refRaw"],imgs["gpuRaw"])]:
                    diff=ImageChops.difference(a,b);bands=diff.split();peak=ImageChops.lighter(ImageChops.lighter(bands[0],bands[1]),ImageChops.lighter(bands[2],bands[3]))
                    diff.save(folder/(tag+".png"));peak.save(folder/(tag+"Max.png"))
                    for f in (folder/(tag+".png"),folder/(tag+"Max.png")):b=f.read_bytes();files[str(f.relative_to(out))]={"sha256":sha(b),"bytes":len(b)}
                # Independently check complete raw and contextual peaks against
                # JS report, including outside-support mask, no screenshot oracle.
                for name,ref,gpu in [("rawPremulRGBA","refRaw","gpuRaw"),("contextOpaqueRGBA","refContext","gpuContext"),("sourceGridPremulRGBA","sourcePremul","sourceGpu")]:
                    d=ImageChops.difference(imgs[ref],imgs[gpu]);bands=d.split()
                    q=ImageChops.lighter(ImageChops.lighter(bands[0],bands[1]),ImageChops.lighter(bands[2],bands[3]))
                    mask=imgs["sourceMask" if name=="sourceGridPremulRGBA" else "mask"].point(lambda v:255 if v else 0)
                    assert q.getextrema()[1]==sample[name]["peak"]
                    assert ImageChops.multiply(q,ImageChops.invert(mask)).getextrema()[1]==sample[name]["outsidePeak"]
            report["artifactFiles"]=files;report["independentRawPeakCheck"]=True;report["independentSourceGridPeakCheck"]=True;report["strictPass"]=report["strictPass"] and not errors
            save()
            browser.close()
    except BaseException as e:
        report["error"]=repr(e);report["pageErrors"]=errors;report["console"]=console;save();raise
    finally:server.shutdown()
    print(json.dumps({k:v for k,v in report.items() if k!="artifactFiles"},indent=2))
    assert report["strictPass"],"Strict isolated raster gate RED; retained all actual evidence; no tolerance change"

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("stage",type=Path);p.add_argument("out",type=Path);a=p.parse_args();run(a.stage.resolve(),a.out.resolve())
