"""Build and verify scoped native multiregion witness from an exact checkout."""
import argparse, hashlib, json, subprocess, shutil
from pathlib import Path

BASE="78cb399f973b9b276a76cbe9a8eedb6a003dd97e"
TREE="f3bcef1eb169234e386c70e9456fc7155e06041f"
CORRECTION_PARENT="2106b7d34ac7580d4c951c5e3fed2836eb578bcc"
DIAGNOSTIC_PARENT="7b75b2e141eaa49a15bf7c153334080ac5e1886b"
INPUT_PARENT="eef7ffd97c96cef7ecc0477106cf8369afd9e878"
INPUT_PARENT_TREE="994009597e2c77cde33189ee66530d93dfa116e8"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ART_SOURCE="labs/world/art/frozen-c75/full-world-manifest.json"
ART_MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ENTRY="labs/world/native-multi-region-entry.js"
HTML="labs/world/native-multi-region.html"
BUNDLE="044215fdc87ef1f072943b5fad5774d737d481c1a97c4154e689fb2ca7ae0cee"
PINS="tools/native-multi-region-source-pins.json"
CHANGED={"labs/world/native-world-runtime.js","tests/native-world-runtime.mjs","labs/world/native-scene-order.js","labs/world/kitchen-actors.js","labs/world/native-multi-region.js",ENTRY,HTML,"tests/native-multi-region.mjs","tools/world_native_multi_region_correctness.py","tools/stage_native_multi_region.py",PINS,".github/workflows/native-multi-region-browser.yml"}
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
    require(git(repo,"rev-parse","HEAD^")==INPUT_PARENT and git(repo,"rev-parse",INPUT_PARENT+"^{tree}")==INPUT_PARENT_TREE and git(repo,"rev-parse",INPUT_PARENT+"^")==DIAGNOSTIC_PARENT and git(repo,"rev-parse",DIAGNOSTIC_PARENT+"^")==CORRECTION_PARENT and git(repo,"rev-parse",CORRECTION_PARENT+"^")==BASE and git(repo,"rev-parse",BASE+"^{tree}")==TREE,"Wrong exact diagnostic ancestry")
    require(set(git(repo,"diff","--name-only",INPUT_PARENT,"HEAD").splitlines())=={"labs/world/native-world-runtime.js","tests/native-world-runtime.mjs","tests/native-multi-region.mjs","tools/stage_native_multi_region.py",".github/workflows/native-multi-region-browser.yml","tools/native-multi-region-source-pins.json"},"Unexpected input correction changes")
    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())==CHANGED,"Unexpected fixture source change")
    for path,pin in {**p["graph"],**p["additional"]}.items():
        r=repo/path;require(r.is_file() and not r.is_symlink() and blob(r.read_bytes())==pin and git(repo,"rev-parse","HEAD:"+path)==pin,"Source pin drift "+path)
    require(git(repo,"rev-parse","HEAD:"+PINS)==blob((repo/PINS).read_bytes()),"Source pin manifest is not committed")
    return p
def rows(repo):
    b=(repo/ART_SOURCE).read_bytes();require(sha(b)==ART_MANIFEST,"Canonical full-art manifest drift")
    art={x["destination"]:x["sha256"] for x in json.loads(b)["files"]}
    require(len(art)==83 and sha(manifest(art))==ART,"Canonical 83-path art inventory")
    return {**art,"frozen-art-manifest.json":ART_MANIFEST,"test/native-multi-region-entry.js":BUNDLE,"test/native-multi-region.html":sha((repo/HTML).read_bytes())}
def verify(repo,out):
    p=source(repo);r=rows(repo);raw=manifest(r);require(len(r)==86 and inventory(out/"stage")==r,"Stage exact 86-path inventory drift")
    require((out/"stage.sha256").read_bytes()==raw,"Stage manifest drift")
    provenance=json.loads((out/"provenance.json").read_bytes())
    expected={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"correctionParent":CORRECTION_PARENT,"diagnosticParent":DIAGNOSTIC_PARENT,"inputParent":INPUT_PARENT,"inputParentTree":INPUT_PARENT_TREE,"stagePaths":86,"stageSHA256":sha(raw),"sourcePinsSHA256":sha((repo/PINS).read_bytes()),"graphInputs":sorted(p["graph"])}
    require(all(provenance[k]==v for k,v in expected.items()),"Stage provenance drift")
    require(provenance["artifactInputs"] is False and provenance["fullWorld"] is False and provenance["performanceMeasured"] is False and provenance["physicalDeviceVerified"] is False and provenance["releaseGatePass"] is False,"Unexpected stage claims")
    return provenance
def build(repo,out):
    p=source(repo);require(not out.exists() and not out.is_symlink(),"Fresh output required")
    out.mkdir();stage=out/"stage";material=json.loads(call(repo,"python","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and material["artifactInputs"] is False,"Canonical art materializer drift")
    require(sha(manifest(inventory(stage)))==ART,"Materialized art bytes drift")
    shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json");shutil.copyfile(repo/HTML,stage/"test/native-multi-region.html")
    esbuild=repo/"node_modules/.bin/esbuild";require(call(repo,str(esbuild),"--version")=="0.28.2","Unpinned esbuild")
    meta=out/"esbuild-meta.json";call(repo,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--metafile={meta}",f"--outfile={stage/'test/native-multi-region-entry.js'}")
    graph=json.loads(meta.read_bytes())["inputs"];require(set(graph)==set(p["graph"]) and len(graph)==53,"Browser source graph drift")
    require((stage/"test/native-multi-region-entry.js").stat().st_size==147028,"Expected exact bundle size")
    r=rows(repo);require(inventory(stage)==r,"Fresh fixture stage byte drift")
    raw=manifest(r);(out/"stage.sha256").write_bytes(raw)
    provenance={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"correctionParent":CORRECTION_PARENT,"diagnosticParent":DIAGNOSTIC_PARENT,"inputParent":INPUT_PARENT,"inputParentTree":INPUT_PARENT_TREE,"stagePaths":86,"stageSHA256":sha(raw),"sourcePinsSHA256":sha((repo/PINS).read_bytes()),"graphInputs":sorted(graph),"canonicalArtPaths":83,"canonicalArtBytes":10575045,"canonicalArtManifestSHA256":ART,"esbuild":"0.28.2","artifactInputs":False,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"scope":"28 selected slots including 10 effects, all nine static plates plus sky, 32 excluded; no full-world claim"}
    (out/"provenance.json").write_bytes((json.dumps(provenance,indent=2,sort_keys=True)+"\n").encode());return verify(repo,out)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path);p.add_argument("--verify-only",action="store_true");a=p.parse_args()
    print(json.dumps((verify if a.verify_only else build)(a.repo.resolve(),a.out.absolute()),indent=2))
