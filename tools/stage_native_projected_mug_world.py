"""Exact checkout-only original projected mug world diagnostic."""
import argparse,hashlib,json,subprocess,shutil
from pathlib import Path
BASE="5531c988a851571f215b6550376e4606b7b400e0"
TREE="1675552c47b1e286c60608215b46dcfb57a74db0"
ART_SOURCE="labs/world/art/frozen-c75/full-world-manifest.json"
ART_SHA="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ART_ROWS="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ENTRY="labs/world/native-projected-mug-world-entry.js"
HTML="labs/world/native-projected-mug-world.html"
PINS="tools/native-projected-mug-world-source-pins.json"
WORKFLOW=".github/workflows/native-projected-mug-world-browser.yml"
STAGER="tools/stage_native_projected_mug_world.py"
BUNDLE="test/native-projected-mug-world-entry.js"
HTML_DEST="test/native-projected-mug-world.html"
BUNDLE_SHA="ab3814c2508ee212eacb136e0b28c43f0e8f21d9d3ea8f91b856fb8e79c42360"
BUNDLE_BYTES=224061
STAGE_SHA="16e558bbeb17b5dd96dabc8a96255b6c3bf6f349429b84e2ccee4aa28f361365"
CHANGED={ENTRY,HTML,"labs/world/native-multi-region.js","labs/world/native-projected-mug.js","labs/world/native-projected-mug-lounge-adapter.js","tests/native-projected-mug-lounge-adapter-source.mjs","tests/native-projected-mug-world.mjs","tools/world_native_projected_mug_world_correctness.py",PINS,WORKFLOW,STAGER}
def require(ok,msg):
    if not ok:raise ValueError(msg)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def call(repo,*args):return subprocess.check_output(args,cwd=repo,text=True).strip()
def git(repo,*args):return call(repo,"git",*args)
def manifest(rows):return "".join(f"{h}  stage/{p}\n" for p,h in sorted(rows.items(),key=lambda i:tuple(i[0].split("/")))).encode()
def inventory(root):
    rows={}
    for p in root.rglob("*"):
        require(not p.is_symlink(),f"Linked stage path {p}")
        if p.is_file():rows[p.relative_to(root).as_posix()]=sha(p.read_bytes())
    return rows
def source(repo):
    p=json.loads((repo/PINS).read_bytes())
    require((p["schema"],p["parent"],p["parentTree"])==(1,BASE,TREE),"Exact source schema")
    require(git(repo,"rev-parse","HEAD^")==BASE and git(repo,"rev-parse",BASE+"^{tree}")==TREE,"Unexpected exact source parent")
    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())==CHANGED,"Unexpected fixture branch source edit")
    require(len(p["graph"])==81,"Exact browser graph count")
    for path,pin in {**p["graph"],**p["additional"]}.items():
        q=repo/path;require(q.is_file() and not q.is_symlink() and blob(q.read_bytes())==pin and git(repo,"rev-parse","HEAD:"+path)==pin,"Exact source pin drift "+path)
    require(git(repo,"rev-parse","HEAD:"+PINS)==blob((repo/PINS).read_bytes()),"Uncommitted graph pin manifest")
    return p
def art_rows(repo):
    b=(repo/ART_SOURCE).read_bytes();require(sha(b)==ART_SHA,"Canonical art manifest drift")
    a={r["destination"]:r["sha256"] for r in json.loads(b)["files"]};require(len(a)==83 and sha(manifest(a))==ART_ROWS,"Canonical 83 art paths")
    return a
def graph(repo,out,p):
    g=sorted(json.loads((out/"esbuild-meta.json").read_bytes())["inputs"])
    require(g==sorted(p["graph"]),"Exact browser source graph drift")
    for k in g:require(git(repo,"rev-parse","HEAD:"+k)==p["graph"][k],"Actual graph blob drift "+k)
    return g
def stage_rows(repo):
    return {**art_rows(repo),"frozen-art-manifest.json":ART_SHA,HTML_DEST:sha((repo/HTML).read_bytes()),BUNDLE:BUNDLE_SHA}
def expected(repo,g,raw):
    return {"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"graphInputs":g,"sourcePinsSHA256":sha((repo/PINS).read_bytes()),"stagePaths":86,"stageSHA256":sha(raw),"bundleSHA256":BUNDLE_SHA,"bundleBytes":BUNDLE_BYTES,"artifactInputs":False,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"scope":"33 selected/27 excluded; both original mug drinks, idle surrounding lounge art, two projected source passes; no cat/Wii/sofa action, no full world","deterministicClock":True}
def verify(repo,out):
    p=source(repo);g=graph(repo,out,p);rows=stage_rows(repo);raw=manifest(rows)
    require(len(rows)==86 and sha(raw)==STAGE_SHA and inventory(out/"stage")==rows,"Exact 86 stage paths/bytes")
    require((out/"stage.sha256").read_bytes()==raw and (out/"stage"/BUNDLE).stat().st_size==BUNDLE_BYTES,"Stage manifest/bundle mismatch")
    prov=json.loads((out/"provenance.json").read_bytes());require(prov==expected(repo,g,raw),"Stage provenance drift")
    return prov
def build(repo,out):
    p=source(repo);require(not out.exists() and not out.is_symlink(),"Fresh output required");out.mkdir()
    stage=out/"stage";m=json.loads(call(repo,"python","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(m["artPaths"]==83 and m["artBytes"]==10575045 and m["assetSetSHA256"]==ASSET_SET and m["stageArtManifestSHA256"]==ART_ROWS and m["artifactInputs"] is False,"Canonical materializer drift")
    require(inventory(stage)==art_rows(repo),"Materialized original art drift")
    shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json");shutil.copyfile(repo/HTML,stage/HTML_DEST)
    esbuild=repo/"node_modules/.bin/esbuild";require(call(repo,str(esbuild),"--version")=="0.28.2","Exact esbuild")
    call(repo,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--metafile={out/'esbuild-meta.json'}",f"--outfile={stage/BUNDLE}")
    g=graph(repo,out,p);rows=stage_rows(repo);require(inventory(stage)==rows,"Fresh fixture stage mismatch");raw=manifest(rows);require(sha(raw)==STAGE_SHA,"Exact expected stage SHA")
    (out/"stage.sha256").write_bytes(raw)
    (out/"provenance.json").write_text(json.dumps(expected(repo,g,raw),indent=2,sort_keys=True)+"\n")
    return verify(repo,out)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path);p.add_argument("--verify-only",action="store_true");a=p.parse_args();print(json.dumps((verify if a.verify_only else build)(a.repo.resolve(),a.out.absolute()),indent=2))
