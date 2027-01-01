"""Build and verify scoped native multiregion witness from an exact checkout."""
import argparse, hashlib, json, subprocess, shutil, struct, zipfile
from packed_yuv_sky_probe import decode_planes,rowdelta_sidecar,SIDECAR_SHA
from pathlib import Path

BASE="b83d149948a6a8bf8e3c676172063eb4d95ff070"
TREE="f94d6b68b7cb30a64da6795c9cc28070a70e6a3c"
GLYPH_SOURCE="labs/world/art/native-mailbox-glyphs"
GLYPH_SHA="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ART_SOURCE="labs/world/art/frozen-c75/full-world-manifest.json"
ART_MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ENTRY="labs/world/native-dynamic-screen-reference-entry.js"
HTML="labs/world/native-dynamic-screen-reference.html"
PINS="tools/native-dynamic-screen-reference-pins.json"
STAGER="tools/stage_native_dynamic_screen_reference.py"
WORKFLOW=".github/workflows/native-dynamic-screen-reference.yml"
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
    require(git(repo,"rev-parse","HEAD^")==BASE and git(repo,"rev-parse",BASE+"^{tree}")==TREE,"Wrong exact fixture parent")
    expected={ENTRY,HTML,"tools/world_native_dynamic_screen_reference.py",STAGER,WORKFLOW}
    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())==expected,"Unexpected fixture source change")
    pins={"src/rooms/study/monitor-motion.js":"39a1aa9b2c40e44dcaa0187b123b1f95fc322209","labs/world/monitor-motion.js":"6b745545acf1a8636429b09fbbffcde1b630a7b1","src/rooms/lounge/media.js":"c69a7e92ea24396e151d8723fc77b025dcd7d061","labs/world/world.js":"cdb17facfa5a3fd5f786e3a761fbf4ba0480cc99","labs/world/lounge-media.js":"e35a105a757f073fc18419ea08171eb06bd85678","labs/world/paint-helpers.js":"19467fb606acaef7b3861c36412474b213308bee","labs/world/painter-slots.js":"e5547e617d4dbb8d65821251a834addc98c7b00f","src/ui/daily-dive-view.js":"51a6ca954fcde1949a7f02935d70d3c17c18f3c4","src/engine/render/radial-light.js":"208198b090880126eabc3a7875cc0265cf3a9c33","src/engine/render/room-drawing.js":"3d136e9651b213bf869bd3314bd269cd6bc65b31"}
    require(all(git(repo,"rev-parse","HEAD:"+p)==h for p,h in pins.items()),"Pinned original literal source graph")
    return pins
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
    for path in paths:
        q=repo/path;require(q.is_file() and not q.is_symlink(),"Linked or missing input "+path)
        require(git(repo,"rev-parse","HEAD:"+path)==blob(q.read_bytes()),"Uncommitted input "+path)
    return paths
def rows(repo,out):
    b=(repo/ART_SOURCE).read_bytes();require(sha(b)==ART_MANIFEST,"Canonical full-art manifest drift")
    art={x["destination"]:x["sha256"] for x in json.loads(b)["files"]}
    require(len(art)==83 and sha(manifest(art))==ART,"Canonical 83-path art inventory")
    return {**art,**glyph_rows(repo),"frozen-art-manifest.json":ART_MANIFEST,"test/native-dynamic-screen-reference-entry.js":sha((out/"stage/test/native-dynamic-screen-reference-entry.js").read_bytes()),"test/native-dynamic-screen-reference.html":sha((repo/HTML).read_bytes()),"test/private/packed-yuv-sky-rowdelta.zlib":SIDECAR_SHA}
