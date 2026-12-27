"""Isolate world raster resolution without changing the retained source graph."""
import argparse
import io
import json
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--commit", default="HEAD")
p.add_argument("--max-pixels", type=int, default=8000000)
p.add_argument("--output", type=Path, required=True)
a = p.parse_args()
root = Path(__file__).resolve().parents[1]
commit = subprocess.check_output(["git", "rev-parse", a.commit], cwd=root, text=True).strip()
if not 2500000 <= a.max_pixels <= 8000000:
    p.error("test budgets only: 2.5M–8M")
with TemporaryDirectory(prefix="realm-quality-raster-lab-", dir=root.parent) as temp:
    work = Path(temp)
    archive = subprocess.check_output(["git", "archive", commit], cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        tar.extractall(work, filter="data")
    (work / "node_modules").symlink_to(root / "node_modules", target_is_directory=True)
    profile = work / "src/engine/render/scene-v2/profile.js"
    s = profile.read_text()
    hook = "const compositeLab=Object.freeze({...composite,allowSoftwareGpu:true});"
    assert s.count(hook) == 1
    profile.write_text(s.replace(hook, f"const compositeLab=Object.freeze({{...composite,allowSoftwareGpu:true,maxPixels:{a.max_pixels},maxEdge:4096}});"))
    out = a.output.resolve()
    subprocess.run(["python", str(work / "tools/build_site.py"), "--output", str(out)], cwd=work, check=True)
    print(json.dumps({"sourceCommit": commit, "maxPixels": a.max_pixels, "artifact": json.loads((out / "build-info.json").read_text())}))
