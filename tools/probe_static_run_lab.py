"""Build an isolated, read-only descriptor/texture stability diagnostic.

The probe observes the exact instanced shader descriptors, painter order and
texture revisions. It never alters presentation or authoring. Compare after
both parked and actual pointer movement; caching is not enabled.
"""
import argparse
import io
import json
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

p = argparse.ArgumentParser(description=__doc__)
p.add_argument("--commit", default="HEAD")
p.add_argument("--output", type=Path, required=True)
a = p.parse_args()
root = Path(__file__).resolve().parents[1]
commit = subprocess.check_output(["git", "rev-parse", a.commit], cwd=root, text=True).strip()
with TemporaryDirectory(prefix="realm-static-run-lab-", dir=root.parent) as temp:
    work = Path(temp)
    archive = subprocess.check_output(["git", "archive", commit], cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        tar.extractall(work, filter="data")
    (work / "node_modules").symlink_to(root / "node_modules", target_is_directory=True)
    backend = work / "src/engine/render/scene-v2/gpu-backend.js"
    s = backend.read_text()
    hook = "const next=retained.update(registry.shadows??new Map());instanceCount=next.instanceCount;"
    assert s.count(hook) == 1
    s = s.replace(hook, hook + """
     // Host-controlled diagnostic only; no changes to GL, source order or art.
     if(globalThis.realmObserveStaticRunFrame)globalThis.realmObserveStaticRunFrame(
      registry.retained.ordered,next.data,canvas.width,canvas.height,next.rebuild);
""")
    backend.write_text(s)
    out = a.output.resolve()
    subprocess.run(["python", str(work / "tools/build_site.py"), "--output", str(out)], cwd=work, check=True)
    print(json.dumps({"sourceCommit": commit, "artifact": json.loads((out / "build-info.json").read_text())}))
