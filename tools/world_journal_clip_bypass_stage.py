"""Exact prior journal repair frozen-stage rebuild with reviewed clip bypass."""
import argparse,json,shutil,subprocess,zipfile
from pathlib import Path
from world_noon_stage import digest,manifest_bytes,parse_manifest,require,verify_stage
from world_profile_stamp import stamp_world_profile
BASE="9193bb64393b1c7b093197826e02ce09b3134696"
ARTIFACT=18283727004
ZIP="179c2791510375e462bb908621b3b70009eca838d2c982a029f6cc7ebcad768a"
STAGE="4c8a1aaaa739bd8267f88a3dcdb4aea17baa63bfbb40520e4e105e880098504a"
BUILD="b9473a6cba46beaf3f06afe8def909ad64f560b874440ac4c20aab5a90e8b3e7"
ASSETS="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
def main(archive,out,source,repo):
 require(not out.exists(),"Output exists")
 require(digest(archive.read_bytes())==ZIP,"Wrong prior journal artifact")
 with zipfile.ZipFile(archive) as z:
  p=json.loads(z.read("provenance.json"))
  require(p["candidateSource"]==BASE and p["candidateStageSha"]==STAGE and p["candidateBuild"]==BUILD and p["assetSet"]==ASSETS,"Wrong prior journal provenance")
  raw=z.read("candidate/stage.sha256");require(digest(raw)==STAGE,"Wrong frozen manifest")
  old=parse_manifest(raw);require(len(old)==82,"Wrong inventory")
  require({"candidate/"+n for n in old}=={n for n in z.namelist() if n.startswith("candidate/stage/") and not n.endswith("/")},"Unexpected frozen paths")
  for n,h in old.items():
   data=z.read("candidate/"+n);require(digest(data)==h,"Wrong frozen bytes "+n)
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
