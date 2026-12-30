"""Pin the exact cddc stage; rebuild only opt-in parked cache experiment."""
import argparse
import json
import re
import subprocess
import zipfile
import shutil
from pathlib import Path
from world_noon_stage import digest,manifest_bytes,parse_manifest,require,verify_stage
from world_profile_stamp import stamp_world_profile

BASE_ARTIFACT=18269657792
BASE_ARCHIVE_SHA="584dff081fb34a79b28e36c2184c691f382c3ff000cb5c1d0c0ed5979159d275"
BASE_STAGE_SHA="ba6da639f7801c4a3cdad8e757a833e5d10d7f49a30b7e54f733211ed3e53ffc"
BASE_SOURCE="cddc3779686151dfb3442c0501d413847dd62bf6"
BASE_ASSETS_SHA="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
BASE_BUILD_SHA="43757e4889f3292dee18d7177cc17e8cdba27af89cd39ba8b30dd20a092297ab"
CHANGED={"stage/test/world.js","stage/test/index.html"}

def build(archive,out,source,repo):
    require(not out.exists(),"Output exists")
    require(digest(archive.read_bytes())==BASE_ARCHIVE_SHA,"Wrong exact cddc archive")
    with zipfile.ZipFile(archive) as z:
        names=z.namelist()
        require(len(names)==len(set(names)),"Duplicate archive paths")
        prior=json.loads(z.read("provenance.json"))
        require(prior["candidateSource"]==BASE_SOURCE and prior["candidateStageSha"]==BASE_STAGE_SHA and prior["candidateBuild"]==BASE_BUILD_SHA and prior["assetFingerprint"]==BASE_ASSETS_SHA,"Wrong frozen stage source")
        raw=z.read("stage.sha256")
        require(digest(raw)==BASE_STAGE_SHA,"Wrong exact cddc manifest")
        files=parse_manifest(raw)
        require(files["stage/test/world.js"]==BASE_BUILD_SHA,"Wrong exact fixed runtime bundle")
        require(len(files)==82 and set(files)=={n for n in names if n.startswith("stage/") and not n.endswith("/")},"Wrong exact stage inventory")
        for name,hash_value in files.items():
            content=z.read(name)
            require(digest(content)==hash_value,"Frozen asset mismatch: "+name)
            dst=out/name
            dst.parent.mkdir(parents=True,exist_ok=True)
            dst.write_bytes(content)
        (out/"frozen-stage.sha256").write_bytes(raw)
        (out/"stage.sha256").write_bytes(raw)
    verify_stage(out,BASE_STAGE_SHA)
    shutil.copytree(out/"stage",out/"baseline-stage")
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
       "changedStageEntries":sorted(CHANGED),"physicalDeviceVerified":False,"scope":"isolated parked immutable cache experiment","releaseGatePass":False}
    (out/"provenance.json").write_text(json.dumps(report,indent=2)+"\n")
    verify(out,source)
    print(json.dumps(report,indent=2))

def verify(out,source):
    p=json.loads((out/"provenance.json").read_text())
    require(p["physicalDeviceVerified"] is False and p["releaseGatePass"] is False,"Stage-only provenance must not claim qualification")
    require(p["baselineSource"]==BASE_SOURCE and p["baselineArtifact"]==BASE_ARTIFACT and p["baselineArchiveSha"]==BASE_ARCHIVE_SHA and p["baselineStageSha"]==BASE_STAGE_SHA and p["candidateSource"]==source,"Wrong telemetry provenance")
    raw=(out/"frozen-stage.sha256").read_bytes()
    require(digest(raw)==BASE_STAGE_SHA,"Wrong frozen manifest at gate")
    old=parse_manifest(raw)
    baseline={n:digest((out/"baseline-stage"/n.removeprefix("stage/")).read_bytes()) for n in old}
    require(baseline==old and len(list((out/"baseline-stage").rglob("*")))>0,"Baseline pose input differs")
    require(old["stage/test/world.js"]==BASE_BUILD_SHA,"Wrong fixed runtime bundle")
    new=verify_stage(out,p["candidateStageSha"])
    require(len(old)==82 and set(old)==set(new) and {n for n in old if old[n]!=new[n]}==CHANGED,"Wrong candidate bytes")
    require(new["stage/test/world.js"]==p["candidateBuild"] and p["assetFingerprint"]==BASE_ASSETS_SHA,"Build/asset fingerprint mismatch")
    print("Verified exact cddc input, immutable 80 files, reviewed telemetry bundle/HTML metadata")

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
