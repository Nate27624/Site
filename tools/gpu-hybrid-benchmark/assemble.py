"""Assemble review-only lab from exact checkout plus separate scoped files."""
import hashlib,json,shutil,subprocess
from pathlib import Path,PurePosixPath
root=Path.cwd();out=root/"_gpu-review";src=root/"tools/gpu-hybrid-benchmark"
assert not out.exists();out.mkdir()
git=lambda *a:subprocess.check_output(["git",*a],text=True).strip()
assert git("rev-parse","HEAD^")=="e236d8910f7add1a567873c7519e1761fbb806e1"
m=json.loads((src/"source-lock.json").read_text())
local={"stage.py","smoke.py","require_hybrid.py","hosted-windows.sh","package.json","package-lock.json","verify_sources.mjs","tools/slice_ten_tabs.mjs"}
for n,h in m.items():
 p=PurePosixPath(n);assert p.as_posix()==n and not p.is_absolute() and ".." not in p.parts
 relative=src/(p.name if n=="tools/slice_ten_tabs.mjs" else n) if n in local else root/n
 b=relative.read_bytes();assert hashlib.sha1(b"blob "+str(len(b)).encode()+b"\x00"+b).hexdigest()==h,n
 if not n in local and not n.startswith("labs/world/gpu-benchmark/"):
  assert git("rev-parse","HEAD^:"+n)==h,n
 dst=out/n;dst.parent.mkdir(parents=True,exist_ok=True);dst.write_bytes(b)
for n in ("source-lock.json","README.md"):
 shutil.copyfile(src/n,out/n)
print("Verified exact parent, original source module Git blobs, experiment source and dependency lock; no production runtime copied into new source paths")
