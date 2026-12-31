#!/usr/bin/env python3
"""Exact source-locked optional decorative ambient browser diagnostic stage."""
import hashlib,json,pathlib,shutil,subprocess
BASE="5531c988a851571f215b6550376e4606b7b400e0"
TREE="1675552c47b1e286c60608215b46dcfb57a74db0"
ART="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
GLYPHS="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
ENTRY="labs/world/native-decorative-ambient-entry.js"
HTML="labs/world/native-decorative-ambient.html"
MODULE="labs/world/native-decorative-ambient.js"
ASSEMBLY="labs/world/native-multi-region.js"
CHANGED={ENTRY,HTML,MODULE,ASSEMBLY,"tests/native-decorative-ambient.mjs","tests/native-decorative-ambient-runtime.mjs","tools/stage_native_decorative_ambient.py","tools/world_native_decorative_ambient.py",".github/workflows/native-decorative-ambient.yml"}
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def git(*a):return subprocess.check_output(["git",*a],text=True).strip()
def need(v,m):
    if not v:raise ValueError(m)
def pin(path):
    p=pathlib.Path(path)
    need(p.is_file() and not p.is_symlink() and blob(p.read_bytes())==git("rev-parse","HEAD:"+path),"Uncommitted source "+path)
    if path not in CHANGED:need(git("rev-parse",BASE+":"+path)==git("rev-parse","HEAD:"+path),"Unexpected graph change "+path)
    return blob(p.read_bytes())
def stage(out):
    need(git("rev-parse","HEAD^")==BASE and git("rev-parse",BASE+"^{tree}")==TREE,"Exact parent")
    need(set(git("diff","--name-only",BASE,"HEAD").splitlines())==CHANGED,"Changed path scope")
    for f in CHANGED:pin(f)
    root=pathlib.Path(out);root.mkdir();dest=root/"stage"
    result=json.loads(subprocess.check_output(["python","tools/world/materialize-frozen-art.py",".",str(dest)],text=True))
    need(result["artPaths"]==83 and result["artBytes"]==10575045 and not result["artifactInputs"],"Immutable authored art")
    artPath=pathlib.Path("labs/world/art/frozen-c75/full-world-manifest.json");raw=artPath.read_bytes();need(sha(raw)==ART,"Frozen art manifest")
    art={x["destination"]:x["sha256"] for x in json.loads(raw)["files"]}
    shutil.copyfile(artPath,dest/"frozen-art-manifest.json");art["frozen-art-manifest.json"]=ART
    glyph=pathlib.Path("labs/world/art/native-mailbox-glyphs");graw=(glyph/"manifest.json").read_bytes();need(sha(graw)==GLYPHS,"Frozen glyphs")
    gdest=dest/"test/mail-glyphs";gdest.mkdir();shutil.copyfile(glyph/"manifest.json",gdest/"manifest.json");art["test/mail-glyphs/manifest.json"]=GLYPHS
    for key,r in json.loads(graw)["glyphs"].items():
        n=key+".png";data=(glyph/n).read_bytes();need(sha(data)==r["sha256"] and len(data)==r["bytes"],"Glyph bytes");shutil.copyfile(glyph/n,gdest/n);art["test/mail-glyphs/"+n]=r["sha256"]
    shutil.copyfile(HTML,dest/"test/native-decorative-ambient.html");art["test/native-decorative-ambient.html"]=sha(pathlib.Path(HTML).read_bytes())
    esbuild=pathlib.Path("node_modules/.bin/esbuild")
    need(subprocess.check_output([str(esbuild),"--version"],text=True).strip()=="0.28.2","Exact esbuild")
    fn=dest/"test/native-decorative-ambient-entry.js";meta=root/"esbuild-meta.json"
    subprocess.check_call([str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--outfile={fn}",f"--metafile={meta}"])
    art["test/native-decorative-ambient-entry.js"]=sha(fn.read_bytes());graph=sorted(json.loads(meta.read_bytes())["inputs"]);need(MODULE in graph and ASSEMBLY in graph and ENTRY in graph,"Actual graph")
    graphPins={f:pin(f) for f in graph}
    actual={f.relative_to(dest).as_posix():sha(f.read_bytes()) for f in dest.rglob("*") if f.is_file() and not f.is_symlink()};need(actual==art and len(actual)==99,"Exact stage path/hash")
    report={"commit":git("rev-parse","HEAD"),"tree":git("rev-parse","HEAD^{tree}"),"parent":BASE,"graph":graphPins,"paths":actual,"bundleBytes":fn.stat().st_size,"physicalDeviceVerified":False,"performanceMeasured":False,"fullWorld":False,"releaseGatePass":False}
    (root/"provenance.json").write_text(json.dumps(report,indent=2));print(json.dumps({"stagePaths":len(actual),"graphInputs":len(graph),"bundleBytes":report["bundleBytes"],"bundleSha":art["test/native-decorative-ambient-entry.js"],"commit":report["commit"],"tree":report["tree"]}))
if __name__=="__main__":
    import sys
    stage(sys.argv[1])
