"""Exact previous hybrid stage plus four corrective-only lab files."""
import json,hashlib,zipfile,sys,stat,subprocess,shutil
from pathlib import Path,PurePosixPath
sha=lambda b:hashlib.sha256(b).hexdigest()
root=Path.cwd();out=root/"_corrective";out.mkdir()
git=lambda *a:subprocess.check_output(["git",*a],text=True).strip()
assert git("rev-parse","HEAD^")=="ac1aa66947bd5023cc564254dde212e8eedc90ea"
archive=Path(sys.argv[1]);assert sha(archive.read_bytes())=="5caab0edf5effb4d35a7cc9d856620de78e495bc0dfe33c44d23c5bddde13a5a"
with zipfile.ZipFile(archive) as z:
 evidence=json.loads(z.read("stage-evidence.json"));assert evidence["source"]=="744dc074c56019bd3b818faa09fbda6094568f6a" and len(evidence["files"])==84
 for n,h in evidence["files"].items():
  p=PurePosixPath(n);assert p.as_posix()==n and not p.is_absolute() and ".." not in p.parts and "\\" not in n
  info=z.getinfo("staged/"+n);assert not stat.S_ISLNK(info.external_attr>>16)
  b=z.read(info);assert sha(b)==h;f=out/"staged"/n;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
src=root/"tools/gpu-hybrid-corrective"
prior=root/"tools/gpu-hybrid-benchmark"
shutil.copyfile(prior/"package.json",out/"package.json");shutil.copyfile(prior/"package-lock.json",out/"package-lock.json")
assert sha((out/"package-lock.json").read_bytes())=="350741c11dbd562620cec78b1de87a6721076c8d66aa1a06ebd2111abb7b16e6"
m=json.loads((prior/"source-lock.json").read_text())
for n,h in m.items():
 if not (n.startswith("labs/world/") or n.startswith("src/")):continue
 assert git("hash-object",n)==h,n
 if not n.startswith("labs/world/gpu-benchmark/"):assert git("rev-parse","e236d8910f7add1a567873c7519e1761fbb806e1:"+n)==h,n
 f=out/n;f.parent.mkdir(parents=True,exist_ok=True);shutil.copyfile(root/n,f)
for n in ["coverage-backend.js","entry-corrected.js","slice-corrected.js"]:
 shutil.copyfile(src/n,out/"labs/world/gpu-benchmark"/n)
for n in ["texture-corrective-diagnostic.js"]:
 shutil.copyfile(src/n,out/n)
for n,target in [("texture-corrective-diagnostic.html","gpu-corrective-diagnostic.html"),("gpu-corrected-slice.html","gpu-corrected-slice.html")]:
 shutil.copyfile(src/n,out/"staged/test"/target)
subprocess.run(["npm","ci","--ignore-scripts"],cwd=out,check=True)
for source,target in [("texture-corrective-diagnostic.js","gpu-corrective-diagnostic.js"),("labs/world/gpu-benchmark/entry-corrected.js","gpu-corrected-slice.js")]:
 subprocess.run([str(out/"node_modules/.bin/esbuild"),source,"--bundle","--format=esm","--outfile=staged/test/"+target],cwd=out,check=True)
actual={f.relative_to(out/"staged").as_posix():sha(f.read_bytes()) for f in (out/"staged").rglob("*") if f.is_file()}
assert all(actual[n]==h for n,h in evidence["files"].items()) and len(actual)==88
(out/"corrective-stage.json").write_text(json.dumps({"files":actual,"count":88,"source":git("rev-parse","HEAD"),"scope":"pixel-only original-reference correction; no performance"},indent=2)+"\n")
