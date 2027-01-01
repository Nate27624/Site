"""Build and verify scoped native multiregion witness from an exact checkout."""
import argparse, hashlib, json, subprocess, shutil, struct, tempfile, tarfile, io
from pathlib import Path

BASE="d13d748cb030b0c9aa6a8f8ea43c4a75115b5e6e"
OLD="fc066f2d4d77c416c348ab8e7d1d35d5821c658d"
OLD_TREE="e4bd86caa7579d179b9221d474a4914e2baf00a6"
TREE="b951f3531eb4b0cf0a6a791fc89d71fbcc6ef7d7"
GLYPH_SOURCE="labs/world/art/native-mailbox-glyphs"
GLYPH_SHA="6a76ce7f3eb0621ff5360c94af88c9aa3f3e4ceae7a63502fe7edb0ace33615d"
ART="cd6860a127699339ea8403bb7f581f788c771d1ea637ba52d0b64db6ee008cd0"
ASSET_SET="7af014016a9a5408744df06a591e24b8c2f5e25a2558ec08061763424c1375c7"
ART_SOURCE="labs/world/art/frozen-c75/full-world-manifest.json"
ART_MANIFEST="2662c414a513a902d4f039a6708715f03e03b0d529cc1c98e5c50bca37e64630"
ENTRY="labs/world/native-joint-actor-actual-entry.js"
HTML="labs/world/native-joint-actor-actual.html"
PINS="tools/native-joint-actor-actual-pins.json"
STAGER="tools/stage_native_joint_actor_actual.py"
WORKFLOW=".github/workflows/native-joint-actor-actual.yml"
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
    require(git(repo,"rev-parse","HEAD^")=="b696943322c5799eefdd2c13c4ede77fccf23ba6" and git(repo,"rev-parse","HEAD^^")==BASE and git(repo,"rev-parse",BASE+"^{tree}")==TREE and git(repo,"rev-parse",OLD+"^{tree}")==OLD_TREE,"Wrong exact selected or baseline source")
    expected={ENTRY,HTML,"tools/world_native_joint_actor_actual.py",STAGER,WORKFLOW}
    require(set(git(repo,"diff","--name-only",BASE,"HEAD").splitlines())==expected,"Unexpected fixture source change")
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
def graph(repo,out,arm):
    paths=sorted(json.loads((out/(arm+"-esbuild-meta.json")).read_bytes())["inputs"])
    commit=OLD if arm=="baseline" else "HEAD"
    for path in paths:
        require(not path.startswith("../") and not path.startswith("/"),"Foreign graph path "+path)
        if path==ENTRY:
            q=repo/path;require(git(repo,"rev-parse","HEAD:"+path)==blob(q.read_bytes()),"Uncommitted fixture entry")
        elif arm=="joint":
            q=repo/path;require(q.is_file() and not q.is_symlink() and git(repo,"rev-parse","HEAD:"+path)==blob(q.read_bytes()),"Uncommitted joint graph "+path)
        else:
            require(len(git(repo,"rev-parse",commit+":"+path))==40,"Missing baseline source "+path)
    return paths
def rows(repo,out):
    b=(repo/ART_SOURCE).read_bytes();require(sha(b)==ART_MANIFEST,"Canonical full-art manifest drift")
    art={x["destination"]:x["sha256"] for x in json.loads(b)["files"]}
    require(len(art)==83 and sha(manifest(art))==ART,"Canonical 83-path art inventory")
    r={**art,**glyph_rows(repo),"frozen-art-manifest.json":ART_MANIFEST}
    for arm in ("baseline","joint"):
        r["test/"+arm+".js"]=sha((out/"stage/test"/(arm+".js")).read_bytes())
        h=(repo/HTML).read_text().replace("./native-joint-actor-actual-entry.js","./"+arm+".js").encode()
        r["test/"+arm+".html"]=sha(h)
    return r
