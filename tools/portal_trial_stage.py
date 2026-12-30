"""Build from exact immutable 1ba candidate (art never changed)."""
import hashlib,json,shutil,stat,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
from world_noon_stage import parse_manifest,manifest_bytes,verify_stage
from world_profile_stamp import stamp_world_profile
ARTIFACT=18256773988
ARCHIVE="7e49f48e922a2f08b117ada7f376ea4b873a755e062c21f53b9060a7cad01d16"
BASE="1ba13924b32b88cdafe75ae33aa62f7a918f1e10"
MANIFEST="7d0fda4fe5d329adef21c9847c3d794449c9c89176d2cd0a07f9ffe251ce85eb"
BUNDLE="28e439958e98f9389c45cd5f4a758c8850581be5b142c0aabb1d0cc0ba6f8c4a"
ASSETS="52ebfb90bd7099b67988573db218a8180e5e086f3a940341301cc1eba3d2f091"
sha=lambda b:hashlib.sha256(b).hexdigest()
def main():
 archive,out=map(Path,sys.argv[1:]);base=out/"baseline";candidate=out/"candidate"
 assert not out.exists() and sha(archive.read_bytes())==ARCHIVE
 with zipfile.ZipFile(archive)as z:
  assert len(z.namelist())==len(set(z.namelist()))
  prov=json.loads(z.read("provenance.json"));assert prov["candidateSource"]==BASE
  m=z.read("candidate/stage.sha256");assert sha(m)==MANIFEST
  rows=parse_manifest(m);assert len(rows)==81 and rows["stage/test/world.js"]==BUNDLE
  assert {n for n in z.namelist() if n.startswith("candidate/stage/") and not n.endswith("/")}=={"candidate/"+n for n in rows}
  for n,h in rows.items():
   item=z.getinfo("candidate/"+n);assert not stat.S_ISLNK(item.external_attr>>16)
   data=z.read(item);assert sha(data)==h,n
   p=base/PurePosixPath(n);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
  (base/"stage.sha256").write_bytes(m)
 assert verify_stage(base,MANIFEST)==rows
 shutil.copytree(base,candidate)
 subprocess.run(["node","node_modules/esbuild/bin/esbuild","labs/world/world.js","--bundle","--format=esm","--outfile="+str((candidate/"stage/test/world.js").resolve())],check=True)
 build,assets=stamp_world_profile(candidate/"stage");assert assets==ASSETS
 m=manifest_bytes(candidate);(candidate/"stage.sha256").write_bytes(m)
 updated=verify_stage(candidate,sha(m));assert updated.keys()==rows.keys()
 assert {k for k in rows if rows[k]!=updated[k]}=={"stage/test/index.html","stage/test/world.js"}
 assert (base/"stage/test/index.html").read_bytes().replace(BUNDLE.encode(),build.encode(),1)==(candidate/"stage/test/index.html").read_bytes()
 source=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()
 (out/"provenance.json").write_text(json.dumps({"baselineArtifact":ARTIFACT,"baselineArchive":ARCHIVE,"baselineSource":BASE,"baselineManifest":MANIFEST,"candidateSource":source,"candidateManifest":sha(m),"candidateBundle":build,"assetSet":assets,"physicalDeviceVerified":False,"testOnly":True},indent=2))
 print("Exact baseline, stage file hashes and art set verified")
if __name__=="__main__":main()
