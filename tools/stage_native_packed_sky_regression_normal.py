"""Build and verify scoped native multiregion witness from an exact checkout."""
import argparse, hashlib, json, subprocess, shutil, struct
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,SIDECAR_SHA,PACK_SHA
from pathlib import Path

BASE="d29cb2bd1bccc08e48d3c46f6fbc9430a9327e0b"
SEAT_SOURCE="98c9ec90f6bf28e844e3f964dfa006e5f1da17c2"
PACKAGE_PARENT="692f34275cbb5f43ab8e6efd6f58ea6f31c53739"
PRODUCT="4912ce6da2e8f4c931facf7c3e6b469d33fa7a5e"
TREE="910086c6b46a0e1f7dde5d67c84f2a870909a356"
PRODUCT_TREE="65ec1a6357da47d884a901c9ac4c982d502f6838"
GLYPH_SOURCE="labs/world/art/native-mailbox-glyphs"
GLYPH_SHA="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ART_SOURCE="labs/world/art/frozen-c75/full-world-manifest.json"
ART_MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ENTRY="labs/world/native-packed-sky-regression-normal-entry.js"
HTML="labs/world/native-packed-sky-regression-normal.html"
PINS="tools/native-packed-sky-regression-normal-pins.json"
STAGER="tools/stage_native_packed_sky_regression_normal.py"
GUARD="tools/world_native_packed_sky_regression_normal.py"
DRY="tools/stage_g6_regression_additive_dryrun.py"
WORKFLOW=".github/workflows/native-packed-sky-regression-normal.yml"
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
    require(git(repo,"rev-parse","HEAD^")==BASE and git(repo,"rev-parse",BASE+"^{tree}")==TREE,"Wrong exact combined-product parent")
    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())=={ENTRY,HTML,STAGER,DRY,WORKFLOW,"tests/native-g6-normal-option-source.mjs","labs/world/native-multi-region.js","labs/world/native-shared-player-room.js"},"Unexpected normal-only packaging delta")
    require(git(repo,"rev-parse",BASE+"^")==PACKAGE_PARENT and git(repo,"rev-parse",PACKAGE_PARENT+"^^")==PRODUCT and git(repo,"rev-parse",PRODUCT+"^{tree}")==PRODUCT_TREE,"Exact unchanged underlying product")
    for path in ("labs/world/native-packed-sky-normal-entry.js","labs/world/native-packed-sky-normal.html"):
        require(git(repo,"rev-parse",BASE+":"+path)==git(repo,"rev-parse","HEAD:"+path),"Existing entry changed "+path)
    for path,expected in (("labs/world/native-multi-region.js","e61c5c59765feab3f1478bff3a3d42c87d32327a"),("labs/world/native-shared-player-room.js","bae5a1911d7da4e194ebe9dbbc1b98e66c6f504f")):
        require(git(repo,"rev-parse","HEAD:"+path)==expected,"Exact qualified seat product "+path)
    entry=(repo/ENTRY).read_text();require(entry.count('qp.get(')==1 and 'qp.get("profile")' in entry,"Only profile query")
    for term in ("softwareCorrectness","diagnostic","__PRIVATE_DIAG","__MULTI","debugTrace","debugInputQueue","readPixels","Date.now=","requestAnimationFrame","heldDiagnosticRaf"):
        require(term not in entry,"Forbidden normal entry path "+term)
    require("failIfMajorPerformanceCaveat:true" in entry and "privatePackedSkyRuntime:true" in entry and "privateMountedHost:true" in entry and "analyticSingleSpriteClips:true" in entry and "eventProfile:profileEnabled" in entry and all(t in entry for t in ("privatePuppyRuntime:true","privatePortalOpening:true","includeLabPuppy:true","continuousCustomPointer:true","continuousPointerPresentation:true","includePlayerExhaust:true","includeOriginalSeatActions:true","allowExhaust:true")),"Exact normal entry hardware/owner selection")
    return {}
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
def graph(repo,out,p):
    paths=sorted(json.loads((out/"esbuild-meta.json").read_bytes())["inputs"])
    require(not any(p.endswith(('-actual-entry.js','-combined-actual-entry.js')) for p in paths),"Diagnostic entry present in normal graph")
    for path in paths:
        q=repo/path;require(q.is_file() and not q.is_symlink(),"Linked or missing input "+path)
        require(git(repo,"rev-parse","HEAD:"+path)==blob(q.read_bytes()),"Uncommitted input "+path)
    return paths
def rows(repo,out):
    b=(repo/ART_SOURCE).read_bytes();require(sha(b)==ART_MANIFEST,"Canonical full-art manifest drift")
    art={x["destination"]:x["sha256"] for x in json.loads(b)["files"]}
    require(len(art)==83 and sha(manifest(art))==ART,"Canonical 83-path art inventory")
    return {**art,**glyph_rows(repo),"frozen-art-manifest.json":ART_MANIFEST,"test/native-packed-sky-regression-normal-entry.js":sha((out/"stage/test/native-packed-sky-regression-normal-entry.js").read_bytes()),"test/native-packed-sky-regression-normal.html":sha((repo/HTML).read_bytes()),"test/private/packed-yuv-sky-rowdelta.zlib":SIDECAR_SHA}
