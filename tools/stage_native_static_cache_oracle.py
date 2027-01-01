"""Build a single exact source-only viewport-cache diagnostic stage."""
import argparse, hashlib, json, subprocess, shutil
from pathlib import Path
BASE="60c831f17fd7e6cb19495b095d6c29d1521b68df"
TREE="e119a997dd03532edad587df5eddeb8d40cb11e2"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ART_SOURCE="labs/world/art/frozen-c75/full-world-manifest.json"
ART_MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ENTRY="labs/world/native-static-cache-oracle-entry.js"
HTML="labs/world/native-static-cache-oracle.html"
CHANGED={ENTRY,HTML,"tools/stage_native_static_cache_oracle.py","tools/world_native_static_cache_oracle.py",".github/workflows/native-static-cache-oracle.yml"}
PINS={"labs/world/world.js":"cdb17facfa5a3fd5f786e3a761fbf4ba0480cc99","labs/world/viewport-plate-cache.js":"50ba820263f28c4b32e446a2024d3b5f3d130754","labs/world/plate-subrect.js":"ab43b833bc3c151570bda4e52ca0cbe5f37932d7","labs/world/gpu-packed-backend.js":"04989ea9ca4e8b3ba4d142a8591283ffc0192c0f","labs/world/native-static-mip-entry.js":"c2ad82caf75fddec1bf8b1065905e677babac53c","tools/world_native_static_mip_correctness.py":"81741d2a95ee036cc8a13983ad2d010c05e51925","requirements-dev.txt":"a361fc3e1d9f456cab5fbc1336d0b11e5378091f","package-lock.json":"01c91d4e7dcfcb5897fced4ef35205cc8eaee6e7"}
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

def build(repo,out):
    require(git(repo,"rev-parse","HEAD^")==BASE and git(repo,"rev-parse",BASE+"^{tree}")==TREE,"Wrong exact historic parent")
    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())==CHANGED,"Unexpected fixture change")
    for path,pin in PINS.items():
        require(git(repo,"rev-parse","HEAD:"+path)==pin and blob((repo/path).read_bytes())==pin,"Exact original source drift "+path)
    require(not out.exists() and not out.is_symlink(),"Fresh output required")
    out.mkdir();stage=out/"stage";material=json.loads(call(repo,"python","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and material["artifactInputs"] is False,"Canonical art materializer drift")
    art=inventory(stage);require(len(art)==83 and sha(manifest(art))==ART,"Materialized art bytes drift")
    require(sha((repo/ART_SOURCE).read_bytes())==ART_MANIFEST,"Canonical manifest drift")
    shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json");shutil.copyfile(repo/HTML,stage/"test/native-static-cache-oracle.html")
    # Same Ubuntu stage path as prior comparator.
    esbuild=repo/"node_modules/.bin/esbuild"
    require(esbuild.is_file() and call(repo,str(esbuild),"--version")=="0.28.2","Unpinned esbuild")
    meta=out/"esbuild-meta.json";bundle=stage/"test/native-static-cache-oracle-entry.js"
    call(repo,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--metafile={meta}",f"--outfile={bundle}")
    graph=sorted(json.loads(meta.read_bytes())["inputs"])
    for p in graph:
        require((repo/p).is_file() and not (repo/p).is_symlink() and git(repo,"rev-parse","HEAD:"+p)==blob((repo/p).read_bytes()),"Untracked graph "+p)
        if p!=ENTRY:require(git(repo,"rev-parse",BASE+":"+p)==blob((repo/p).read_bytes()),"Runtime graph drift "+p)
    rows={**art,"frozen-art-manifest.json":ART_MANIFEST,"test/native-static-cache-oracle.html":sha((repo/HTML).read_bytes()),"test/native-static-cache-oracle-entry.js":sha(bundle.read_bytes())}
    require(len(rows)==86 and inventory(stage)==rows,"Stage exact inventory drift")
    raw=manifest(rows);(out/"stage.sha256").write_bytes(raw)
    provenance={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"stagePaths":86,"stageSHA256":sha(raw),"bundleSHA256":sha(bundle.read_bytes()),"graphInputs":graph,"originalSourcePins":PINS,"canonicalArtManifestSHA256":ART,"artifactInputs":False,"strictQualified":False,"physicalDeviceVerified":False,"performanceMeasured":False,"releaseGatePass":False}
    (out/"provenance.json").write_text(json.dumps(provenance,indent=2))
    print(json.dumps(provenance,indent=2))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("repo",type=Path);p.add_argument("out",type=Path);a=p.parse_args();build(a.repo.resolve(),a.out.absolute())
