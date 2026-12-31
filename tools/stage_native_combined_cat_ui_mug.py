"""Build and verify scoped native multiregion witness from an exact checkout."""
import argparse, hashlib, json, subprocess, shutil, struct
from pathlib import Path

BASE="5531c988a851571f215b6550376e4606b7b400e0"
TREE="1675552c47b1e286c60608215b46dcfb57a74db0"
GLYPH_SOURCE="labs/world/art/native-mailbox-glyphs"
GLYPH_SHA="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ART_SOURCE="labs/world/art/frozen-c75/full-world-manifest.json"
ART_MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ENTRY="labs/world/native-combined-cat-ui-mug-entry.js"
HTML="labs/world/native-combined-cat-ui-mug.html"
PINS="tools/native-combined-cat-ui-mug-pins.json"
STAGER="tools/stage_native_combined_cat_ui_mug.py"
WORKFLOW=".github/workflows/native-combined-cat-ui-mug.yml"
CHANGED={"labs/world/native-combined-cat-ui-mug-entry.js","labs/world/native-combined-cat-ui-mug.html","tools/world_native_combined_cat_ui_mug.py","labs/world/native-projected-actor-owner.js","labs/world/native-world-runtime.js","labs/world/native-multi-region.js","labs/world/native-projected-lounge-catalog.js","labs/world/native-projected-mug.js","labs/world/native-projected-mug-lounge-adapter.js","tests/native-projected-cat-ui-mug-assembly.mjs","tests/native-projected-mug-lounge-adapter-source.mjs","tests/native-projected-mug-world.mjs",STAGER,PINS,WORKFLOW}
CRITICAL={ENTRY,"labs/world/native-multi-region.js","labs/world/native-projected-actor-owner.js","labs/world/native-projected-cat.js","labs/world/native-projected-cat-lounge-adapter.js","labs/world/native-shared-lounge-painter.js","labs/world/gpu-packed-backend.js","labs/world/native-shared-player-room.js","labs/world/lounge-cat.js","labs/world/native-world-runtime.js","labs/world/native-scene-order.js","labs/world/native-ui-runtime-port.js","labs/world/native-daily-dive.js","labs/world/native-entry-profile.js","labs/world/native-asset-registry.js"}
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
    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())==CHANGED,"Unexpected fixture source change")
    require(set(p["changed"])==CHANGED-{PINS,STAGER,WORKFLOW},"Exact fixture lock paths")
    for path,pin in p["changed"].items():
        r=repo/path;require(r.is_file() and not r.is_symlink() and blob(r.read_bytes())==pin and git(repo,"rev-parse","HEAD:"+path)==pin,"Source pin drift "+path)
    require(git(repo,"rev-parse","HEAD:"+PINS)==blob((repo/PINS).read_bytes()),"Source pin manifest is not committed")
    return p
def glyph_rows(repo):
    root=repo/GLYPH_SOURCE;raw=(root/"manifest.json").read_bytes();require(sha(raw)==GLYPH_SHA,"Exact mailbox manifest drift")
    g=json.loads(raw)["glyphs"];require(len(g)==12,"Expected 12 source glyphs")
    rows={"test/mail-glyphs/manifest.json":GLYPH_SHA};total=0
    for key,v in g.items():
        p=root/(key+".png");b=p.read_bytes()
        require(not p.is_symlink() and b[:8]==b"\x89PNG\r\n\x1a\n" and list(struct.unpack(">II",b[16:24]))==v["size"] and len(b)==v["bytes"] and sha(b)==v["sha256"],"Exact mailbox glyph drift "+key)
        total+=len(b);rows["test/mail-glyphs/"+key+".png"]=sha(b)
    require(total==10849,"Expected canonical glyph byte total")
    return rows
def graph(repo,out):
    paths=sorted(json.loads((out/"esbuild-meta.json").read_bytes())["inputs"])
    pins=source(repo);require(CRITICAL<=set(paths) and set(paths)==set(pins["graph"]) and len(paths)==100,"Exact reviewed 100-module browser graph")
    for path in paths:
        p=repo/path;require(p.is_file() and not p.is_symlink(),"Linked or missing input "+path)
        pin=blob(p.read_bytes());require(git(repo,"rev-parse","HEAD:"+path)==pin,"Uncommitted input "+path)
        require(pins["graph"][path]==pin,"Reviewed graph input drift "+path)
        if path not in pins["changed"]:require(git(repo,"rev-parse",BASE+":"+path)==pin,"Unpinned input differs from exact coherent source "+path)
    return paths
