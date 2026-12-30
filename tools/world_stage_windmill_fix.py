"""Rebuild current runtime against the exact immutable d932 stage."""
import argparse,json,shutil,subprocess,zipfile
from pathlib import Path
from world_noon_stage import digest,manifest_bytes,parse_manifest,require,verify_stage
from world_profile_stamp import stamp_world_profile
ARTIFACT=18258957038
ZIP_SHA="9d591c8dba8ef37ccb74ff548b0ddf7c16928da3605b69a324216946bc744984"
BASE_SHA="9d1992037df1aa4b150070a6bd24b7730dbadd05d2af67c2f91890ffd1c6bb30"
BASE_COMMIT="d932c4cc642312e5a604c6e1f463d2f0aed35cab"
ENTRY={"stage/test/index.html","stage/test/world.js"}
def build(archive,out,repo):
    require(digest(archive.read_bytes())==ZIP_SHA,"Unexpected exact wheel stage archive")
    require(not out.exists(),"Output exists")
    revision=subprocess.check_output(["git","rev-parse","HEAD"],cwd=repo,text=True).strip()
    require(not subprocess.check_output(["git","status","--porcelain","--untracked-files=no"],cwd=repo,text=True).strip(),"Tracked source not committed")
    old=out/"baseline";old.mkdir(parents=True)
    with zipfile.ZipFile(archive) as z:
        names=z.namelist();require(len(names)==len(set(names)),"Duplicate archive path")
        p=json.loads(z.read("provenance.json"))
        require(p["baseline"]==BASE_COMMIT and p["baselineManifest"]==BASE_SHA,"Wrong exact baseline")
        raw=z.read("baseline/stage.sha256");require(digest(raw)==BASE_SHA,"Wrong frozen manifest")
        files=parse_manifest(raw)
        require(len(files)==81 and {"baseline/"+n for n in files}=={n for n in names if n.startswith("baseline/stage/") and not n.endswith("/")},"Wrong frozen inventory")
        for n,h in files.items():
            v=z.read("baseline/"+n);require(digest(v)==h,"Frozen asset mismatch "+n)
            dst=old/n;dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(v)
        (old/"stage.sha256").write_bytes(raw)
    before=verify_stage(old,BASE_SHA);new=out/"candidate";shutil.copytree(old,new)
    shutil.copyfile(repo/"labs/world/index.html",new/"stage/test/index.html")
    subprocess.run([str(repo/"node_modules/.bin/esbuild"),"labs/world/world.js","--bundle","--format=esm",
       "--outfile="+str((new/"stage/test/world.js").resolve())],cwd=repo,check=True)
    build_id,asset_id=stamp_world_profile(new/"stage")
    (new/"stage.sha256").write_bytes(manifest_bytes(new));after=verify_stage(new)
    require(set(before)==set(after) and {k for k in before if before[k]!=after[k]}==ENTRY,"Only current runtime HTML and JS should differ")
    result={"baselineSource":BASE_COMMIT,"baselineManifest":BASE_SHA,"frozenArtifact":ARTIFACT,
       "frozenArchiveSha":ZIP_SHA,"candidateSource":revision,"candidateManifest":digest((new/"stage.sha256").read_bytes()),
       "assetFingerprint":asset_id,"buildFingerprint":build_id,"physicalDeviceVerified":False}
    (out/"provenance.json").write_text(json.dumps(result,indent=2)+"\n");print(json.dumps(result,indent=2))
def verify(out,revision):
    p=json.loads((out/"provenance.json").read_text())
    require(p["candidateSource"]==revision and p["baselineSource"]==BASE_COMMIT and p["baselineManifest"]==BASE_SHA and p["frozenArtifact"]==ARTIFACT and p["frozenArchiveSha"]==ZIP_SHA,"Pinned stage identity mismatch")
    before=verify_stage(out/"baseline",BASE_SHA);after=verify_stage(out/"candidate",p["candidateManifest"])
    require(set(before)==set(after) and {k for k in before if before[k]!=after[k]}==ENTRY,"Unexpected candidate asset change")
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);s=p.add_subparsers(dest="command",required=True)
    b=s.add_parser("build");b.add_argument("archive",type=Path);b.add_argument("out",type=Path);b.add_argument("--repo",type=Path,default=Path.cwd())
    v=s.add_parser("verify");v.add_argument("out",type=Path);v.add_argument("revision")
    a=p.parse_args()
    if a.command=="build":build(a.archive,a.out,a.repo.resolve())
    else:verify(a.out,a.revision)
