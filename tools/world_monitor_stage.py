"""Exact e236 stage plus original monitor asset and isolated runtime source."""
import argparse,hashlib,json,shutil,subprocess,sys,zipfile
from pathlib import Path
from world_noon_stage import require,stage_path,parse_manifest,manifest_bytes,verify_stage,digest
from world_profile_stamp import stamp_world_profile
ARCHIVE="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
MANIFEST="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
BASE="e236d8910f7add1a567873c7519e1761fbb806e1"
NATIVE="465a3e0416a4e32a55339a77a1b290f27d6ffcc1"
ASSET="d0a2359471d2d0daa94396ad33de3dd05dc1805a"
NATIVE_PAINT="39a1aa9b2c40e44dcaa0187b123b1f95fc322209"
def build(archive,out):
    require(digest(archive.read_bytes())==ARCHIVE,"Wrong exact e236 archive")
    require(not out.exists(),"Stage output exists")
    original,candidate=out/"original",out/"candidate"
    with zipfile.ZipFile(archive) as z:
        require(json.loads(z.read("provenance.json"))["fixedSource"]==BASE,"Wrong original revision")
        raw=z.read("fixed/stage.sha256");require(digest(raw)==MANIFEST,"Wrong base stage manifest")
        old=parse_manifest(raw)
        require(len(old)==82,"Wrong base runtime count")
        require({n.removeprefix("fixed/") for n in z.namelist() if n.startswith("fixed/stage/") and not n.endswith("/")}==old.keys(),"Unexpected frozen stage entries")
        for name,sha in old.items():
            data=z.read("fixed/"+name);require(digest(data)==sha,name)
            p=original/stage_path(name);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
        (original/"stage.sha256").write_bytes(raw)
    verify_stage(original,MANIFEST)
    shutil.copytree(original,candidate)
    root=candidate/"stage"
    asset=Path("assets/layered/desk-monitors.webp")
    require(subprocess.check_output(["git","hash-object","src/rooms/study/monitor-motion.js"],text=True).strip()==NATIVE_PAINT,"Native painter blob mismatch")
    require(subprocess.check_output(["git","hash-object",str(asset)],text=True).strip()==ASSET,"Original monitor artwork blob mismatch")
    shutil.copyfile(asset,root/"test/desk-monitors.webp")
    path=root/"test/world.json";m=json.loads(path.read_text());require("monitorMotion" not in m,"Unexpected existing monitor motion")
    members={v["id"]:v for v in m["captureMembers"]}
    require(members["layered-desk-monitor-ink"]["capture"]=="base-2","Wrong original capture location")
    m["monitorMotion"]=True
    path.write_text(json.dumps(m,separators=(",",":"))+"\n")
    subprocess.run([str(Path("node_modules/.bin/esbuild").resolve()),"labs/world/world.js","--bundle","--format=esm","--outfile="+str((root/"test/world.js").resolve())],check=True)
    build_id,assets=stamp_world_profile(root)
    (candidate/"stage.sha256").write_bytes(manifest_bytes(candidate))
    new=verify_stage(candidate)
    require(set(new)-set(old)=={"stage/test/desk-monitors.webp"} and set(old)<=set(new),"Unexpected staged asset set")
    changed={n for n in old if new[n]!=old[n]}
    require(changed=={"stage/test/world.json","stage/test/world.js","stage/test/index.html"},"Unexpected existing stage mutation")
    reraw=json.loads(path.read_text());require(reraw.pop("monitorMotion") is True and reraw==json.loads((original/"stage/test/world.json").read_text()),"Other map changes")
    info={"baseline":BASE,"native":NATIVE,"sourceAssetBlob":ASSET,"nativePainterBlob":NATIVE_PAINT,"archiveSha256":ARCHIVE,"baselineManifest":MANIFEST,"candidateManifest":digest((candidate/"stage.sha256").read_bytes()),"candidateBuild":build_id,"assetSet":assets,"runtimeChanged":sorted(changed),"runtimeAdded":["stage/test/desk-monitors.webp"],"physicalDeviceVerified":False}
    (out/"provenance.json").write_text(json.dumps(info,indent=2)+"\n");print(info)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);p.add_argument("archive",type=Path);p.add_argument("out",type=Path);a=p.parse_args();build(a.archive,a.out)
