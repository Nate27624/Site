"""Prepared cutout cache fails closed for stale source or atlas bytes."""
import json
import shutil
import sys
from pathlib import Path
from tempfile import TemporaryDirectory
root=Path(__file__).resolve().parents[1]
sys.path.insert(0,str(root/"tools"))
from prepared_cutout_integrity import verify_prepared_cutouts
assert verify_prepared_cutouts(root)["asset"]["size"]==[512,464]
with TemporaryDirectory() as temp:
    w=Path(temp);m=verify_prepared_cutouts(root)
    for name in m["sources"]:
        d=w/name;d.parent.mkdir(parents=True,exist_ok=True);shutil.copy2(root/name,d)
    dst=w/"assets/layered/prepared-cutouts";shutil.copytree(root/"assets/layered/prepared-cutouts",dst)
    verify_prepared_cutouts(w)
    source=w/"src/engine/render/prepared-cutout-art.js";source.write_bytes(source.read_bytes()+b"\n")
    try:verify_prepared_cutouts(w);raise RuntimeError("accepted stale source")
    except AssertionError:pass
    shutil.copy2(root/"src/engine/render/prepared-cutout-art.js",source)
    tex=dst/"atlas.png";tex.write_bytes(tex.read_bytes()+b"x")
    try:verify_prepared_cutouts(w);raise RuntimeError("accepted stale atlas")
    except AssertionError:pass
print("Original art source and atlas provenance reject changed bytes.")
