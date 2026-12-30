"""Build exact d932 art + new checked-out runtime + independently pinned depth."""
import argparse,json,shutil,subprocess,zipfile
from pathlib import Path
from world_noon_stage import digest,manifest_bytes,parse_manifest,require,verify_stage
from world_attach_qualified_depth import attach,qualification
from world_profile_stamp import stamp_world_profile

BASE_ARTIFACT=18246691715
BASE_ZIP_SHA="8072d5fec4f932201669def570fe163559a3563a5a81ec6aedc86b145ee4f4fb"
BASE_STAGE_SHA="9d1992037df1aa4b150070a6bd24b7730dbadd05d2af67c2f91890ffd1c6bb30"
BASE_COMMIT="d932c4cc642312e5a604c6e1f463d2f0aed35cab"
DEPTH_ARTIFACT=18248111019

def build(frozen,depth,out,repo):
    require(digest(frozen.read_bytes())==BASE_ZIP_SHA,"Wrong exact d932 frozen archive")
    qualification(depth)
    require(not out.exists(),"Output exists")
    source=subprocess.check_output(["git","rev-parse","HEAD"],cwd=repo,text=True).strip()
    require(not subprocess.check_output(["git","status","--porcelain","--untracked-files=no"],cwd=repo,text=True).strip(),"Tracked source must be committed for exact artifact staging")
    old=out/"original";old.mkdir(parents=True)
    with zipfile.ZipFile(frozen) as z:
        names=z.namelist();require(len(names)==len(set(names)),"Duplicate archive path")
        p=json.loads(z.read("provenance.json"))
        require(p["candidateSource"]==BASE_COMMIT and p["candidateStageManifestSHA256"]==BASE_STAGE_SHA,"Wrong candidate source")
        raw=z.read("candidate/stage.sha256");require(digest(raw)==BASE_STAGE_SHA,"Wrong stage manifest")
        files=parse_manifest(raw)
        require(len(files)==81 and {"candidate/"+n for n in files}=={n for n in names if n.startswith("candidate/stage/") and not n.endswith("/")},"Wrong candidate inventory")
        for n,h in files.items():
            v=z.read("candidate/"+n);require(digest(v)==h,"Frozen file mismatch: "+n)
            dst=old/n;dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(v)
        (old/"stage.sha256").write_bytes(raw)
    verify_stage(old,BASE_STAGE_SHA)
    new=out/"rebuilt";shutil.copytree(old,new)
    shutil.copyfile(repo/"labs/world/index.html",new/"stage/test/index.html")
    subprocess.run([str(repo/"node_modules/.bin/esbuild"),"labs/world/world.js","--bundle","--format=esm",
                    "--outfile="+str((new/"stage/test/world.js").resolve())],cwd=repo,check=True)
    (new/"stage.sha256").write_bytes(manifest_bytes(new));rebuilt=verify_stage(new)
    require(set(rebuilt)==set(files),"Rebuilt stage inventory changed")
    require({k for k in rebuilt if rebuilt[k]!=files[k]} <= {"stage/test/world.js","stage/test/index.html"} and rebuilt["stage/test/world.js"]!=files["stage/test/world.js"],"Expected runtime-only rebuild")
    combined=out/"combined";provenance=attach(depth,new,combined)
    # Final diagnostic build/asset fingerprints include the new alpha bytes.
    # Only the HTML metadata changes after the depth transfer.
    build,assets=stamp_world_profile(combined/"stage")
    (combined/"stage.sha256").write_bytes(manifest_bytes(combined));verify_stage(combined)
    provenance["augmentedManifestSha256"]=digest((combined/"stage.sha256").read_bytes())
    provenance["profileBuildSha256"]=build;provenance["profileAssetsSha256"]=assets
    provenance["runtimeEntryUnchanged"]=False
    provenance["runtimeBundleUnchanged"]=True
    provenance["postAttachHtmlChange"]="exact build/asset metadata stamp only"
    (combined/"depth-qualification-provenance.json").write_text(json.dumps(provenance,indent=2)+"\n")
    shutil.copyfile(depth,out/"qualified-depth.zip")
    report={"frozenArtifact":BASE_ARTIFACT,"frozenZipSha":BASE_ZIP_SHA,"frozenStageSha":BASE_STAGE_SHA,
            "frozenSource":BASE_COMMIT,"candidateSource":source,"candidateStageSha":provenance["augmentedManifestSha256"],
            "qualifiedDepthArtifact":DEPTH_ARTIFACT,"depth":provenance,"physicalDeviceVerified":False}
    (out/"provenance.json").write_text(json.dumps(report,indent=2)+"\n")
    print(json.dumps(report,indent=2))
def verify(out,source):
    p=json.loads((out/"provenance.json").read_text())
    require(p["candidateSource"]==source and p["frozenSource"]==BASE_COMMIT and p["frozenZipSha"]==BASE_ZIP_SHA and
            p["frozenArtifact"]==BASE_ARTIFACT and p["qualifiedDepthArtifact"]==DEPTH_ARTIFACT,"Stage revision mismatch")
    verify_stage(out/"original",BASE_STAGE_SHA)
    verify_stage(out/"rebuilt",p["depth"]["baseManifestSha256"])
    verify_stage(out/"combined",p["candidateStageSha"])
    qualification(out/"qualified-depth.zip")
    print("Verified exact current source and qualified depth stage: "+source)
if __name__=="__main__":
    p=argparse.ArgumentParser(description=__doc__);subs=p.add_subparsers(dest="command",required=True)
    b=subs.add_parser("build");b.add_argument("frozen",type=Path);b.add_argument("depth",type=Path);b.add_argument("out",type=Path);b.add_argument("--repo",type=Path,default=Path.cwd())
    v=subs.add_parser("verify");v.add_argument("out",type=Path);v.add_argument("source")
    a=p.parse_args()
    if a.command=="build":build(a.frozen,a.depth,a.out,a.repo.resolve())
    else:verify(a.out,a.source)
