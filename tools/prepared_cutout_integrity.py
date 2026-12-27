"""Verify the original source fingerprints and exact prepared art atlas."""
import hashlib
import json
from pathlib import Path
from PIL import Image

SOURCES={"src/engine/render/prepared-cutout-art.js","assets/layered/realm-concept.webp","assets/layered/accent-atlas.webp","assets/layered/prepared-furniture/stair-rail-left.png","assets/layered/stair-rail-right.webp"}
BOXES={"chart":[352,0,114,54],"canopy":[0,0,350,240],"garden-trail":[352,56,124,91],"garden-middle":[352,149,101,71],"garden-corner":[352,222,68,90],"media-console":[0,242,181,171],"rail-strip":[183,242,46,8],"rail-posts":[183,252,150,211]}

def verify_prepared_cutouts(root: Path):
    folder=root/"assets/layered/prepared-cutouts"
    m=json.loads((folder/"provenance.json").read_text())
    assert set(m["sources"])==SOURCES,"Invalid prepared cutout source manifest"
    for name,sha in m["sources"].items():
        assert hashlib.sha256((root/name).read_bytes()).hexdigest()==sha,f"Stale cutout source: {name}"
    asset=m["asset"];assert asset["name"]=="atlas.png" and asset["size"]==[512,464]
    assert set(asset["tiles"])==set(BOXES)
    for name,entry in asset["tiles"].items():
        assert entry["box"]==BOXES[name] and entry["differentChannels"]==entry["maxDelta"]==0,name
        assert all("assets/"+s in SOURCES for s in entry["sources"]),name
    data=(folder/asset["name"]).read_bytes()
    assert hashlib.sha256(data).hexdigest()==asset["sha256"] and len(data)==asset["encodedBytes"],"Stale prepared cutout atlas"
    with Image.open(folder/asset["name"]) as image:
        assert list(image.size)==asset["size"] and image.mode=="RGBA"
        if "rgbaSha256" in asset:assert hashlib.sha256(image.tobytes()).hexdigest()==asset["rgbaSha256"],"Prepared atlas RGBA mismatch"
    return m