def verify(repo,out):
    source(repo);g={a:graph(repo,out,a) for a in ("baseline","joint")};r=rows(repo,out);raw=manifest(r)
    require(len(r)==101 and inventory(out/"stage")==r,"Stage exact 101-path inventory drift")
    require((out/"stage.sha256").read_bytes()==raw,"Stage manifest drift")
    provenance=json.loads((out/"provenance.json").read_bytes())
    expected={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"baseline":OLD,"baselineTree":OLD_TREE,"stagePaths":101,"stageSHA256":sha(raw),"graphInputs":g,"bundles":{a:r["test/"+a+".js"] for a in ("baseline","joint")}}
    require(all(provenance[k]==v for k,v in expected.items()),"Stage provenance drift")
    require(all(provenance[k] is False for k in ("artifactInputs","fullWorld","performanceMeasured","physicalDeviceVerified","releaseGatePass")),"Unexpected stage claim")
    return provenance
def build(repo,out):
    source(repo);require(not out.exists() and not out.is_symlink(),"Fresh output required")
    out.mkdir();stage=out/"stage";material=json.loads(call(repo,"python","tools/world/materialize-frozen-art.py",str(repo),str(stage)))
    require(material["artPaths"]==83 and material["artBytes"]==10575045 and material["assetSetSHA256"]==ASSET_SET and material["stageArtManifestSHA256"]==ART and material["artifactInputs"] is False,"Canonical art materializer drift")
    require(sha(manifest(inventory(stage)))==ART,"Materialized art bytes drift")
    shutil.copyfile(repo/ART_SOURCE,stage/"frozen-art-manifest.json")
    glyphs=glyph_rows(repo);(stage/"test/mail-glyphs").mkdir()
    for name in glyphs:shutil.copyfile(repo/GLYPH_SOURCE/Path(name).name,stage/name)
    esbuild=repo/"node_modules/.bin/esbuild";require(call(repo,str(esbuild),"--version")=="0.28.2","Unpinned esbuild")
    with tempfile.TemporaryDirectory() as tmp:
        old=Path(tmp)/"baseline";old.mkdir()
        archive=subprocess.check_output(["git","archive","--format=tar",OLD,"labs/world","src"],cwd=repo)
        with tarfile.open(fileobj=io.BytesIO(archive),mode="r:") as tar:tar.extractall(old,filter="data")
        require(sha((old/ART_SOURCE).read_bytes())==ART_MANIFEST,"Baseline art drift")
        shutil.copyfile(repo/ENTRY,old/ENTRY)
        for arm,root in (("baseline",old),("joint",repo)):
            meta=out/(arm+"-esbuild-meta.json")
            call(root,str(esbuild),ENTRY,"--bundle","--format=esm","--platform=browser","--target=es2022","--minify",f"--metafile={meta}",f"--outfile={stage/'test'/(arm+'.js')}")
            for path in graph(repo,out,arm):
                expected=git(repo,"rev-parse",("HEAD" if path==ENTRY or arm=="joint" else OLD)+":"+path)
                require(blob((root/path).read_bytes())==expected,"Unpinned bundle graph "+path)
            (stage/"test"/(arm+".html")).write_text((repo/HTML).read_text().replace("./native-joint-actor-actual-entry.js","./"+arm+".js"))
    g={a:graph(repo,out,a) for a in ("baseline","joint")};r=rows(repo,out);require(inventory(stage)==r,"Fresh fixture stage byte drift")
    raw=manifest(r);(out/"stage.sha256").write_bytes(raw)
    provenance={"sourceCommit":git(repo,"rev-parse","HEAD"),"sourceTree":git(repo,"rev-parse","HEAD^{tree}"),"parent":BASE,"parentTree":TREE,"baseline":OLD,"baselineTree":OLD_TREE,"stagePaths":101,"stageSHA256":sha(raw),"graphInputs":g,"bundles":{a:r["test/"+a+".js"] for a in ("baseline","joint")},"canonicalArtPaths":83,"canonicalArtBytes":10575045,"canonicalArtManifestSHA256":ART,"esbuild":"0.28.2","artifactInputs":False,"fullWorld":False,"performanceMeasured":False,"physicalDeviceVerified":False,"releaseGatePass":False,"scope":"53 selected, 7 held; exact original default fc066 vs selected sealed joint private software correctness"}
    (out/"provenance.json").write_bytes((json.dumps(provenance,indent=2,sort_keys=True)+"\n").encode());return verify(repo,out)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("repo",type=Path);p.add_argument("out",type=Path);p.add_argument("--verify-only",action="store_true");a=p.parse_args()
    print(json.dumps((verify if a.verify_only else build)(a.repo.resolve(),a.out.absolute()),indent=2))
