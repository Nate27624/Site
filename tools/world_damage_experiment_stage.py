"""Rebuild only the two opt-in damage experiments from the frozen integrated stage."""
import argparse,json,shutil,stat,subprocess,zipfile
from pathlib import Path
from world_noon_stage import digest,manifest_bytes,parse_manifest,require,verify_stage,stage_path
from world_profile_stamp import stamp_world_profile

BASE="d87c41c2153c4cc8d6d5944eee2d387bb16f3577"
ARTIFACT=18261537790
ZIP="de7d4c966b73c767134650c29f540812aa8db0546f61721c1c2ef70805605f02"
MANIFEST="8261867f325bc63dad29194d21e0f9d25ca10fc361d77ef23349114f1cfeba36"
RUNTIME={"stage/test/world.js","stage/test/index.html"}

def main(archive,out,repo):
    require(digest(archive.read_bytes())==ZIP,"Unexpected integrated artifact")
    require(not out.exists(),"Output exists")
    git=lambda *a:subprocess.check_output(["git",*a],cwd=repo,text=True).strip()
    require(git("rev-parse","HEAD^")==BASE,"Unexpected experiment parent")
    require(not git("status","--porcelain","--untracked-files=no"),"Tracked tree modified")
    lock=json.loads((repo/"tools/world_damage_experiment_sources.json").read_text())
    paths=set(lock)|{"tools/world_damage_experiment_sources.json"}
    require(set(git("diff","--name-only",BASE,"HEAD").splitlines())==paths,"Unexpected changed paths")
    for name,sha in lock.items():
        require(git("hash-object",name)==sha,"Source blob mismatch: "+name)
    old=out/"original";old.mkdir(parents=True)
    with zipfile.ZipFile(archive) as z:
        names=z.namelist();require(len(names)==len(set(names)),"Duplicate ZIP path")
        p=json.loads(z.read("provenance.json"))
        require(p["candidateSource"]==BASE and p["candidateStageSha"]==MANIFEST,"Unexpected integrated source")
        raw=z.read("combined/stage.sha256");require(digest(raw)==MANIFEST,"Frozen stage manifest mismatch")
        files=parse_manifest(raw)
        require({"combined/"+n for n in files}=={n for n in names if n.startswith("combined/stage/") and not n.endswith("/")},"Frozen stage inventory mismatch")
        for name,sha in files.items():
            info=z.getinfo("combined/"+name);require(not stat.S_ISLNK(info.external_attr>>16),"Artifact symlink")
            data=z.read(info);require(digest(data)==sha,"Frozen file hash mismatch")
            path=old/stage_path(name);path.parent.mkdir(parents=True,exist_ok=True);path.write_bytes(data)
        (old/"stage.sha256").write_bytes(raw)
    verify_stage(old,MANIFEST)
    candidate=out/"candidate";shutil.copytree(old,candidate)
    subprocess.run([str(repo/"node_modules/.bin/esbuild"),"labs/world/world.js","--bundle","--format=esm","--outfile="+str((candidate/"stage/test/world.js").resolve())],cwd=repo,check=True)
    build,assets=stamp_world_profile(candidate/"stage")
    (candidate/"stage.sha256").write_bytes(manifest_bytes(candidate))
    new=verify_stage(candidate)
    require(new.keys()==files.keys(),"Changed stage inventory")
    changed={n for n in files if files[n]!=new[n]}
    require(changed==RUNTIME,"Expected world bundle and profile metadata only: "+str(changed))
    report={"baseSource":BASE,"baseArtifact":ARTIFACT,"baseZipSha":ZIP,"baseStageSha":MANIFEST,
      "candidateSource":git("rev-parse","HEAD"),"candidateStageSha":digest((candidate/"stage.sha256").read_bytes()),
      "changedRuntime":sorted(changed),"stageFiles":len(new),"profileBuildSha256":build,"profileAssetsSha256":assets,
      "optIn":["retain-avatar-damage","printer-changed-damage"],"physicalDeviceVerified":False,"visualQualified":False}
    (out/"provenance.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive",type=Path);parser.add_argument("out",type=Path);parser.add_argument("--repo",type=Path,default=Path.cwd())
    args=parser.parse_args();main(args.archive,args.out,args.repo.resolve())
