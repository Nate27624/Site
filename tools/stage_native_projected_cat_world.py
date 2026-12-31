"""Fresh coherent 5ea source-first projected cat world diagnostic."""
import argparse,hashlib,json,subprocess,shutil
from pathlib import Path
BASE="5ea145c0eb1dd5c5e5393cb0c234871692a29540"
TREE="058e4f8e77cbdd960bf886eb1bedab0f368bb3c1"
ART_SOURCE="labs/world/art/frozen-c75/full-world-manifest.json"
ART_SHA="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ART_ROWS="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ENTRY="labs/world/native-projected-cat-world-entry.js"
HTML="labs/world/native-projected-cat-world.html"
PINS="tools/native-projected-cat-world-source-pins.json"
WORKFLOW=".github/workflows/native-projected-cat-world-browser.yml"
STAGER="tools/stage_native_projected_cat_world.py"
BUNDLE="test/native-projected-cat-world-entry.js"
HTML_DEST="test/native-projected-cat-world.html"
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
    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())==set(p["changed"])|{PINS,WORKFLOW,STAGER},"Unexpected branch source edits")
    require(len(p["changed"])==18 and len(p["allowedGraph"])==95,"Exact changed and allowed source graph count")
    for path,pin in {**p["allowedGraph"],**p["additional"],**p["changed"]}.items():
        q=repo/path;require(q.is_file() and not q.is_symlink() and blob(q.read_bytes())==pin and git(repo,"rev-parse","HEAD:"+path)==pin,"Exact source pin drift "+path)
    require(git(repo,"rev-parse","HEAD:"+PINS)==blob((repo/PINS).read_bytes()),"Uncommitted graph pin manifest")
    return p
def art_rows(repo):
    b=(repo/ART_SOURCE).read_bytes();require(sha(b)==ART_SHA,"Canonical art manifest drift")
    a={r["destination"]:r["sha256"] for r in json.loads(b)["files"]};require(len(a)==83 and sha(manifest(a))==ART_ROWS,"Canonical 83 art paths")
    return a
def graph(repo,out,p):
    g=sorted(json.loads((out/"esbuild-meta.json").read_bytes())["inputs"])
    critical={ENTRY,"labs/world/native-multi-region.js","labs/world/native-projected-actor-owner.js","labs/world/native-projected-cat.js","labs/world/native-projected-cat-lounge-adapter.js","labs/world/native-shared-lounge-painter.js","labs/world/gpu-packed-backend.js","labs/world/native-shared-player-room.js","labs/world/lounge-cat.js","labs/world/native-world-runtime.js","labs/world/native-scene-order.js"}
    require(critical<=set(g)<=set(p["allowedGraph"]),"Unpinned or missing actual esbuild input graph: "+repr(set(g)-set(p["allowedGraph"])))
    for k in g:require(git(repo,"rev-parse","HEAD:"+k)==p["allowedGraph"][k],"Actual graph blob drift "+k)
    return g
def stage_rows(repo,out):
    stage=out/"stage";return {**art_rows(repo),"frozen-art-manifest.json":ART_SHA,HTML_DEST:sha((repo/HTML).read_bytes()),BUNDLE:sha((stage/BUNDLE).read_bytes())}
def verify(repo,out):
    p=source(repo);g=graph(repo,out,p);rows=stage_rows(repo,out);raw=manifest(rows);require(len(rows)==86 and inventory(out/"stage")==rows,"Stage exact 86 paths/bytes")
    require((out/"stage.sha256").read_bytes()==raw,"Stage manifest mismatch")
    prov=json.loads((out/"provenance.json").read_bytes());expected={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"graphInputs":g,"sourcePinsSHA256":sha((repo/PINS).read_bytes()),"stagePaths":86,"stageSHA256":sha(raw),"bundleSHA256":rows[BUNDLE],"bundleBytes":(out/"stage"/BUNDLE).stat().st_size,"artifactInputs":False,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False}
    require(all(prov.get(k)==v for k,v in expected.items()),"Stage provenance drift")
    return prov
def build(repo,out):
    p=source(repo);require(not out.exists() and not out.is_symlink(),"Fresh output required");out.mkdir()
    stage=out/"stage";m=json.loads(call(repo,"python","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(m["artPaths"]==83 and m["artBytes"]==10575045 and m["assetSetSHA256"]==ASSET_SET and m["stageArtManifestSHA256"]==ART_ROWS and m["artifactInputs"] is False,"Canonical materializer drift")
    require(inventory(stage)==art_rows(repo),"Materialized original art drift");shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json");shutil.copyfile(repo/HTML,stage/HTML_DEST)
    esbuild=repo/"node_modules/.bin/esbuild";require(call(repo,str(esbuild),"--version")=="0.28.2","Exact esbuild")
    call(repo,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--metafile={out/'esbuild-meta.json'}",f"--outfile={stage/BUNDLE}")
    g=graph(repo,out,p);rows=stage_rows(repo,out);require(inventory(stage)==rows,"Fresh fixture stage mismatch");raw=manifest(rows);(out/"stage.sha256").write_bytes(raw)
    prov={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"graphInputs":g,"sourcePinsSHA256":sha((repo/PINS).read_bytes()),"stagePaths":86,"stageSHA256":sha(raw),"bundleSHA256":rows[BUNDLE],"bundleBytes":(stage/BUNDLE).stat().st_size,"artifactInputs":False,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"scope":"33 selected/27 excluded; source cat+sofa / idle table+beanbag, projected hand passes only; no full world"}
    (out/"provenance.json").write_text(json.dumps(prov,indent=2,sort_keys=True)+"\n");return verify(repo,out)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path);p.add_argument("--verify-only",action="store_true");a=p.parse_args();print(json.dumps((verify if a.verify_only else build)(a.repo.resolve(),a.out.absolute()),indent=2))
