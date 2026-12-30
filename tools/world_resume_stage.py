"""Build exact d932 hosted baseline versus isolated sparse raster candidate.
Generated art is frozen; this does not claim a reproducible art bake or deploy.
"""
from __future__ import annotations
import argparse,json,re,shutil,stat,subprocess,zipfile
from pathlib import Path
from world_noon_stage import digest,manifest_bytes,parse_manifest,require,stage_path,verify_stage
from world_profile_stamp import stamp_world_profile

ARTIFACT_ID=18246691715
ZIP_SHA="8072d5fec4f932201669def570fe163559a3563a5a81ec6aedc86b145ee4f4fb"
STAGE_SHA="9d1992037df1aa4b150070a6bd24b7730dbadd05d2af67c2f91890ffd1c6bb30"
BASELINE="d932c4cc642312e5a604c6e1f463d2f0aed35cab"
MARKER=b"// labs/world/viewport-plate-cache.js\n"
def split_bundle(raw):
    require(raw.count(MARKER)==1,"cache module marker missing or repeated")
    before,body=raw.split(MARKER,1)
    match=re.search(br"^// (?:labs/world/|src/)[^\n]+\n",body,re.M)
    require(match is not None,"can't isolate cache module end")
    return before,body[:match.start()],body[match.start():]

def stage(archive,output,repo):
    require(not output.exists(),"output already exists")
    require(digest(archive.read_bytes())==ZIP_SHA,"Unexpected exact hosted input ZIP")
    original=output/"original"
    candidate=output/"candidate"
    with zipfile.ZipFile(archive) as z:
        names=z.namelist();require(len(names)==len(set(names)),"Duplicate ZIP members")
        raw=z.read("candidate/stage.sha256");require(digest(raw)==STAGE_SHA,"Wrong d932 stage manifest")
        provenance=json.loads(z.read("provenance.json"))
        require(provenance["candidateSource"]==BASELINE,"Wrong exact baseline source")
        files=parse_manifest(raw);require(len(files)==81,"Expected 81 frozen runtime files")
        require({n.removeprefix("candidate/") for n in names if n.startswith("candidate/stage/") and not n.endswith("/")}==files.keys(),"Unexpected files in original")
        for name,sha in files.items():
            entry=z.getinfo("candidate/"+name);require(not stat.S_ISLNK(entry.external_attr>>16),"Unexpected symlink")
            raw_file=z.read(entry);require(digest(raw_file)==sha,f"Hash mismatch: {name}")
            p=original/stage_path(name);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(raw_file)
        (original/"stage.sha256").write_bytes(raw)
    old=verify_stage(original,STAGE_SHA)
    shutil.copytree(original,candidate)
    cwd=repo.resolve()
    subprocess.run([str(cwd/"node_modules/.bin/esbuild"),"labs/world/world.js","--bundle","--format=esm","--outfile="+str((candidate/"stage/test/world.js").resolve())],cwd=cwd,check=True)
    lhs=split_bundle((original/"stage/test/world.js").read_bytes())
    rhs=split_bundle((candidate/"stage/test/world.js").read_bytes())
    require(lhs[0]==rhs[0] and lhs[2]==rhs[2],"Candidate changed compiled bytes outside the cache module")
    require(lhs[1]!=rhs[1],"Candidate did not change cache module")
    build,assets=stamp_world_profile(candidate/"stage")
    original_build,original_assets=stamp_world_profile(original/"stage")
    # Original stamp is stable and must reproduce byte-for-byte.
    verify_stage(original,STAGE_SHA)
    require(assets==original_assets,"Asset fingerprint differs")
    (candidate/"stage.sha256").write_bytes(manifest_bytes(candidate))
    new=verify_stage(candidate)
    require(new.keys()==old.keys(),"Candidate inventory differs")
    changed={name for name in old if old[name]!=new[name]}
    require(changed=={"stage/test/world.js","stage/test/index.html"},"Unexpected runtime changes")
    info={"artifactId":ARTIFACT_ID,"archiveSha256":ZIP_SHA,"baselineRevision":BASELINE,"baselineStageSha256":STAGE_SHA,
        "candidateStageSha256":digest((candidate/"stage.sha256").read_bytes()),"baselineWorldBundle":original_build,"candidateWorldBundle":build,
        "assetFingerprint":assets,"runtimeFiles":len(old),"changedRuntimeFiles":sorted(changed),"physicalDeviceVerified":False}
    (output/"provenance.json").write_text(json.dumps(info,indent=2)+"\n");print(json.dumps(info,indent=2))

if __name__=="__main__":
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument("archive",type=Path);parser.add_argument("output",type=Path);parser.add_argument("--repo",type=Path,default=Path.cwd())
    args=parser.parse_args();stage(args.archive,args.output,args.repo)
