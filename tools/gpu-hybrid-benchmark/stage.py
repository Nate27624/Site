"""Exact immutable e236 art, append separate GPU slice lab files only."""
import hashlib,json,sys,zipfile,stat,subprocess,os
from pathlib import Path,PurePosixPath
archive,out=map(Path,sys.argv[1:3])
sha=lambda b:hashlib.sha256(b).hexdigest()
assert sha(archive.read_bytes())=="3a9c3752af1cbe1db3d107c224380a568b7b8ef4bb4eeb446db30cf716f26775"
assert not out.exists();out.mkdir(parents=True)
with zipfile.ZipFile(archive) as z:
 p=json.loads(z.read("provenance.json"));assert p["fixedSource"]=="e236d8910f7add1a567873c7519e1761fbb806e1" and p["assetSet"]=="31f50df742156a5fee6abba0dd72c001b62efa1cfdda3bcc34bb59b8025453e3"
 raw=z.read("fixed/stage.sha256");assert sha(raw)=="1cb4314be7f091ad658960cc588767c8eee1dae012fd5746e4f351ef96a7f7f4"
 files={}
 for line in raw.decode().splitlines():
  h,n=line.split("  ",1);q=PurePosixPath(n);assert q.as_posix()==n and q.parts[0]=="stage" and not any(x in ("..",".","") for x in q.parts) and "\\" not in n and n not in files
  info=z.getinfo("fixed/"+n);assert not stat.S_ISLNK(info.external_attr>>16);b=z.read(info);assert sha(b)==h;files[n]=h
  dst=out/q.relative_to("stage");dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(b)
 assert len(files)==82
root=Path(__file__).resolve().parent
(out/"test/gpu-slice.html").write_bytes((root/"labs/world/gpu-benchmark/index.html").read_bytes())
subprocess.run([str(root/"node_modules/.bin/esbuild"),"labs/world/gpu-benchmark/entry.js","--bundle","--format=esm","--outfile="+str((out/"test/gpu-slice.js").resolve())],cwd=root,check=True)
assert all(sha((out/Path(n).relative_to("stage")).read_bytes())==h for n,h in files.items())
new={f.relative_to(out).as_posix():sha(f.read_bytes()) for f in out.rglob("*") if f.is_file()}
assert len(new)==84
report={"source":os.environ.get("GITHUB_SHA","local"),"baselineSource":"e236d8910f7add1a567873c7519e1761fbb806e1","baselineArtifact":18269481375,"assets":p["assetSet"],"originalCount":82,"newCount":2,"files":dict(sorted(new.items())),"bundle":new["test/gpu-slice.js"],"scope":"hybrid slice only","releaseGatePass":False}
(out.parent/"stage-evidence.json").write_text(json.dumps(report,indent=2)+"\n")
print("82 original bytes unchanged; source-only slice bundle",report["bundle"])