def rows(repo,out):
    b=(repo/ART_SOURCE).read_bytes();require(sha(b)==ART_MANIFEST,"Canonical full-art manifest drift")
    art={x["destination"]:x["sha256"] for x in json.loads(b)["files"]}
    require(len(art)==83 and sha(manifest(art))==ART,"Canonical 83-path art inventory")
    return {**art,**glyph_rows(repo),"frozen-art-manifest.json":ART_MANIFEST,"test/native-combined-cat-ui-mug-entry.js":sha((out/"stage/test/native-combined-cat-ui-mug-entry.js").read_bytes()),"test/native-combined-cat-ui-mug.html":sha((repo/HTML).read_bytes())}
def verify(repo,out):
    p=source(repo);g=graph(repo,out);r=rows(repo,out);raw=manifest(r);require(len(r)==99 and inventory(out/"stage")==r,"Stage exact 99-path inventory drift")
    require((out/"stage.sha256").read_bytes()==raw and sha(raw)==p["stageSHA256"],"Exact independently pinned stage SHA drift")
    bundle=out/"stage/test/native-combined-cat-ui-mug-entry.js";require(sha(bundle.read_bytes())==p["bundleSHA256"] and bundle.stat().st_size==p["bundleBytes"],"Exact independently compiled bundle drift")
    provenance=json.loads((out/"provenance.json").read_bytes())
    expected={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"stagePaths":99,"stageSHA256":sha(raw),"sourcePinsSHA256":sha((repo/PINS).read_bytes()),"graphInputs":g,"bundleSHA256":r["test/native-combined-cat-ui-mug-entry.js"],"bundleBytes":(out/"stage/test/native-combined-cat-ui-mug-entry.js").stat().st_size}
    require(all(provenance[k]==v for k,v in expected.items()),"Stage provenance drift")
    require(provenance["artifactInputs"] is False and provenance["fullWorld"] is False and provenance["performanceMeasured"] is False and provenance["physicalDeviceVerified"] is False and provenance["releaseGatePass"] is False,"Unexpected stage claims")
    return provenance
def build(repo,out):
    p=source(repo);require(not out.exists() and not out.is_symlink(),"Fresh output required")
    out.mkdir();stage=out/"stage";material=json.loads(call(repo,"python","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and material["artifactInputs"] is False,"Canonical art materializer drift")
    require(sha(manifest(inventory(stage)))==ART,"Materialized art bytes drift")
    shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json");shutil.copyfile(repo/HTML,stage/"test/native-combined-cat-ui-mug.html")
    glyphs=glyph_rows(repo);(stage/"test/mail-glyphs").mkdir()
    for name in glyphs:shutil.copyfile(repo/GLYPH_SOURCE/Path(name).name,stage/name)
    esbuild=repo/"node_modules/.bin/esbuild";require(call(repo,str(esbuild),"--version")=="0.28.2","Unpinned esbuild")
    meta=out/"esbuild-meta.json";call(repo,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--metafile={meta}",f"--outfile={stage/'test/native-combined-cat-ui-mug-entry.js'}")
    g=graph(repo,out);r=rows(repo,out);require(inventory(stage)==r,"Fresh fixture stage byte drift")
    raw=manifest(r);(out/"stage.sha256").write_bytes(raw)
    provenance={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"stagePaths":99,"stageSHA256":sha(raw),"sourcePinsSHA256":sha((repo/PINS).read_bytes()),"graphInputs":g,"bundleSHA256":r["test/native-combined-cat-ui-mug-entry.js"],"bundleBytes":(stage/"test/native-combined-cat-ui-mug-entry.js").stat().st_size,"canonicalArtPaths":83,"canonicalArtBytes":10575045,"canonicalArtManifestSHA256":ART,"esbuild":"0.28.2","artifactInputs":False,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"scope":"37 selected slots, 23 explicitly excluded, actual combined original cat, mugs and UI; no full-world claim"}
    (out/"provenance.json").write_bytes((json.dumps(provenance,indent=2,sort_keys=True)+"\n").encode());return verify(repo,out)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path);p.add_argument("--verify-only",action="store_true");a=p.parse_args()
    print(json.dumps((verify if a.verify_only else build)(a.repo.resolve(),a.out.absolute()),indent=2))
