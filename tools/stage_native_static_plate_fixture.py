"""Build/verify the exact source-only static-plate correctness witness (not release)."""
import argparse, hashlib, json, subprocess, sys, shutil, re
from pathlib import Path

BASE="5aa1e65500330e2150a36abade6bfd24605f95c7"
TREE="a58fb357bcceca5e99895377b5a2bac67e2b925f"
ART_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ART_STAGE="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
BUNDLE="5778943f567ccabf48d374ab43cd102a099811eb6abb056bc44476c541ac1c77"
DERIVED={"static-plates-0.webp":(3612462,"4039e29593aadc2ecd7fcbf56b5f8d2211c44a7cf936369920139ffdefc96ea3"),
         "static-plates-vbo.bin":(13920,"bdc997c2aed04dfc2dbb6496ad31779b07539c945ca9f9d039c71a3611c8a3e7"),
         "static-plates.json":(25454,"b72802d8dfc22c559c1b30b19929b0fd675263dfab7c7b557cb56252da309421")}
PINS="tools/native-static-plate-source-pins.json"
HTML="labs/world/static-plate-witness.html"
WITNESS="labs/world/static-plate-witness.js"

def require(condition,message):
    if not condition:raise ValueError(message)
def sha(b):return hashlib.sha256(b).hexdigest()
def blob(b):return hashlib.sha1(b"blob "+str(len(b)).encode()+b"\0"+b).hexdigest()
def call(repo,*args):
    return subprocess.check_output(args,cwd=repo,text=True).strip()
def git(repo,*args):return call(repo,"git",*args)
def dump(path,o):path.write_bytes((json.dumps(o,sort_keys=True,indent=2)+"\n").encode())
def inventory(root):
    rows={}
    for p in root.rglob("*"):
        require(not p.is_symlink(),f"symlink {p}")
        if p.is_file():rows[p.relative_to(root).as_posix()]=sha(p.read_bytes())
    return rows
def manifest(rows):return "".join(f"{h}  stage/{p}\n" for p,h in sorted(rows.items(),key=lambda item:tuple(item[0].split('/')))).encode()
def source(repo):
    pins=json.loads((repo/PINS).read_bytes())
    require((pins["canonicalCommit"],pins["canonicalTree"],pins["schema"])==(BASE,TREE,1),"pin schema/root drift")
    require(git(repo,"rev-parse",BASE+"^{tree}")==TREE,"base tree drift")
    require(git(repo,"rev-parse","HEAD^")==BASE,"candidate must be direct child of pinned base")
    head=git(repo,"rev-parse","HEAD")
    for path,pin in {**pins["graph"],**pins["additional"]}.items():
        p=repo/path
        require(p.is_file() and not p.is_symlink() and blob(p.read_bytes())==pin,f"source mismatch {path}")
        require(git(repo,"rev-parse",f"HEAD:{path}")==pin,f"source is not exactly committed {path}")
    require(git(repo,"rev-parse",f"HEAD:{PINS}")==blob((repo/PINS).read_bytes()),"pin file not committed")
    return head,git(repo,"rev-parse","HEAD^{tree}"),pins

def expected(repo):
    m=json.loads((repo/"labs/world/art/frozen-c75/full-world-manifest.json").read_bytes())
    rows={x["destination"]:x["sha256"] for x in m["files"]}
    require(len(rows)==83 and sha(manifest(rows))==ART_STAGE,"canonical staged art list drift")
    for n,(_,h) in DERIVED.items():rows["test/static-plates/"+n]=h
    rows["test/static-plate-witness.html"]=sha((repo/HTML).read_bytes())
    rows["test/static-plate-witness.js"]=BUNDLE
    require(len(rows)==88,"unexpected stage inventory")
    return rows

def verify(repo,out):
    head,tree,pins=source(repo)
    stage=out/"stage";rows=expected(repo)
    require(inventory(stage)==rows,"stage inventory or digest drift")
    for n,(size,_) in DERIVED.items():require((stage/"test/static-plates"/n).stat().st_size==size,f"generated size drift {n}")
    raw=manifest(rows)
    require((out/"stage.sha256").read_bytes()==raw,"stage manifest drift")
    p=json.loads((out/"provenance.json").read_bytes())
    require((p["sourceCommit"],p["sourceTree"],p["canonicalCommit"],p["canonicalTree"])==(head,tree,BASE,TREE),"stage provenance mismatch")
    require(p["stageManifestSHA256"]==sha(raw) and p["sourcePinsSHA256"]==sha((repo/PINS).read_bytes()),"stage manifest provenance mismatch")
    require(p["esbuild"]=="0.28.2" and p["pillow"]=="13.0.0" and p["libwebp"]=="1.6.0","encoder/build drift")
    require(p["sourceGraphInputs"]==sorted(pins["graph"]) and p["artifactInputs"] is False and p["performanceMeasured"] is False and p["releaseGatePass"] is False,"stage provenance contract")
    return p

def build(repo,out):
    from PIL import __version__ as pillow, features
    require(sys.platform.startswith("linux") and pillow=="13.0.0" and features.version("webp")=="1.6.0","Linux Pillow13.0.0/libwebp1.6.0 required")
    head,tree,pins=source(repo)
    require(not out.exists() and not out.is_symlink(),"fresh output required")
    out.mkdir(parents=False)
    stage=out/"stage"
    material=json.loads(call(repo,sys.executable,"tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ART_SET and material["stageArtManifestSHA256"]==ART_STAGE and material["artifactInputs"] is False,"materializer contract")
    require(sha(manifest(inventory(stage)))==ART_STAGE,"frozen art stage mismatch")
    call(repo,sys.executable,"tools/build_static_plate_atlas.py",str(stage/"test"),"--out",str(stage/"test/static-plates"))
    esbuild=repo/"node_modules/.bin/esbuild"
    require(call(repo,str(esbuild),"--version")=="0.28.2","esbuild mismatch")
    meta=out/"esbuild-meta.json"
    call(repo,str(esbuild),WITNESS,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--metafile={meta}",f"--outfile={stage/'test/static-plate-witness.js'}")
    inputs=json.loads(meta.read_bytes())["inputs"]
    require(set(inputs)==set(pins["graph"]),"esbuild exact graph drift")
    shutil.copyfile(repo/HTML,stage/"test/static-plate-witness.html")
    rows=expected(repo);raw=manifest(rows)
    require(inventory(stage)==rows,"generated stage mismatch")
    (out/"stage.sha256").write_bytes(raw)
    p={"sourceCommit":head,"sourceTree":tree,"canonicalCommit":BASE,"canonicalTree":TREE,"canonicalArtPaths":83,"canonicalArtManifestSHA256":ART_STAGE,"canonicalAssetSetSHA256":ART_SET,
       "stagePaths":88,"stageManifestSHA256":sha(raw),"sourcePinsSHA256":sha((repo/PINS).read_bytes()),"sourceGraphInputs":sorted(inputs),"originalBackendBlob":pins["graph"]["labs/world/gpu-packed-backend.js"],
       "esbuild":"0.28.2","pillow":pillow,"libwebp":features.version("webp"),"artifactInputs":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,
       "scope":"nine static c75 plates only, same clear and original painter order; no actors, UI, sky or whole-world qualification"}
    dump(out/"provenance.json",p)
    return verify(repo,out)

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path);p.add_argument("--verify-only",action="store_true");a=p.parse_args()
    repo=a.repo.resolve();out=a.out.absolute()
    print(json.dumps((verify if a.verify_only else build)(repo,out),indent=2))
