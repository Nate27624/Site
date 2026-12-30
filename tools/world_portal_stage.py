"""Rebundle only the isolated portal experiment from the exact d932 stage."""
import argparse
import hashlib
import json
import shutil
import stat
import subprocess
import sys
import zipfile
from pathlib import Path, PurePosixPath

from world_noon_stage import parse_manifest, manifest_bytes, verify_stage
from world_profile_stamp import stamp_world_profile

ARTIFACT = 18246691715
ARCHIVE = "8072d5fec4f932201669def570fe163559a3563a5a81ec6aedc86b145ee4f4fb"
MANIFEST = "9d1992037df1aa4b150070a6bd24b7730dbadd05d2af67c2f91890ffd1c6bb30"
BASE = "d932c4cc642312e5a604c6e1f463d2f0aed35cab"
BUNDLE = "cf40e37392ee344d473dbcc43c5c1a3092859a65906b1300aee321a976a4e565"
ASSETS = "52ebfb90bd7099b67988573db218a8180e5e086f3a940341301cc1eba3d2f091"
CHANGED = {"stage/test/index.html","stage/test/world.js"}

def sha(data):
    return hashlib.sha256(data).hexdigest()

def unpack(archive, baseline):
    assert sha(archive.read_bytes())==ARCHIVE, "wrong frozen artifact bytes"
    with zipfile.ZipFile(archive) as z:
        assert len(z.namelist())==len(set(z.namelist())), "duplicate zip entry"
        prov=json.loads(z.read("provenance.json"))
        assert prov["candidateSource"]==BASE, "wrong frozen source"
        m=z.read("candidate/stage.sha256")
        assert sha(m)==MANIFEST, "wrong frozen manifest"
        rows=parse_manifest(m)
        assert len(rows)==81 and rows["stage/test/world.js"]==BUNDLE
        files={n for n in z.namelist() if n.startswith("candidate/stage/") and not n.endswith("/")}
        assert files=={"candidate/"+n for n in rows}
        for path,h in rows.items():
            item=z.getinfo("candidate/"+path)
            assert not stat.S_ISLNK(item.external_attr>>16),path
            b=z.read(item);assert sha(b)==h,path
            p=baseline/PurePosixPath(path);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(b)
        (baseline/"stage.sha256").write_bytes(m)
    verify_stage(baseline,MANIFEST)

def verify_pair(out, source):
    p=json.loads((out/"provenance.json").read_text())
    assert p["baselineArtifact"]==ARTIFACT and p["baselineArchive"]==ARCHIVE and p["baselineSource"]==BASE
    assert p["baselineManifest"]==MANIFEST and p["candidateSource"]==source
    assert p["physicalDeviceVerified"] is False and p["assetSet"]==ASSETS
    base=verify_stage(out/"baseline",MANIFEST)
    updated=verify_stage(out/"candidate",p["candidateManifest"])
    assert base.keys()==updated.keys() and len(base)==81
    changed={k for k in base if base[k]!=updated[k]}
    assert changed==CHANGED and sorted(changed)==p["changedStageFiles"]
    assert base["stage/test/world.js"]==BUNDLE and updated["stage/test/world.js"]==p["candidateBundle"]
    # Profile stamp updates exact two metadata fields only. No HTML,
    # original artwork, asset location or other runtime mutation permitted.
    old_html=(out/"baseline/stage/test/index.html").read_bytes()
    new_html=(out/"candidate/stage/test/index.html").read_bytes()
    assert old_html.replace(BUNDLE.encode(),p["candidateBundle"].encode(),1)==new_html
    assert ASSETS.encode() in old_html and ASSETS.encode() in new_html
    print(f"verified frozen {BASE}, candidate {source}; assets {ASSETS}")

def build(archive,out):
    assert not out.exists()
    baseline=out/"baseline";candidate=out/"candidate"
    unpack(archive,baseline);shutil.copytree(baseline,candidate)
    subprocess.run([str(Path.cwd()/"node_modules/.bin/esbuild"),"labs/world/world.js","--bundle",
                    "--format=esm","--outfile="+str((candidate/"stage/test/world.js").resolve())],check=True)
    build_id,asset_set=stamp_world_profile(candidate/"stage")
    assert asset_set==ASSETS
    (candidate/"stage.sha256").write_bytes(manifest_bytes(candidate))
    source=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()
    p={"baselineArtifact":ARTIFACT,"baselineArchive":ARCHIVE,"baselineSource":BASE,"baselineManifest":MANIFEST,
       "candidateSource":source,"candidateManifest":sha((candidate/"stage.sha256").read_bytes()),
       "candidateBundle":build_id,"assetSet":asset_set,"changedStageFiles":sorted(CHANGED),
       "physicalDeviceVerified":False,"qualification":"isolated portal patch only"}
    (out/"provenance.json").write_text(json.dumps(p,indent=2)+"\n")
    verify_pair(out,source)

def main():
    p=argparse.ArgumentParser(description=__doc__);sub=p.add_subparsers(dest="mode",required=True)
    b=sub.add_parser("build");b.add_argument("archive",type=Path);b.add_argument("out",type=Path)
    v=sub.add_parser("verify");v.add_argument("out",type=Path);v.add_argument("source")
    a=p.parse_args()
    if a.mode=="build":build(a.archive,a.out)
    else:verify_pair(a.out,a.source)
if __name__=="__main__":main()