def verify(repo,out):
    p=source(repo);g=graph(repo,out,p);r=rows(repo,out);raw=manifest(r);require(len(r)==100 and inventory(out/"stage")==r,"Stage exact 100-path inventory drift")
    require((out/"stage.sha256").read_bytes()==raw,"Stage manifest drift")
    provenance=json.loads((out/"provenance.json").read_bytes())
    expected={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"stagePaths":100,"stageSHA256":sha(raw),"graphInputs":g,"bundleSHA256":r["test/native-packed-sky-regression-normal-entry.js"],"bundleBytes":(out/"stage/test/native-packed-sky-regression-normal-entry.js").stat().st_size}
    require(all(provenance[k]==v for k,v in expected.items()),"Stage provenance drift")
    require(provenance["privateDiagnosticModules"]==[x for x in g if x.endswith(("native-packed-sky-actual-shader.js","gpu-packed-raw-sky-boot-probe.js"))],"Private dead-to-entry module inventory")
    require(provenance["normalHardwareOnly"] and provenance["onlyEntryFlag"]=="profile=1","Normal entry selection provenance")
    require(provenance["artifactInputs"] is False and provenance["fullWorld"] is False and provenance["performanceMeasured"] is False and provenance["physicalDeviceVerified"] is False and provenance["releaseGatePass"] is False,"Unexpected stage claims")
    return provenance
def build(repo,out):
    p=source(repo);require(not out.exists() and not out.is_symlink(),"Fresh output required")
    out.mkdir();stage=out/"stage";material=json.loads(call(repo,"python3","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and material["artifactInputs"] is False,"Canonical art materializer drift")
    require(sha(manifest(inventory(stage)))==ART,"Materialized art bytes drift")
    shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json");shutil.copyfile(repo/HTML,stage/"test/native-packed-sky-regression-normal.html")
    planes=decode_planes((stage/"assets/layered/sky.webp").read_bytes(),(stage/"frozen-art-manifest.json").read_bytes());raw=pack_planes(planes);require(len(raw)==4064256 and sha(raw)==PACK_SHA,"Exact RAW decoded pixels");payload=rowdelta_sidecar(planes);require(len(payload)==595474 and sha(payload)==SIDECAR_SHA,"Exact RAW sidecar");sidecar=stage/"test/private/packed-yuv-sky-rowdelta.zlib";sidecar.parent.mkdir(exist_ok=True);sidecar.write_bytes(payload)
    glyphs=glyph_rows(repo);(stage/"test/mail-glyphs").mkdir()
    for name in glyphs:shutil.copyfile(repo/GLYPH_SOURCE/Path(name).name,stage/name)
    esbuild=repo/"node_modules/.bin/esbuild";require(call(repo,str(esbuild),"--version")=="0.28.2","Unpinned esbuild")
    meta=out/"esbuild-meta.json";call(repo,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify","--define:__G6_BUILD_COMMIT__="+json.dumps(git(repo,"rev-parse","HEAD")),"--define:__G6_BUILD_TREE__="+json.dumps(git(repo,"rev-parse","HEAD^{tree}")),f"--metafile={meta}",f"--outfile={stage/'test/native-packed-sky-regression-normal-entry.js'}")
    g=graph(repo,out,p);r=rows(repo,out);require(inventory(stage)==r,"Fresh fixture stage byte drift")
    raw=manifest(r);(out/"stage.sha256").write_bytes(raw)
    provenance={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"stagePaths":100,"stageSHA256":sha(raw),"graphInputs":g,"bundleSHA256":r["test/native-packed-sky-regression-normal-entry.js"],"bundleBytes":(stage/"test/native-packed-sky-regression-normal-entry.js").stat().st_size,"canonicalArtPaths":83,"canonicalArtBytes":10575045,"canonicalArtManifestSHA256":ART,"esbuild":"0.28.2","artifactInputs":False,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"scope":"54 selected, 6 held; original plain beanbag/greenhouse seats, scoped portal opening only and original floor exhaust; normal private strict hardware candidate only, no full-world or physical qualification","strictRasterQualified":False,"normalHardwareOnly":True,"qualifiedProductParent":PRODUCT,"qualifiedProductTree":PRODUCT_TREE,"profileOnlyCohort":True,"seatSourceCommit":SEAT_SOURCE,"onlyEntryFlag":"profile=1","packedSkyRawSHA256":PACK_SHA,"packedSkyRawBytes":4064256,"packedSkySidecarSHA256":SIDECAR_SHA,"packedSkySidecarBytes":595474,"privateDiagnosticModules":[x for x in g if x.endswith(("native-packed-sky-actual-shader.js","gpu-packed-raw-sky-boot-probe.js"))],"privateDiagnosticModulesNote":"shared low-level helpers may remain bundled but no software or correctness entry option or callable testing global is exposed by the fixed normal entry"}
    (out/"provenance.json").write_bytes((json.dumps(provenance,indent=2,sort_keys=True)+"\n").encode());return verify(repo,out)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path);p.add_argument("--verify-only",action="store_true");a=p.parse_args()
    print(json.dumps((verify if a.verify_only else build)(a.repo.resolve(),a.out.absolute()),indent=2))
