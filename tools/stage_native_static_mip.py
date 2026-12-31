"""Exact checkout-only c75 static texture sampling diagnostic."""
import argparse, hashlib, json, subprocess, shutil
from pathlib import Path

BASE="e813e7542a83a269365bca2822a31238a9da9f4f"
TREE="75211e2af8e1e08c47f74ab203799ea50be3ecde"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ART_SOURCE="labs/world/art/frozen-c75/full-world-manifest.json"
ART_MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ENTRY="labs/world/native-static-mip-entry.js"
HTML="labs/world/native-static-mip.html"
BUNDLE="e3956b53d8b8941096424282b2bdefbfe21d23602e92be5b80ef07d198a29441"
STAGE="ea1fa83774dc921194e28d3b82cdccc1e023937e08d5a8cf66441ed4b62833bb"
PINS="tools/native-static-mip-source-pins.json"
CHANGED={ENTRY,HTML,"labs/world/gpu-packed-backend.js","tools/world_native_static_mip_correctness.py","tests/native-static-mip-source.mjs","tools/stage_native_static_mip.py",PINS,".github/workflows/native-static-mip.yml"}
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def require(ok,msg):
    if not ok:raise ValueError(msg)
def call(repo,*a):return subprocess.check_output(a,cwd=repo,text=True).strip()
def git(repo,*a):return call(repo,"git",*a)
def manifest(rows):return "".join(f"{h}  stage/{p}\n" for p,h in sorted(rows.items(),key=lambda i:tuple(i[0].split("/")))).encode()
def inventory(root):
    rows={}
    for p in root.rglob("*"):
        require(not p.is_symlink(),f"Linked path {p}")
        if p.is_file():rows[p.relative_to(root).as_posix()]=sha(p.read_bytes())
    return rows
def source(repo):
    p=json.loads((repo/PINS).read_bytes())
    require((p["parent"],p["parentTree"],p["schema"])==(BASE,TREE,1),"Wrong source pin schema")
    require(git(repo,"rev-parse","HEAD^")==BASE and git(repo,"rev-parse",BASE+"^{tree}")==TREE,"Wrong exact fixture parent")
    require(git(repo,"rev-parse",BASE+":labs/world/gpu-packed-backend.js")=="7370c61f041301d9df447816b7534a68481c8917","Original level-0 backend drift")
    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())==CHANGED,"Unexpected fixture source change")
    for path,pin in {**p["graph"],**p["additional"]}.items():
        r=repo/path
        require(r.is_file() and not r.is_symlink() and blob(r.read_bytes())==pin and git(repo,"rev-parse","HEAD:"+path)==pin,"Source pin drift "+path)
    require(git(repo,"rev-parse","HEAD:"+PINS)==blob((repo/PINS).read_bytes()),"Source pin manifest not committed")
    return p
def rows(repo):
    b=(repo/ART_SOURCE).read_bytes()
    require(sha(b)==ART_MANIFEST,"Canonical full-art manifest drift")
    art={x["destination"]:x["sha256"] for x in json.loads(b)["files"]}
    require(len(art)==83 and sha(manifest(art))==ART,"Canonical 83-path art inventory")
    return {**art,"frozen-art-manifest.json":ART_MANIFEST,"test/native-static-mip-entry.js":BUNDLE,"test/native-static-mip.html":sha((repo/HTML).read_bytes())}
def provenance(repo,p,raw):
    return {"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"stagePaths":86,"stageSHA256":sha(raw),"sourcePinsSHA256":sha((repo/PINS).read_bytes()),"graphInputs":sorted(p["graph"]),"canonicalArtPaths":83,"canonicalArtBytes":10575045,"canonicalArtManifestSHA256":ART,"esbuild":"0.28.2","artifactInputs":False,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"scope":"static only: original sky and all nine static plates; no dynamic actors, no renderer rollout"}
def verify(repo,out):
    p=source(repo);r=rows(repo);raw=manifest(r)
    require(len(r)==86 and sha(raw)==STAGE and inventory(out/"stage")==r,"Stage exact 86-path inventory drift")
    require((out/"stage.sha256").read_bytes()==raw,"Stage manifest drift")
    observed=json.loads((out/"provenance.json").read_bytes())
    require(observed==provenance(repo,p,raw),"Stage provenance drift")
    return observed
def build(repo,out):
    p=source(repo);require(not out.exists() and not out.is_symlink(),"Fresh output required")
    out.mkdir();stage=out/"stage";material=json.loads(call(repo,"python","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and material["artifactInputs"] is False,"Canonical art materializer drift")
    require(sha(manifest(inventory(stage)))==ART,"Materialized art bytes drift")
    shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json")
    shutil.copyfile(repo/HTML,stage/"test/native-static-mip.html")
    esbuild=repo/"node_modules/.bin/esbuild";require(call(repo,str(esbuild),"--version")=="0.28.2","Unpinned esbuild")
    meta=out/"esbuild-meta.json"
    call(repo,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--metafile={meta}",f"--outfile={stage/'test/native-static-mip-entry.js'}")
    graph=json.loads(meta.read_bytes())["inputs"]
    require(set(graph)==set(p["graph"]) and len(graph)==31,"Browser source graph drift")
    require((stage/"test/native-static-mip-entry.js").stat().st_size==71458,"Exact bundle size")
    r=rows(repo);require(inventory(stage)==r,"Fresh fixture stage byte drift")
    raw=manifest(r);require(sha(raw)==STAGE,"Expected stage manifest")
    (out/"stage.sha256").write_bytes(raw)
    (out/"provenance.json").write_bytes((json.dumps(provenance(repo,p,raw),indent=2,sort_keys=True)+"\n").encode())
    return verify(repo,out)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path);p.add_argument("--verify-only",action="store_true");a=p.parse_args()
    print(json.dumps((verify if a.verify_only else build)(a.repo.resolve(),a.out.absolute()),indent=2))
