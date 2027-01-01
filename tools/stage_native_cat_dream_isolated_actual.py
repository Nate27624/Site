"""Build and verify scoped native multiregion witness from an exact checkout."""
import argparse, hashlib, json, subprocess, shutil, struct, tempfile, tarfile, io
from pathlib import Path

BASE="161197c4091e46318212a727f627bd27bac1951e"
OLD="fc066f2d4d77c416c348ab8e7d1d35d5821c658d"
OLD_TREE="e4bd86caa7579d179b9221d474a4914e2baf00a6"
TREE="22626f777a7c05b45247a3208601bd965e71401b"
GLYPH_SOURCE="labs/world/art/native-mailbox-glyphs"
GLYPH_SHA="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ART_SOURCE="labs/world/art/frozen-c75/full-world-manifest.json"
ART_MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ENTRY="labs/world/native-cat-dream-isolated-actual.js"
HTML="labs/world/native-cat-dream-isolated-actual.html"
PINS="tools/native-joint-actor-actual-pins.json"
STAGER="tools/stage_native_cat_dream_isolated_actual.py"
WORKFLOW=".github/workflows/native-cat-dream-isolated-actual.yml"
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

def build(repo,out):
    require(git(repo,"rev-parse","HEAD^")=="96aa374454861073cda5ccacd368926379ad841e" and git(repo,"rev-parse","HEAD^^")==BASE and git(repo,"rev-parse",BASE+"^{tree}")==TREE,"Wrong exact selected source")
    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())=={ENTRY,HTML,STAGER,WORKFLOW,"tools/world_native_cat_dream_isolated_actual.py"},"Unexpected fixture source change")
    require(not out.exists(),"Fresh output only")
    out.mkdir();stage=out/"stage"
    material=json.loads(call(repo,"python","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and material["artifactInputs"] is False,"Art materializer drift")
    require(sha(manifest(inventory(stage)))==ART,"Exact art bytes drift")
    require(sha((repo/ART_SOURCE).read_bytes())==ART_MANIFEST,"Art manifest drift")
    shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json")
    glyphs=glyph_rows(repo);(stage/"test/mail-glyphs").mkdir()
    for name in glyphs:shutil.copyfile(repo/GLYPH_SOURCE/Path(name).name,stage/name)
    esbuild=repo/"node_modules/.bin/esbuild";require(call(repo,str(esbuild),"--version")=="0.28.2","Unpinned esbuild")
    meta=out/"esbuild-meta.json"
    call(repo,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--metafile={meta}",f"--outfile={stage/'test/cat.js'}")
    graph=sorted(json.loads(meta.read_bytes())["inputs"])
    for path in graph:
        q=repo/path;require(not path.startswith("../") and q.is_file() and not q.is_symlink() and git(repo,"rev-parse","HEAD:"+path)==blob(q.read_bytes()),"Unpinned graph "+path)
        if path!=ENTRY:require(git(repo,"rev-parse",BASE+":"+path)==blob(q.read_bytes()),"Non-fixture source change "+path)
    (stage/"test/cat.html").write_text((repo/HTML).read_text().replace("./native-cat-dream-isolated-actual.js","./cat.js"))
    r=inventory(stage);require(len(r)==99,"Exact 99-path fixture stage")
    raw=manifest(r);(out/"stage.sha256").write_bytes(raw)
    p={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"stagePaths":len(r),"stageSHA256":sha(raw),"graphInputs":graph,"bundleSHA":r["test/cat.js"],"artifactInputs":False,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False}
    (out/"provenance.json").write_text(json.dumps(p,indent=2));print(json.dumps(p))
if __name__=="__main__":
    p=argparse.ArgumentParser();p.add_argument("repo",type=Path);p.add_argument("out",type=Path);a=p.parse_args();build(a.repo.resolve(),a.out.absolute())
