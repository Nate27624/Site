"""Immutable staged authoring only: off + rocket-only + dog-only + both."""
import hashlib,json,shutil,subprocess,sys,zipfile
from pathlib import Path,PurePosixPath
from world_noon_stage import manifest_bytes,verify_stage,parse_manifest
from world_profile_stamp import stamp_world_profile
sha=lambda data:hashlib.sha256(data).hexdigest()
E236="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
CAP="dc071140a145fd9915a6bea687235f83e37d77ec898bf3f10b09da22693a1212"
BASEM="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
BASEB="f532fd876d1d23658922a74f9abc3079cc3752970fa211b396d8e3a02f9d113c"
BASEA="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
ASSET_PINS={
 "rocket/base-consolidated-0.webp":"9e59ed9db971ce8520e76303c9c9ef44200d59c557fcadc9f201efb9645af1b3",
 "puppy/table-consolidated-2.webp":"7ce457cd2820383513842c34cdf34fd3faf6e18e0c05f60f4d81394563efd425",
 "puppy/puppy.png":"87ee8ed0fa3f0753d6af3704817334091fd7fb850db7cd17ff23fcd0e3e2eab6",
 "puppy/puppy-alpha.bin":"454bf73c5c2edc20e38481e2e9633ceedd70e7f2d7503d6f4d3bcfeea98a4f95"}
def main():
 frozen,capture,out=map(Path,sys.argv[1:])
 assert sha(frozen.read_bytes())==E236 and sha(capture.read_bytes())==CAP and not out.exists()
 out.mkdir(parents=True);proofDir=out/"capture";proofDir.mkdir()
 with zipfile.ZipFile(capture)as z:
  assert len(z.namelist())==len(set(z.namelist()))
  for n,h in ASSET_PINS.items():assert sha(z.read(n))==h,n
  for n in z.namelist():
   pp=PurePosixPath(n);assert not pp.is_absolute()and ".."not in pp.parts
  assert all(r["pass"]is True for r in json.loads(z.read("strict-result.json")).values())
  z.extractall(proofDir)
 # exact baseline, untouched reference and off control rebuilt with same source.
 with zipfile.ZipFile(frozen)as z:
  raw=z.read("fixed/stage.sha256");assert sha(raw)==BASEM
  rows=parse_manifest(raw);assert len(rows)==82
  for n,h in rows.items():
   data=z.read("fixed/"+n);assert sha(data)==h
   p=out/"baseline"/PurePosixPath(n);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(data)
  (out/"baseline/stage.sha256").write_bytes(raw)
 assert verify_stage(out/"baseline",BASEM)==rows
 # Use capture-only assembler for the two individual opt-ins. Combine only
 # independently verified local captures from same native/frozen inputs.
 both=proofDir/"both";both.mkdir()
 pr=json.loads((proofDir/"rocket/capture-proof.json").read_text());pd=json.loads((proofDir/"puppy/capture-proof.json").read_text())
 assert all(pr[k]==pd[k]for k in ("source","nativeBuild","frozenSource","frozenStage","frozenAssetSet"))
 pr["targets"].update(pd["targets"])
 (both/"capture-proof.json").write_text(json.dumps(pr,indent=2))
 for n in ASSET_PINS:shutil.copy2(proofDir/n,both/Path(n).name)
 for name,c in (("rocket","rocket"),("puppy","puppy"),("both","both")):
  subprocess.run([sys.executable,"tools/assemble-small-motion-assets.py",str(frozen),str(proofDir/c),str(out/name/"stage")],check=True)
 shutil.copytree(out/"baseline/stage",out/"off/stage")
 bundle=out/"trial.js";subprocess.run(["node","node_modules/esbuild/bin/esbuild","labs/world/world.js","--bundle","--format=esm","--outfile="+str(bundle.resolve())],check=True)
 source=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()
 result={"source":source,"baseline":"e236d8910f7add1a567873c7519e1761fbb806e1","baselineManifest":BASEM,
         "baselineAssetSet":BASEA,"captureArtifact":18284516720,"captureArchive":CAP,"physicalDeviceVerified":False,
         "testOnly":True,"stages":{}}
 for name in ("off","rocket","puppy","both"):
  root=out/name;stage=root/"stage";shutil.copy2(bundle,stage/"test/world.js")
  js,assets=stamp_world_profile(stage);assert js==sha(bundle.read_bytes())
  raw=manifest_bytes(root);(root/"stage.sha256").write_bytes(raw)
  current=verify_stage(root,sha(raw));changed={n for n,h in rows.items()if current.get(n)!=h};added=set(current)-set(rows)
  expected={"stage/test/index.html","stage/test/world.js"}
  if name!="off":expected.add("stage/test/world.json")
  if name in ("rocket","both"):expected.add("stage/test/base-consolidated-0.webp")
  if name in ("puppy","both"):expected.add("stage/test/table-consolidated-2.webp")
  assert changed==expected,(name,changed,expected)
  assert added==({"stage/test/puppy.png","stage/test/puppy-alpha.bin"}if name in ("puppy","both")else set())
  if name=="off":assert assets==BASEA
  else:assert assets!=BASEA
  result["stages"][name]={"manifest":sha(raw),"bundle":js,"assetSet":assets,"changed":sorted(changed),"added":sorted(added)}
 (out/"provenance.json").write_text(json.dumps(result,indent=2)+"\n");print(json.dumps(result,indent=2))
if __name__=="__main__":main()
