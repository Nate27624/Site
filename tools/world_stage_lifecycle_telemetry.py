"""Pin the exact integrated d87 stage; rebuild only opt-in telemetry source."""
import argparse
import json
import re
import subprocess
import zipfile
from pathlib import Path
from world_noon_stage import digest,manifest_bytes,parse_manifest,require,verify_stage
from world_profile_stamp import stamp_world_profile

BASE_ARTIFACT=18261537790
BASE_ARCHIVE_SHA="de7d4c966b73c767134650c29f540812aa8db0546f61721c1c2ef70805605f02"
BASE_STAGE_SHA="8261867f325bc63dad29194d21e0f9d25ca10fc361d77ef23349114f1cfeba36"
BASE_SOURCE="d87c41c2153c4cc8d6d5944eee2d387bb16f3577"
BASE_ASSETS_SHA="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
CHANGED={"stage/test/world.js","stage/test/index.html"}

def build(archive,out,source,repo):
    require(not out.exists(),"Output exists")
    require(digest(archive.read_bytes())==BASE_ARCHIVE_SHA,"Wrong exact d87 archive")
    with zipfile.ZipFile(archive) as z:
        names=z.namelist()
        require(len(names)==len(set(names)),"Duplicate archive paths")
        prior=json.loads(z.read("provenance.json"))
        require(prior["candidateSource"]==BASE_SOURCE and prior["candidateStageSha"]==BASE_STAGE_SHA,"Wrong frozen stage source")
        raw=z.read("combined/stage.sha256")
        require(digest(raw)==BASE_STAGE_SHA,"Wrong exact d87 manifest")
        files=parse_manifest(raw)
        require(len(files)==82 and {"combined/"+n for n in files}=={n for n in names if n.startswith("combined/stage/") and not n.endswith("/")},"Wrong exact stage inventory")
        for name,hash_value in files.items():
            content=z.read("combined/"+name)
            require(digest(content)==hash_value,"Frozen asset mismatch: "+name)
            dst=out/name
            dst.parent.mkdir(parents=True,exist_ok=True)
            dst.write_bytes(content)
        (out/"frozen-stage.sha256").write_bytes(raw)
        (out/"stage.sha256").write_bytes(raw)
    verify_stage(out,BASE_STAGE_SHA)
    # No copy of other source HTML, no depth-art or plate rebuild.
    index=out/"stage/test/index.html"
    old_html=index.read_text()
    subprocess.run([str(repo/"node_modules/.bin/esbuild"),"labs/world/world.js","--bundle","--format=esm",
                    "--outfile="+str((out/"stage/test/world.js").resolve())],cwd=repo,check=True)
    build_sha,assets=stamp_world_profile(out/"stage")
    unstamped=lambda markup:re.sub(r'^<meta name="realm-(?:build|asset-set)" content="[a-f0-9]{64}">\n?', "",markup,flags=re.M)
    require(unstamped(index.read_text())==unstamped(old_html),"Unexpected HTML change")
    (out/"stage.sha256").write_bytes(manifest_bytes(out))
    rebuilt=verify_stage(out)
    require(set(rebuilt)==set(files) and {n for n in files if files[n]!=rebuilt[n]}==CHANGED,"Non-telemetry stage bytes changed")
    require(assets==BASE_ASSETS_SHA,"Immutable asset fingerprint changed")
    report={"baselineSource":BASE_SOURCE,"baselineArtifact":BASE_ARTIFACT,"baselineArchiveSha":BASE_ARCHIVE_SHA,
       "baselineStageSha":BASE_STAGE_SHA,"candidateSource":source,"candidateStageSha":digest((out/"stage.sha256").read_bytes()),
       "candidateBuild":build_sha,"assetFingerprint":assets,"unchangedStageFiles":len(files)-len(CHANGED),
       "changedStageEntries":sorted(CHANGED),"physicalDeviceVerified":False,"scope":"diagnostic-only opt-in telemetry"}
    (out/"provenance.json").write_text(json.dumps(report,indent=2)+"\n")
    verify(out,source)
    print(json.dumps(report,indent=2))

def verify(out,source):
    p=json.loads((out/"provenance.json").read_text())
    require(p["baselineSource"]==BASE_SOURCE and p["baselineArtifact"]==BASE_ARTIFACT and p["baselineArchiveSha"]==BASE_ARCHIVE_SHA and p["baselineStageSha"]==BASE_STAGE_SHA and p["candidateSource"]==source,"Wrong telemetry provenance")
    raw=(out/"frozen-stage.sha256").read_bytes()
    require(digest(raw)==BASE_STAGE_SHA,"Wrong frozen manifest at gate")
    old=parse_manifest(raw)
    new=verify_stage(out,p["candidateStageSha"])
    require(len(old)==82 and set(old)==set(new) and {n for n in old if old[n]!=new[n]}==CHANGED,"Wrong candidate bytes")
    require(new["stage/test/world.js"]==p["candidateBuild"] and p["assetFingerprint"]==BASE_ASSETS_SHA,"Build/asset fingerprint mismatch")
    print("Verified exact d87 input, immutable 80 files, reviewed telemetry bundle/HTML metadata")

if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__)
    sub=p.add_subparsers(dest="command",required=True)
    b=sub.add_parser("build")
    b.add_argument("archive",type=Path);b.add_argument("out",type=Path);b.add_argument("source")
    b.add_argument("--repo",type=Path,default=Path.cwd())
    v=sub.add_parser("verify");v.add_argument("out",type=Path);v.add_argument("source")
    a=p.parse_args()
    if a.command=="build":build(a.archive.resolve(),a.out.resolve(),a.source,a.repo.resolve())
    else:verify(a.out,a.source)
