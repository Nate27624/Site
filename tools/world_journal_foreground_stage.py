"""Exact e236 frozen-stage rebuild with only reviewed shelf foreground fix."""
import argparse,json,shutil,subprocess,zipfile
from pathlib import Path
from world_noon_stage import digest,manifest_bytes,parse_manifest,require,verify_stage
from world_profile_stamp import stamp_world_profile
BASE="e236d8910f7add1a567873c7519e1761fbb806e1"
ARTIFACT=18269481375
ZIP="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
STAGE="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
BUILD="f532fd876d1d23658922a74f9abc3079cc3752970fa211b396d8e3a02f9d113c"
ASSETS="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
def main(archive,out,source,repo):
 require(not out.exists(),"Output exists")
 require(digest(archive.read_bytes())==ZIP,"Wrong e236 artifact")
 with zipfile.ZipFile(archive) as z:
  p=json.loads(z.read("provenance.json"))
  require(p["fixedSource"]==BASE and p["fixedStage"]==STAGE and p["fixedBuild"]==BUILD and p["assetSet"]==ASSETS,"Wrong e236 provenance")
  raw=z.read("fixed/stage.sha256");require(digest(raw)==STAGE,"Wrong frozen manifest")
  old=parse_manifest(raw);require(len(old)==82,"Wrong inventory")
  require({"fixed/"+n for n in old}=={n for n in z.namelist() if n.startswith("fixed/stage/") and not n.endswith("/")},"Unexpected frozen paths")
  for n,h in old.items():
   data=z.read("fixed/"+n);require(digest(data)==h,"Wrong frozen bytes "+n)
   dst=out/"original"/n;dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(data)
  (out/"original/stage.sha256").write_bytes(raw)
 verify_stage(out/"original",STAGE)
 shutil.copytree(out/"original",out/"candidate")
 subprocess.run(["node","node_modules/esbuild/bin/esbuild","labs/world/world.js","--bundle","--format=esm","--outfile="+str((out/"candidate/stage/test/world.js").resolve())],cwd=repo,check=True)
 build,assets=stamp_world_profile(out/"candidate/stage")
 (out/"candidate/stage.sha256").write_bytes(manifest_bytes(out/"candidate"))
 new=verify_stage(out/"candidate")
 require(set(old)==set(new) and {n for n in old if old[n]!=new[n]}=={"stage/test/world.js","stage/test/index.html"} and assets==ASSETS,"Non-runtime stage bytes changed")
 report={"baseSource":BASE,"baseArtifact":ARTIFACT,"baseArchiveSha":ZIP,"baseStageSha":STAGE,"baseBuild":BUILD,
 "candidateSource":source,"candidateStageSha":digest((out/"candidate/stage.sha256").read_bytes()),"candidateBuild":build,
 "assetSet":assets,"physicalDeviceVerified":False,"releaseGatePass":False}
 (out/"provenance.json").write_text(json.dumps(report,indent=2)+"\n");print(json.dumps(report,indent=2))
if __name__=="__main__":
 p=argparse.ArgumentParser();p.add_argument("archive",type=Path);p.add_argument("out",type=Path);p.add_argument("source");a=p.parse_args()
 main(a.archive,a.out,a.source,Path.cwd())
