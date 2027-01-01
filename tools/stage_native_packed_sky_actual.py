"""Sky-only staging. Exact saved ZIPs; no production or full-world stage."""
import argparse,hashlib,json,pathlib,shutil,re,zipfile,sys,zlib,subprocess
from packed_yuv_sky_probe import decode_planes,pack_planes,rowdelta_sidecar,sky_rgb,PACK_SHA,SIDECAR_SHA
ROOT=pathlib.Path(__file__).resolve().parents[1]
def sha(b):return hashlib.sha256(b).hexdigest()
def need(ok,msg):
 if not ok:raise RuntimeError("SKY stage HOLD: "+msg)
def main():
 p=argparse.ArgumentParser();p.add_argument("--source",type=pathlib.Path,required=True);p.add_argument("--evidence",type=pathlib.Path,required=True);p.add_argument("--out",type=pathlib.Path,required=True);a=p.parse_args()
 need(sha(a.source.read_bytes())=="d2b1ae6f89c5f104243e26fadfb73a7c9e7e17a4b8ec310aa3d3993ea54b0c55","source ZIP")
 need(sha(a.evidence.read_bytes())=="d961912d9ef7e3100fdc93b74466f66d55bb3c7bf2215c1e6b7492d23cb38805","evidence ZIP")
 base="4bf6b3e6c5801d4a3161e542e3bfe6f494feb53a"
 subprocess.run(["git","merge-base","--is-ancestor",base,"HEAD"],cwd=ROOT,check=True)
 allowed={"labs/world/native-asset-registry.js","labs/world/native-packed-sky-actual-shader.js","labs/world/native-packed-sky-actual-entry.js","test/native-packed-sky-actual.html","tools/packed_yuv_sky_probe.py","tools/stage_native_packed_sky_actual.py","tools/world_native_packed_sky_actual.py",".github/workflows/native-packed-sky-actual.yml"}
 changed=set(subprocess.check_output(["git","diff","--name-only",base,"HEAD"],cwd=ROOT,text=True).splitlines());need(changed==allowed,"exact isolated fixture source changes")
 a.out.mkdir();stage=a.out/"stage";stage.mkdir();ev=a.out/"evidence";ev.mkdir()
 with zipfile.ZipFile(a.source) as z:
  for pth in ["assets/layered/sky.webp","frozen-art-manifest.json","test/world.json"]:
   b=z.read("stage/"+pth);dest=stage/pth;dest.parent.mkdir(parents=True,exist_ok=True);dest.write_bytes(b)
 with zipfile.ZipFile(a.evidence) as z:
  for pth in ["reference-production.png","reference-direct.png","static-raw.png","mandatory-screen-exclusion.png","static-commands.json","report.json"]:(ev/pth).write_bytes(z.read(pth))
 manifest=(stage/"frozen-art-manifest.json").read_bytes();sky=(stage/"assets/layered/sky.webp").read_bytes()
 need(sha((stage/"test/world.json").read_bytes())=="2e0d8ef969e028270e086a205462d98bf7541941ad2d9bb51c793958a4786aa0","world map")
 planes=decode_planes(sky,manifest);raw=pack_planes(planes);payload=rowdelta_sidecar(planes)
 side=stage/"test/private/packed-yuv-sky-rowdelta.zlib";side.parent.mkdir(exist_ok=True);side.write_bytes(payload)
 edges=[list(sky_rgb(raw,x,y))+[255] for x,y in [(-100,-100),(1443,-100),(-100,855),(1443,855)]]
 (ev/"edge-expected.json").write_text(json.dumps(edges))
 entry=ROOT/"labs/world/native-packed-sky-actual-entry.js";seen=set();todo=[entry]
 while todo:
  src=todo.pop();rel=src.relative_to(ROOT).as_posix()
  if rel in seen:continue
  seen.add(rel);need(src.is_file(),"module "+rel)
  dst=stage/rel;dst.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(src,dst)
  for spec in re.findall(r'(?:\bfrom\s+|\bimport\s*\(\s*|\bimport\s+)["\'](\.[^"\']+\.js)["\']',src.read_text()):
   dep=(src.parent/spec).resolve();need(dep.is_relative_to(ROOT),"module escapes root");todo.append(dep)
 shutil.copyfile(ROOT/"test/native-packed-sky-actual.html",stage/"test/native-packed-sky-actual.html")
 rows={p.relative_to(a.out).as_posix():sha(p.read_bytes()) for p in a.out.rglob("*") if p.is_file()}
 (a.out/"inventory.json").write_text(json.dumps({"sourceOnly":True,"stageSkyOnly":True,"rawSHA":PACK_SHA,"sidecarSHA":SIDECAR_SHA,"zlib":zlib.ZLIB_RUNTIME_VERSION,"rows":rows},sort_keys=True))
 print(json.dumps({"skyOnly":True,"modules":len(seen),"paths":len(rows),"packedBytes":len(raw),"sidecarBytes":len(payload),"edge":edges}))
if __name__=="__main__":main()