def verify(repo,out):
    p=source(repo);g=graph(repo,out,p);r=rows(repo,out);raw=manifest(r);require(len(r)==100 and inventory(out/"stage")==r,"Stage exact 100-path inventory drift")
    require((out/"stage.sha256").read_bytes()==raw,"Stage manifest drift")
    require(inventory(out/"historical")==json.loads((out/"historical.json").read_text()),"Historical evidence drift")
    provenance=json.loads((out/"provenance.json").read_bytes())
    expected={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"stagePaths":100,"stageSHA256":sha(raw),"graphInputs":g,"bundleSHA256":r["test/native-dynamic-screen-reference-entry.js"],"bundleBytes":(out/"stage/test/native-dynamic-screen-reference-entry.js").stat().st_size}
    require(all(provenance[k]==v for k,v in expected.items()),"Stage provenance drift")
    require(provenance["artifactInputs"] is False and provenance["fullWorld"] is False and provenance["performanceMeasured"] is False and provenance["physicalDeviceVerified"] is False and provenance["releaseGatePass"] is False,"Unexpected stage claims")
    return provenance
def build(repo,out):
    p=source(repo);require(not out.exists() and not out.is_symlink(),"Fresh output required")
    out.mkdir();stage=out/"stage";material=json.loads(call(repo,"python3","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and material["artifactInputs"] is False,"Canonical art materializer drift")
    require(sha(manifest(inventory(stage)))==ART,"Materialized art bytes drift")
    shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json");shutil.copyfile(repo/HTML,stage/"test/native-dynamic-screen-reference.html")
    payload=rowdelta_sidecar(decode_planes((stage/"assets/layered/sky.webp").read_bytes(),(stage/"frozen-art-manifest.json").read_bytes()));require(len(payload)==595474 and sha(payload)==SIDECAR_SHA,"Exact RAW sidecar");sidecar=stage/"test/private/packed-yuv-sky-rowdelta.zlib";sidecar.parent.mkdir(exist_ok=True);sidecar.write_bytes(payload)
    ev=out/"historical";ev.mkdir();archive=repo/"prior-evidence.zip";require(sha(archive.read_bytes())=="d961912d9ef7e3100fdc93b74466f66d55bb3c7bf2215c1e6b7492d23cb38805","Exact old actual evidence")
    with zipfile.ZipFile(archive) as z:
        for path in ("reference-production.png","reference-direct.png","static-raw.png","mandatory-screen-exclusion.png","static-commands.json","report.json"):(ev/path).write_bytes(z.read(path))
    (out/"historical.json").write_text(json.dumps(inventory(ev),sort_keys=True))
    glyphs=glyph_rows(repo);(stage/"test/mail-glyphs").mkdir()
    for name in glyphs:shutil.copyfile(repo/GLYPH_SOURCE/Path(name).name,stage/name)
    esbuild=repo/"node_modules/.bin/esbuild";require(call(repo,str(esbuild),"--version")=="0.28.2","Unpinned esbuild")
    meta=out/"esbuild-meta.json";call(repo,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--metafile={meta}",f"--outfile={stage/'test/native-dynamic-screen-reference-entry.js'}")
    g=graph(repo,out,p);r=rows(repo,out);require(inventory(stage)==r,"Fresh fixture stage byte drift")
    raw=manifest(r);(out/"stage.sha256").write_bytes(raw)
    provenance={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"stagePaths":100,"stageSHA256":sha(raw),"graphInputs":g,"bundleSHA256":r["test/native-dynamic-screen-reference-entry.js"],"bundleBytes":(stage/"test/native-dynamic-screen-reference-entry.js").stat().st_size,"canonicalArtPaths":83,"canonicalArtBytes":10575045,"canonicalArtManifestSHA256":ART,"esbuild":"0.28.2","artifactInputs":False,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"scope":"53 selected, 7 held; private first-pose original dynamic screen and closed CSS comparator, no full-world or physical qualification","strictRasterQualified":False,"originalLiteralPins":p}
    (out/"provenance.json").write_bytes((json.dumps(provenance,indent=2,sort_keys=True)+"\n").encode());return verify(repo,out)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path);p.add_argument("--verify-only",action="store_true");a=p.parse_args()
    print(json.dumps((verify if a.verify_only else build)(a.repo.resolve(),a.out.absolute()),indent=2))
