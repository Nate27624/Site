"""Build a same-route diagnostic isolating which canvas role benefits from CPU backing.

Only change the explicit scene diagnostic; normal native and full CPU modes
are unaltered. Source rendering, animation clocks and density are identical.
"""
import argparse
import io
import json
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory

parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument("--commit", default="HEAD")
parser.add_argument("--role", choices=("scene", "bistro"), required=True)
parser.add_argument("--out", type=Path, required=True)
args = parser.parse_args()
root = Path(__file__).resolve().parents[1]
commit = subprocess.check_output(["git", "rev-parse", args.commit], cwd=root, text=True).strip()
with TemporaryDirectory(prefix="realm-backing-partition-", dir=root.parent) as temp:
    work = Path(temp)
    archive = subprocess.check_output(["git", "archive", commit], cwd=root)
    with tarfile.open(fileobj=io.BytesIO(archive)) as tar:
        tar.extractall(work, filter="data")
    (work / "node_modules").symlink_to(root / "node_modules", target_is_directory=True)
    policy = work / "src/engine/render/canvas-context.js"
    original = policy.read_text()
    old = "mode==='scene'&&group!=='detached'"
    assert original.count(old) == 1
    policy.write_text(original.replace(old, f"mode==='scene'&&group==='{args.role}'"))
    out = args.out.resolve()
    subprocess.run(["python", str(work / "tools/build_site.py"), "--output", str(out)], cwd=work, check=True)
    print(json.dumps({"sourceCommit": commit, "sceneDiagnosticRole": args.role, "artifact": json.loads((out / "build-info.json").read_text())}))
