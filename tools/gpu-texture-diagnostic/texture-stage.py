import json,hashlib,zipfile,sys,stat,subprocess,shutil
from pathlib import Path,PurePosixPath
sha=lambda b:hashlib.sha256(b).hexdigest()
root=Path.cwd();out=root/"_diag";out.mkdir()
assert subprocess.check_output(["git","rev-parse","HEAD^"],text=True).strip()=="744dc074c56019bd3b818faa09fbda6094568f6a"
archive=Path(sys.argv[1]);assert sha(archive.read_bytes())=="5caab0edf5effb4d35a7cc9d856620de78e495bc0dfe33c44d23c5bddde13a5a"
with zipfile.ZipFile(archive) as z:
 m=json.loads(z.read("stage-evidence.json"))
 assert m["source"]=="744dc074c56019bd3b818faa09fbda6094568f6a" and m["bundle"]=="583ea24273c0c0355d8dd15c53e31386785ee83788c7ea9f2f173d9e46813121" and len(m["files"])==84
 assert len(z.namelist())==len(set(z.namelist()))
 for n,h in m["files"].items():
  p=PurePosixPath(n);assert p.as_posix()==n and not p.is_absolute() and ".." not in p.parts and "\\" not in n
  info=z.getinfo("staged/"+n);assert not stat.S_ISLNK(info.external_attr>>16)
  b=z.read(info);assert sha(b)==h;f=out/"staged"/n;f.parent.mkdir(parents=True,exist_ok=True);f.write_bytes(b)
 (out/"prior-stage-evidence.json").write_text(json.dumps(m,indent=2)+"\n")
src=root/"tools/gpu-texture-diagnostic"
for n in ["package.json","package-lock.json"]:
 shutil.copyfile(root/"tools/gpu-hybrid-benchmark"/n,out/n)
assert sha((out/"package-lock.json").read_bytes())=="350741c11dbd562620cec78b1de87a6721076c8d66aa1a06ebd2111abb7b16e6"
b=root/"labs/world/gpu-benchmark/backends.js";assert subprocess.check_output(["git","hash-object",str(b)],text=True).strip()=="1fca21150568e20be67a7a92de657958b2d2f277"
d=out/"labs/world/gpu-benchmark";d.mkdir(parents=True);shutil.copyfile(b,d/b.name)
shutil.copyfile(src/"texture-diagnostic.js",out/"texture-diagnostic.js")
shutil.copyfile(src/"texture-diagnostic.html",out/"staged/test/gpu-texture-diagnostic.html")
subprocess.run(["npm","ci","--ignore-scripts"],cwd=out,check=True)
subprocess.run([str(out/"node_modules/.bin/esbuild"),"texture-diagnostic.js","--bundle","--format=esm","--outfile=staged/test/gpu-texture-diagnostic.js"],cwd=out,check=True)
actual={f.relative_to(out/"staged").as_posix():sha(f.read_bytes()) for f in (out/"staged").rglob("*") if f.is_file()}
assert all(actual[n]==h for n,h in m["files"].items()) and len(actual)==86
(out/"diagnostic-stage.json").write_text(json.dumps({"files":actual,"count":86,"source":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"scope":"pixel-only; no performance or release gate"},indent=2)+"\n")
print("Exact original 84 unchanged, added two pixel-only files")
