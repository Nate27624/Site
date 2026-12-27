"""Build a same-route diagnostic isolating which canvas role benefits from CPU backing.

Only change the explicit scene diagnostic; normal native and full CPU modes
are unaltered. Source rendering, animation clocks and density are identical.
"""
import argparse
import io
import hashlib
import json
import subprocess
import tarfile
from pathlib import Path
from tempfile import TemporaryDirectory
from PIL import Image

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
    # Canvas policy is a declared kitchen bake input. Regenerate from the
    # unchanged native authoring route, and require all original art
    # payloads to remain byte-identical; never bypass provenance.
    layer = work / "assets/layered"
    payloads = ("kitchen-rig-owner.png", "kitchen-rig-atlas.png", "kitchen-rig.json",
                "kitchen-present.pack", "prepared-kitchen/masonry.png")
    before = {name: (layer / name).read_bytes() for name in payloads}
    original_masonry=json.loads((layer / "prepared-kitchen/masonry.json").read_text())
    subprocess.run(["python", str(work / "tools/bake_kitchen.py"), "--full"], cwd=work, check=True)
    subprocess.run(["python", str(work / "tools/bake_bistro_masonry.py")], cwd=work, check=True)
    changed = [name for name, data in before.items() if (layer / name).read_bytes() != data]
    for name in changed:
        original,rebaked=before[name],(layer/name).read_bytes()
        print(name, 'original SHA',hashlib.sha256(original).hexdigest(),'rebaked SHA',hashlib.sha256(rebaked).hexdigest(),flush=True)
    # The browser/PNG encoder may produce a byte-different lossless encoding.
    # Only the independent masonry PNG can be canonicalized here; demand
    # exact decoded RGBA and geometry from a genuine fresh authoring pass,
    # then retain the published original byte-for-byte. If even one source
    # pixel differs or any other asset changes, stop without a lab build.
    if changed==['prepared-kitchen/masonry.png']:
        filename=layer/changed[0];rebaked=filename.read_bytes()
        with Image.open(io.BytesIO(before[changed[0]])) as x,Image.open(io.BytesIO(rebaked)) as y:
            same=x.size==y.size and x.mode==y.mode and x.tobytes()==y.tobytes()
            if not same:
                import numpy as np
                if x.size==y.size:
                    delta=np.abs(np.asarray(x.convert('RGBA'),dtype=np.int16)-np.asarray(y.convert('RGBA'),dtype=np.int16))
                    print('Masonry changed channels:',int(np.count_nonzero(delta)),'max:',int(delta.max()),flush=True)
            assert same,'Fresh masonry bake pixels differ; preserve original and hold the lab'
        meta_path=layer/'prepared-kitchen/masonry.json';meta=json.loads(meta_path.read_text())
        assert all(meta[k]==original_masonry[k] for k in ('version','width','height','pin')),'Masonry geometry changed'
        filename.write_bytes(before[changed[0]])
        meta['png_sha256']=hashlib.sha256(filename.read_bytes()).hexdigest()
        meta_path.write_text(json.dumps(meta,indent=2,sort_keys=True)+'\n')
        print('Verified exact RGBA and pin; retained original masonry PNG encoding.',flush=True)
    assert all((layer / name).read_bytes() == data for name, data in before.items()), "Lab changed authored kitchen payload"
    out = args.out.resolve()
    subprocess.run(["python", str(work / "tools/build_site.py"), "--output", str(out)], cwd=work, check=True)
    print(json.dumps({"sourceCommit": commit, "sceneDiagnosticRole": args.role, "artifact": json.loads((out / "build-info.json").read_text())}))
