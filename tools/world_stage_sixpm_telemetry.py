"""Pin the exact mailbox-race-fixed e236 stage; rebuild only opt-in telemetry source."""
import argparse
import json
import re
import subprocess
import zipfile
from pathlib import Path
from world_noon_stage import digest,manifest_bytes,parse_manifest,require,verify_stage
from world_profile_stamp import stamp_world_profile

BASE_ARTIFACT=18269481375
BASE_ARCHIVE_SHA="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
BASE_STAGE_SHA="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
BASE_SOURCE="e236d8910f7add1a567873c7519e1761fbb806e1"
BASE_ASSETS_SHA="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
BASE_BUILD_SHA="f532fd876d1d23658922a74f9abc3079cc3752970fa211b396d8e3a02f9d113c"
CHANGED={"stage/test/world.js","stage/test/index.html"}

def build(archive,out,source,repo):
    require(not out.exists(),"Output exists")
    require(digest(archive.read_bytes())==BASE_ARCHIVE_SHA,"Wrong exact e236 archive")
    with zipfile.ZipFile(archive) as z:
        names=z.namelist()
        require(len(names)==len(set(names)),"Duplicate archive paths")
        prior=json.loads(z.read("provenance.json"))
        require(prior["fixedSource"]==BASE_SOURCE and prior["fixedStage"]==BASE_STAGE_SHA and prior["fixedBuild"]==BASE_BUILD_SHA and prior["assetSet"]==BASE_ASSETS_SHA,"Wrong frozen stage source")
        raw=z.read("fixed/stage.sha256")
        require(digest(raw)==BASE_STAGE_SHA,"Wrong exact e236 manifest")
        files=parse_manifest(raw)
        require(files["stage/test/world.js"]==BASE_BUILD_SHA,"Wrong exact fixed runtime bundle")
        require(len(files)==82 and {"fixed/"+n for n in files}=={n for n in names if n.startswith("fixed/stage/") and not n.endswith("/")},"Wrong exact stage inventory")
        for name,hash_value in files.items():
            content=z.read("fixed/"+name)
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
       "changedStageEntries":sorted(CHANGED),"physicalDeviceVerified":False,"scope":"stage-only additive opt-in telemetry on mailbox-race-fixed e236","releaseGatePass":False}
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
    require(old["stage/test/world.js"]==BASE_BUILD_SHA,"Wrong fixed runtime bundle")
    new=verify_stage(out,p["candidateStageSha"])
    require(len(old)==82 and set(old)==set(new) and {n for n in old if old[n]!=new[n]}==CHANGED,"Wrong candidate bytes")
    require(new["stage/test/world.js"]==p["candidateBuild"] and p["assetFingerprint"]==BASE_ASSETS_SHA,"Build/asset fingerprint mismatch")
    print("Verified exact e236 input, immutable 80 files, reviewed telemetry bundle/HTML metadata")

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
